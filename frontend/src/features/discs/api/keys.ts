import type { DiscStatus } from "@/api/types"
import type { DiscFilters } from "./filters"

// Filtros con los que se calcula el disco anterior/siguiente (los de la lista de origen).
export interface NeighborParams {
  search?: string
  format?: string
  condition?: string
  genre?: string
  sort?: string
}

// Qué se importa desde Discogs: la colección (Owned) o la wantlist (Wanted).
export type ImportKind = "collection" | "wantlist"

// Claves de caché centralizadas. Son jerárquicas: invalidar `discKeys.lists()` invalida
// todas las listas (con cualquier filtro) sin tocar el detalle de un disco.
export const discKeys = {
  all: ["discs"] as const,
  lists: () => [...discKeys.all, "list"] as const,
  list: (filters: DiscFilters) => [...discKeys.lists(), filters] as const,
  details: () => [...discKeys.all, "detail"] as const,
  detail: (id: number) => [...discKeys.details(), id] as const,
  genres: (status?: DiscStatus) =>
    status ? ([...discKeys.all, "genres", status] as const) : ([...discKeys.all, "genres"] as const),
  // Sin `kind` es el prefijo común: invalida la vista previa de la colección y la de deseos.
  discogsPreview: (kind?: ImportKind) =>
    kind ? (["discogs", "import-preview", kind] as const) : (["discogs", "import-preview"] as const),
  related: (id: number) => [...discKeys.all, "related", id] as const,
  neighbors: (id: number, params: NeighborParams) =>
    [...discKeys.all, "neighbors", id, params] as const,
  // Fuera de `discs`: la tracklist viene de Discogs y no cambia al editar el disco,
  // así que las invalidaciones de `discKeys.all` no deben volver a pedirla.
  tracklist: (id: number) => ["discogs", "tracklist", id] as const,
  metadata: (query: string) => ["metadata", query] as const,
}

import type { DiscFilters } from "./filters"

// Claves de caché centralizadas. Son jerárquicas: invalidar `discKeys.lists()` invalida
// todas las listas (con cualquier filtro) sin tocar el detalle de un disco.
export const discKeys = {
  all: ["discs"] as const,
  lists: () => [...discKeys.all, "list"] as const,
  list: (filters: DiscFilters) => [...discKeys.lists(), filters] as const,
  details: () => [...discKeys.all, "detail"] as const,
  detail: (id: number) => [...discKeys.details(), id] as const,
  genres: () => [...discKeys.all, "genres"] as const,
  discogsPreview: () => ["discogs", "import-preview"] as const,
  metadata: (query: string) => ["metadata", query] as const,
}

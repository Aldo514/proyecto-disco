import type { DiscCondition, DiscFormat, DiscStatus } from "@/api/types"

export const SORT_OPTIONS = [
  { value: "artist", label: "Artista" },
  { value: "title", label: "Título" },
  { value: "year", label: "Año ↑" },
  { value: "-year", label: "Año ↓" },
  { value: "recent", label: "Recientes" },
  { value: "price", label: "Precio" },
  // Solo tiene sentido (y solo la admite la API) en la lista de deseos.
  { value: "priority", label: "Prioridad" },
] as const

export type DiscSort = (typeof SORT_OPTIONS)[number]["value"]

// Opciones de orden disponibles según la lista: "Prioridad" solo existe en los deseos.
export const sortOptionsFor = (status: DiscStatus) =>
  SORT_OPTIONS.filter((o) => status === "Wanted" || o.value !== "priority")

// Orden por defecto: los deseos se ven primero por prioridad; la colección, por artista.
export const defaultSortFor = (status: DiscStatus): DiscSort =>
  status === "Wanted" ? "priority" : "artist"

export interface DiscFilters {
  /** Qué lista se consulta (Owned = colección, Wanted = deseos). No va en la URL: lo decide la ruta. */
  status: DiscStatus
  search: string
  format: DiscFormat | ""
  condition: DiscCondition | ""
  genre: string
  sort: DiscSort
  page: number
  pageSize: number
}

export const DEFAULT_PAGE_SIZE = 24

export const DEFAULT_FILTERS: DiscFilters = {
  status: "Owned",
  search: "",
  format: "",
  condition: "",
  genre: "",
  sort: "artist",
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
}

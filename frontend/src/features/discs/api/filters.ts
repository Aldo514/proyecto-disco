import type { DiscCondition, DiscFormat, DiscStatus } from "@/api/types"

export const SORT_OPTIONS = [
  { value: "artist", label: "Artista" },
  { value: "title", label: "Título" },
  { value: "year", label: "Año ↑" },
  { value: "-year", label: "Año ↓" },
  // Por fecha de alta en la app (no la de compra, que es opcional).
  { value: "recent", label: "Recientes" },
  { value: "oldest", label: "Antiguos" },
  { value: "-price", label: "Precio más alto" },
  { value: "price", label: "Precio más bajo" },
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

// 30 = múltiplo de 2, 3 y 5 columnas: la rejilla de portadas nunca deja huecos en la última fila.
export const DEFAULT_PAGE_SIZE = 30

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

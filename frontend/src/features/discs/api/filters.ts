import type { DiscCondition, DiscFormat } from "@/api/types"

export const SORT_OPTIONS = [
  { value: "artist", label: "Artista" },
  { value: "title", label: "Título" },
  { value: "year", label: "Año ↑" },
  { value: "-year", label: "Año ↓" },
  { value: "recent", label: "Recientes" },
  { value: "price", label: "Precio" },
] as const

export type DiscSort = (typeof SORT_OPTIONS)[number]["value"]

export interface DiscFilters {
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
  search: "",
  format: "",
  condition: "",
  genre: "",
  sort: "artist",
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
}

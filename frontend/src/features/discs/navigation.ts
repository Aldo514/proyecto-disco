import type { NeighborParams } from "./api/keys"

// Contexto de navegación lista -> detalle. La lista pasa su query string (`?search=..&sort=..`)
// en el `state` de React Router (no viaja en la URL): el detalle lo usa para volver a la
// misma lista y para calcular el disco anterior/siguiente con los mismos filtros.
export interface DiscNavState {
  listSearch?: string
}

export function readListSearch(state: unknown): string {
  const value = (state as DiscNavState | null)?.listSearch
  return typeof value === "string" ? value : ""
}

// Props de <Link> para pasar el contexto (undefined si no hay: no se añade state).
export function navStateFor(listSearch: string | undefined): DiscNavState | undefined {
  return listSearch === undefined ? undefined : { listSearch }
}

// Del query string de la lista a los filtros que entiende el endpoint `neighbors`.
export function neighborParamsFrom(listSearch: string): NeighborParams {
  const p = new URLSearchParams(listSearch)
  const get = (k: string) => p.get(k) || undefined
  return { search: get("search"), format: get("format"), condition: get("condition"), genre: get("genre"), sort: get("sort") }
}

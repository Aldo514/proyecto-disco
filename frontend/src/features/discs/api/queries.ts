import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { api } from "@/api/client"
import { ApiError, toApiError } from "@/api/errors"
import type { DiscStatus } from "@/api/types"
import type { DiscFilters } from "./filters"
import { discKeys } from "./keys"

// Listado paginado. `placeholderData: keepPreviousData` mantiene la página anterior en pantalla
// mientras llega la nueva, así la paginación no parpadea.
export function useDiscs(filters: DiscFilters) {
  return useQuery({
    queryKey: discKeys.list(filters),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/discs", {
        params: {
          query: {
            // Los parámetros vacíos se omiten (undefined) para no enviar "format=".
            search: filters.search || undefined,
            format: filters.format || undefined,
            condition: filters.condition || undefined,
            genre: filters.genre || undefined,
            status: filters.status,
            sort: filters.sort,
            page: filters.page,
            pageSize: filters.pageSize,
          },
        },
        signal,
      })
      if (!data) throw toApiError(error, response, "No se pudo cargar la colección")
      return data
    },
    placeholderData: keepPreviousData,
  })
}

export function useDisc(id: number) {
  return useQuery({
    queryKey: discKeys.detail(id),
    enabled: Number.isFinite(id),
    // Un 404 no tiene sentido reintentarlo.
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 1,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/discs/{id}", {
        params: { path: { id } },
        signal,
      })
      if (!data) throw toApiError(error, response, "No se pudo cargar el disco")
      return data
    },
  })
}

// Géneros de una lista (colección o deseos): alimentan el filtro y las sugerencias del formulario.
export function useGenres(status: DiscStatus = "Owned") {
  return useQuery({
    queryKey: discKeys.genres(status),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/discs/genres", {
        params: { query: { status } },
        signal,
      })
      if (!data) throw toApiError(error, response, "No se pudieron cargar los géneros")
      return data
    },
  })
}

// Búsqueda en Discogs a través del backend. Solo se lanza con 2+ caracteres.
export function useMetadataSearch(query: string) {
  const trimmed = query.trim()
  return useQuery({
    queryKey: discKeys.metadata(trimmed),
    enabled: trimmed.length >= 2,
    staleTime: 10 * 60_000, // los resultados de Discogs cambian poco
    retry: false,
    queryFn: async ({ signal }) => {
      const { data, response } = await api.GET("/api/metadata/search", {
        params: { query: { query: trimmed } },
        signal,
      })
      if (!data) {
        // Mensajes propios según el estado: 502 = Discogs falla, 503 = sin token configurado.
        const message =
          response.status === 502
            ? "Discogs no está disponible ahora"
            : response.status === 503
              ? "Discogs no está configurado"
              : "No se pudo buscar en Discogs"
        throw new ApiError(message, response.status)
      }
      return data
    },
  })
}

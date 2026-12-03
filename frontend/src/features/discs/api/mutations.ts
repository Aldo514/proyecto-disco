import { useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/api/client"
import { toApiError } from "@/api/errors"
import type { AcquireRequest, DiscRequest } from "@/api/types"
import { statsKeys } from "@/features/stats/api/keys"
import { discKeys } from "./keys"

// Tras modificar datos quedan obsoletos las listas, los detalles, los géneros (`discKeys.all`)
// y las estadísticas (`statsKeys.all`). Se exporta porque la importación desde Discogs también lo usa.
export function useInvalidateDiscData() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: discKeys.all }),
      queryClient.invalidateQueries({ queryKey: statsKeys.all }),
    ])
}

export function useCreateDisc() {
  const invalidate = useInvalidateDiscData()
  return useMutation({
    mutationFn: async (body: DiscRequest) => {
      const { data, error, response } = await api.POST("/api/discs", { body })
      if (!data) throw toApiError(error, response, "No se pudo crear el disco")
      return data
    },
    onSuccess: invalidate,
  })
}

export function useUpdateDisc(id: number) {
  const invalidate = useInvalidateDiscData()
  return useMutation({
    mutationFn: async (body: DiscRequest) => {
      const { error, response } = await api.PUT("/api/discs/{id}", {
        params: { path: { id } },
        body,
      })
      if (!response.ok) throw toApiError(error, response, "No se pudo guardar el disco")
    },
    onSuccess: invalidate,
  })
}

export function useDeleteDisc() {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateDiscData()
  return useMutation({
    mutationFn: async (id: number) => {
      const { error, response } = await api.DELETE("/api/discs/{id}", {
        params: { path: { id } },
      })
      if (!response.ok) throw toApiError(error, response, "No se pudo borrar el disco")
      return id
    },
    onSuccess: async (id) => {
      queryClient.removeQueries({ queryKey: discKeys.detail(id) })
      await invalidate()
    },
  })
}

// "¡Lo compré!": pasa un deseo (Wanted) a la colección (Owned), con precio, fecha y estado opcionales.
export function useAcquireDisc(id: number) {
  const invalidate = useInvalidateDiscData()
  return useMutation({
    mutationFn: async (body: AcquireRequest) => {
      const { data, error, response } = await api.POST("/api/discs/{id}/acquire", {
        params: { path: { id } },
        body,
      })
      if (!data) throw toApiError(error, response, "No se pudo mover a tu colección")
      return data
    },
    onSuccess: invalidate,
  })
}

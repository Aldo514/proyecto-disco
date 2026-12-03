import { useMutation, useQueryClient } from "@tanstack/react-query"
import { api } from "@/api/client"
import { toApiError } from "@/api/errors"
import type { DiscRequest } from "@/api/types"
import { discKeys } from "./keys"

// Tras modificar datos, las listas (y los géneros, que pueden cambiar) quedan obsoletas.
function useInvalidateLists() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: discKeys.lists() }),
      queryClient.invalidateQueries({ queryKey: discKeys.genres() }),
    ])
}

export function useCreateDisc() {
  const invalidate = useInvalidateLists()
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
  const queryClient = useQueryClient()
  const invalidate = useInvalidateLists()
  return useMutation({
    mutationFn: async (body: DiscRequest) => {
      const { error, response } = await api.PUT("/api/discs/{id}", {
        params: { path: { id } },
        body,
      })
      if (!response.ok) throw toApiError(error, response, "No se pudo guardar el disco")
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: discKeys.detail(id) })
      await invalidate()
    },
  })
}

export function useDeleteDisc() {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateLists()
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

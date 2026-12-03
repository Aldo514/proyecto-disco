import { useQuery } from "@tanstack/react-query"
import { api } from "@/api/client"
import { toApiError } from "@/api/errors"
import { statsKeys } from "./keys"

export function useStats() {
  return useQuery({
    queryKey: statsKeys.all,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/stats", { signal })
      if (!data) throw toApiError(error, response, "No se pudieron cargar las estadísticas")
      return data
    },
  })
}

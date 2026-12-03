import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/api/client"
import { ApiError } from "@/api/errors"
import { discKeys } from "./keys"

// Mensaje claro según el estado que devuelve el backend para la integración con Discogs.
function discogsError(status: number, fallback: string) {
  const message =
    status === 503
      ? "Discogs no está configurado en el servidor"
      : status === 404
        ? "No se encontró el usuario de Discogs configurado"
        : status === 502
          ? "Discogs no está disponible ahora. Inténtalo de nuevo en unos minutos"
          : fallback
  return new ApiError(message, status)
}

// Vista previa de la importación. Solo se lanza con el diálogo abierto (`enabled`) y se
// vuelve a pedir cada vez que se abre (staleTime 0 + gcTime 0) porque la colección puede cambiar.
export function useImportPreview(enabled: boolean) {
  return useQuery({
    queryKey: discKeys.discogsPreview(),
    enabled,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data, response } = await api.GET("/api/discogs/import/preview", { signal })
      if (!data) throw discogsError(response.status, "No se pudo leer tu colección de Discogs")
      return data
    },
  })
}

export function useImportFromDiscogs() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, response } = await api.POST("/api/discogs/import")
      if (!data) throw discogsError(response.status, "No se pudo importar desde Discogs")
      return data
    },
    // Tras importar, las listas y los géneros quedan obsoletos.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: discKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: discKeys.genres() }),
      ]),
  })
}

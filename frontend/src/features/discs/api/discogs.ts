import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/api/client"
import { ApiError, toApiError } from "@/api/errors"
import { discKeys } from "./keys"

// Errores de la integración con Discogs. Se usa el `detail` del ProblemDetails cuando existe
// (el backend explica el motivo: token rechazado, no conectado…) y, si no, un mensaje genérico
// según el estado. `code` ("discogs_not_connected" / "discogs_reconnect") llega en `extensions`.
function discogsError(error: unknown, response: Response, fallback: string) {
  const problem = (typeof error === "object" && error !== null ? error : {}) as { detail?: string | null }
  if (problem.detail) return toApiError(error, response, fallback)

  const status = response.status
  const message =
    status === 503
      ? "Discogs no está configurado en el servidor"
      : status === 404
        ? "No se encontró el usuario de Discogs"
        : status === 502
          ? "Discogs no está disponible ahora. Inténtalo de nuevo en unos minutos"
          : fallback
  const apiError = toApiError(error, response, message)
  // toApiError prefiere `title` (genérico) a nuestro mensaje: lo sustituimos.
  apiError.message = message
  return apiError
}

// Códigos de error que significan "hay que ir al perfil a conectar/reconectar Discogs".
export function needsDiscogsConnection(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === "discogs_not_connected" || error.code === "discogs_reconnect")
  )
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
      const { data, error, response } = await api.GET("/api/discogs/import/preview", { signal })
      if (!data) throw discogsError(error, response, "No se pudo leer tu colección de Discogs")
      return data
    },
  })
}

export function useImportFromDiscogs() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST("/api/discogs/import")
      if (!data) throw discogsError(error, response, "No se pudo importar desde Discogs")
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

import { useMutation, useQuery } from "@tanstack/react-query"
import { api } from "@/api/client"
import { ApiError, toApiError } from "@/api/errors"
import { useInvalidateDiscData } from "./mutations"
import { discKeys, type ImportKind } from "./keys"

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

// Resumen común de la vista previa. La colección y la wantlist devuelven formas parecidas pero con
// nombres distintos (alreadyImported / alreadyInCollection), así que se normalizan aquí y el diálogo
// es el mismo para las dos.
export interface ImportPreviewData {
  username: string
  totalInDiscogs: number
  /** Ya presentes en la app: importados (colección) o en colección/deseos (wantlist). */
  alreadyHave: number
  /** Solo wantlist: coinciden con un disco que ya tienes y no se añadirán. */
  possibleDuplicates: number
  /** Solo colección: discos creados a mano que se vincularán con un ejemplar de Discogs. */
  linked: number
  toImport: number
  sample: { title: string; artist: string; year: number | null; format: string }[]
  /** Solo colección: deseos que pasarán a la colección al importar. */
  fromWishlist: number
}

export interface ImportResultData {
  imported: number
  /** Solo wantlist: omitidos por coincidir con un disco que ya tenías. */
  skippedAsDuplicates: number
  /** Solo colección: discos manuales vinculados con un ejemplar de Discogs. */
  linked: number
  /** Solo colección: deseos que han pasado a la colección. */
  promotedFromWishlist: number
}

// Vista previa de la importación. Solo se lanza con el diálogo abierto (`enabled`) y se
// vuelve a pedir cada vez que se abre (staleTime 0 + gcTime 0) porque la colección puede cambiar.
export function useImportPreview(kind: ImportKind, enabled: boolean) {
  return useQuery({
    queryKey: discKeys.discogsPreview(kind),
    enabled,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }): Promise<ImportPreviewData> => {
      if (kind === "wantlist") {
        const { data, error, response } = await api.GET("/api/discogs/wantlist/preview", { signal })
        if (!data) throw discogsError(error, response, "No se pudo leer tu lista de deseos de Discogs")
        const { alreadyInCollection, ...rest } = data
        return { ...rest, alreadyHave: alreadyInCollection, fromWishlist: 0, linked: 0 }
      }
      const { data, error, response } = await api.GET("/api/discogs/import/preview", { signal })
      if (!data) throw discogsError(error, response, "No se pudo leer tu colección de Discogs")
      const { alreadyImported, ...rest } = data
      return { ...rest, alreadyHave: alreadyImported, possibleDuplicates: 0 }
    },
  })
}

export function useImportFromDiscogs(kind: ImportKind) {
  const invalidate = useInvalidateDiscData()
  return useMutation({
    mutationFn: async (): Promise<ImportResultData> => {
      if (kind === "wantlist") {
        const { data, error, response } = await api.POST("/api/discogs/wantlist/import")
        if (!data) throw discogsError(error, response, "No se pudo importar tu lista de deseos")
        return { ...data, promotedFromWishlist: 0, linked: 0 }
      }
      const { data, error, response } = await api.POST("/api/discogs/import")
      if (!data) throw discogsError(error, response, "No se pudo importar desde Discogs")
      return { ...data, skippedAsDuplicates: 0 }
    },
    // Tras importar, listas, géneros y estadísticas quedan obsoletos.
    onSuccess: invalidate,
  })
}

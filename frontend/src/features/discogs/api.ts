import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/api/client"
import { toApiError } from "@/api/errors"
import { discKeys } from "@/features/discs/api/keys"

// Claves de caché de la vinculación con Discogs (propias, separadas de las de discos).
export const discogsKeys = {
  all: ["discogs"] as const,
  connection: () => [...discogsKeys.all, "connection"] as const,
}

// Estado de la vinculación de la cuenta de Discogs del usuario actual.
export function useDiscogsConnection() {
  return useQuery({
    queryKey: discogsKeys.connection(),
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/discogs/connection", { signal })
      if (!data) throw toApiError(error, response, "No se pudo comprobar la conexión con Discogs")
      return data
    },
  })
}

// Inicia la vinculación (OAuth 1.0a): el backend devuelve la URL de autorización de Discogs y el
// navegador sale de la app hacia ella. Al terminar, Discogs vuelve a /api/discogs/callback y el
// backend redirige a /profile?discogs=... (ver ProfilePage).
export function useConnectDiscogs() {
  return useMutation({
    mutationFn: async () => {
      const { data, error, response } = await api.POST("/api/discogs/connect")
      if (!data) throw toApiError(error, response, "No se pudo conectar con Discogs")
      return data
    },
    // Sin onSettled: tras el éxito la página se descarga, así que `isPending` se mantiene
    // un instante más con `isSuccess` y el botón sigue en "Redirigiendo a Discogs…".
    onSuccess: ({ authorizeUrl }) => window.location.assign(authorizeUrl),
  })
}

// Desvincula la cuenta. Los discos ya importados se conservan.
export function useDisconnectDiscogs() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await api.DELETE("/api/discogs/connection")
      if (!response.ok) throw toApiError(error, response, "No se pudo desconectar Discogs")
    },
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: discogsKeys.connection() }),
        queryClient.invalidateQueries({ queryKey: discKeys.discogsPreview() }),
      ]),
  })
}

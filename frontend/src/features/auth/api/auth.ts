import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { api } from "@/api/client"
import { toApiError } from "@/api/errors"
import type { CurrentUser } from "@/api/types"
import { authKeys } from "./keys"

// Borra los datos del usuario anterior: la caché de React Query (salvo la sesión) y la caché
// de la PWA (`api-discs` y `api-stats`, que el service worker usa para ver la colección y las
// estadísticas sin conexión).
// Sin esto, otro usuario del mismo navegador podría ver discos ajenos sin conexión.
async function clearPrivateData(queryClient: QueryClient) {
  queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== authKeys.all[0] })
  if ("caches" in window) {
    // Nombres actuales (con prefijo propio) y antiguos (PWA ya instalada con la versión anterior).
    const names = ["proyecto-disco-api-discs", "proyecto-disco-api-stats", "api-discs", "api-stats"]
    await Promise.all(names.map((name) => caches.delete(name)))
  }
}

// Último usuario verificado por el servidor. Permite abrir la PWA sin conexión: la colección está
// en la caché del service worker (`api-discs`), pero `/api/auth/me` nunca se cachea (es la fuente de
// verdad de la sesión), así que sin red no podríamos saber quién eres y RequireAuth te mandaría a /login.
// localStorage es por origen (no por ruta): el prefijo evita choques con otras apps del dominio.
const LAST_USER_KEY = "proyecto-disco.lastUser"
const OLD_LAST_USER_KEY = "pd.lastUser" // clave anterior: se lee como respaldo y se borra al escribir

function readLastUser(): string | null {
  try {
    return localStorage.getItem(LAST_USER_KEY) ?? localStorage.getItem(OLD_LAST_USER_KEY)
  } catch {
    return null // localStorage puede no estar disponible (modo privado, cuota…)
  }
}

function writeLastUser(email: string | null) {
  try {
    if (email) localStorage.setItem(LAST_USER_KEY, email)
    else localStorage.removeItem(LAST_USER_KEY)
    localStorage.removeItem(OLD_LAST_USER_KEY) // migración: la clave antigua ya no se usa
  } catch {
    // Sin localStorage simplemente no hay modo sin conexión.
  }
}

// Usuario de la sesión. `offline: true` = NO verificado por el servidor: solo es el último usuario
// conocido y sirve únicamente para dejar ver la app sin red. Cualquier petición real seguirá
// dependiendo de la cookie, así que no da acceso a nada.
export type SessionUser = CurrentUser & { offline?: boolean }

// Usuario actual, o `null` si no hay sesión (el 401 no es un error aquí: es el caso "anónimo").
export function useCurrentUser() {
  return useQuery({
    queryKey: authKeys.me(),
    retry: false,
    queryFn: async ({ signal }): Promise<SessionUser | null> => {
      let result
      try {
        result = await api.GET("/api/auth/me", { signal })
      } catch (err) {
        // fetch lanza TypeError cuando no hay red (el servidor ni responde). Una cancelación
        // (AbortError) o cualquier otro fallo se propaga tal cual.
        const email = readLastUser()
        if (err instanceof TypeError && email) return { email, offline: true }
        throw err
      }
      const { data, error, response } = result
      if (response.status === 401) {
        writeLastUser(null)
        return null
      }
      if (!data) throw toApiError(error, response, "No se pudo comprobar la sesión")
      writeLastUser(data.email)
      return data
    },
  })
}

interface Credentials {
  email: string
  password: string
}

// Inicia sesión: el servidor responde con la cookie HttpOnly (`useCookies=true`).
async function postLogin(body: Credentials) {
  const { error, response } = await api.POST("/api/auth/login", {
    params: { query: { useCookies: true } },
    body,
  })
  if (!response.ok) throw toApiError(error, response, "No se pudo iniciar sesión")
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: postLogin,
    onSuccess: async () => {
      // Por si el usuario anterior no cerró sesión: no heredar sus datos.
      await clearPrivateData(queryClient)
      await queryClient.invalidateQueries({ queryKey: authKeys.me() })
    },
  })
}

export function useRegister() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: Credentials) => {
      const { error, response } = await api.POST("/api/auth/register", { body })
      if (!response.ok) throw toApiError(error, response, "No se pudo crear la cuenta")
      // Tras registrarse entramos directamente.
      await postLogin(body)
    },
    onSuccess: async () => {
      await clearPrivateData(queryClient)
      await queryClient.invalidateQueries({ queryKey: authKeys.me() })
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await api.POST("/api/auth/logout")
      if (!response.ok) throw toApiError(error, response, "No se pudo cerrar la sesión")
    },
    onSuccess: async () => {
      writeLastUser(null)
      await clearPrivateData(queryClient)
      queryClient.clear()
      queryClient.setQueryData(authKeys.me(), null)
      navigate("/login", { replace: true })
    },
  })
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: async (email: string) => {
      const { error, response } = await api.POST("/api/auth/forgotPassword", { body: { email } })
      if (!response.ok) throw toApiError(error, response, "No se pudo enviar la solicitud")
    },
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async (body: { email: string; resetCode: string; newPassword: string }) => {
      const { error, response } = await api.POST("/api/auth/resetPassword", { body })
      if (!response.ok) throw toApiError(error, response, "No se pudo restablecer la contraseña")
    },
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (body: { oldPassword: string; newPassword: string }) => {
      const { error, response } = await api.POST("/api/auth/manage/info", { body })
      if (!response.ok) throw toApiError(error, response, "No se pudo cambiar la contraseña")
    },
  })
}

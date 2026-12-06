import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ApiError } from "@/api/errors"
import { authKeys } from "@/features/auth/api/keys"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { useState, type ReactNode } from "react"
import { ThemeProvider } from "@/components/theme/ThemeProvider"
import { PwaUpdatePrompt } from "@/components/pwa/PwaUpdatePrompt"
import { Toaster } from "@/components/ui/sonner"
import { appPathname } from "@/lib/base-path"

// Rutas accesibles sin sesión: un 401 en ellas es normal (p. ej. credenciales incorrectas).
const PUBLIC_PATHS = ["/login", "/register", "/forgot-password", "/reset-password"]

function createQueryClient() {
  // Si la sesión caduca, cualquier petición devuelve 401. Marcamos `me` como "sin sesión"
  // y el guard (RequireAuth) redirige a /login. No hacemos nada en páginas públicas.
  const handle401 = (error: unknown) => {
    if (!(error instanceof ApiError) || error.status !== 401) return
    // window.location incluye la base (/aldo/login): se quita para comparar con PUBLIC_PATHS.
    if (PUBLIC_PATHS.includes(appPathname(window.location.pathname))) return
    client.setQueryData(authKeys.me(), null)
  }

  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handle401 }),
    mutationCache: new MutationCache({ onError: handle401 }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Un error 4xx (sin sesión, no encontrado…) no mejora al reintentar.
        retry: (failureCount, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1,
      },
    },
  })
  return client
}

export function Providers({ children }: { children: ReactNode }) {
  // El QueryClient guarda la caché de TanStack Query; se crea una sola vez por montaje.
  const [queryClient] = useState(createQueryClient)

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        {children}
        <Toaster richColors position="bottom-right" />
        <PwaUpdatePrompt />
        {/* Las devtools solo se incluyen en desarrollo (Vite elimina esta rama en build). */}
        {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
      </QueryClientProvider>
    </ThemeProvider>
  )
}

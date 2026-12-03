import { Loader2 } from "lucide-react"
import { Navigate, Outlet, useLocation } from "react-router"
import { useCurrentUser } from "../api/auth"

// Guard de las rutas protegidas: espera a saber si hay sesión y, si no la hay, manda a /login
// guardando en `returnTo` la ruta actual para volver tras entrar.
export function RequireAuth() {
  const { data: user, isPending, isError } = useCurrentUser()
  const location = useLocation()

  if (isPending) return <FullPageLoader />
  // Error de red u otro fallo al comprobar la sesión (no un 401): no es seguro asumir que hay sesión.
  if (isError || !user) {
    const returnTo = location.pathname + location.search
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />
  }
  return <Outlet />
}

// Guard inverso de /login y /register: con sesión iniciada no tienen sentido.
export function RedirectIfAuthenticated() {
  const { data: user, isPending } = useCurrentUser()
  if (isPending) return <FullPageLoader />
  if (user) return <Navigate to="/" replace />
  return <Outlet />
}

function FullPageLoader() {
  return (
    <div className="flex min-h-[50svh] items-center justify-center text-muted-foreground" role="status">
      <Loader2 className="size-6 animate-spin" aria-label="Cargando" />
    </div>
  )
}

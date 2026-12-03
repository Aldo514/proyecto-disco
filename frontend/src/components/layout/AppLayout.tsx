import { Disc3, LogOut, Plus, User, WifiOff } from "lucide-react"
import { Link, Outlet, useLocation } from "react-router"
import { toast } from "sonner"
import { errorMessage } from "@/api/errors"
import { ThemeToggle } from "@/components/theme/ThemeToggle"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useCurrentUser, useLogout } from "@/features/auth/api/auth"
import { cn } from "@/lib/utils"

// Menú del usuario: icono (y email truncado en escritorio) con "Mi perfil" y "Cerrar sesión".
function UserMenu({ email }: { email: string }) {
  const logout = useLogout()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="max-w-52 sm:px-3" aria-label="Menú de usuario" />}
      >
        <User />
        <span className="hidden truncate sm:inline">{email}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem render={<Link to="/profile" />}>
          <User />
          Mi perfil
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => logout.mutate(undefined, { onError: (e) => toast.error(errorMessage(e)) })}
        >
          <LogOut />
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppLayout() {
  // Sin sesión (páginas públicas) la cabecera solo muestra el logo y el selector de tema.
  const { data: user } = useCurrentUser()
  // "Añadir disco" abre el modal de la lista (/?new=1). Si ya estamos en "/", se conservan los
  // filtros de la URL; desde otra página se va a "/" con solo `new=1`.
  const location = useLocation()
  const newParams = new URLSearchParams(location.pathname === "/" ? location.search : "")
  newParams.set("new", "1")

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-2 px-4 sm:h-14">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <Disc3 className="size-6 text-primary" aria-hidden />
            <span className="text-base sm:text-lg">Proyecto Disco</span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            {user && (
              // Los botones de shadcn (base-ui) no son enlaces: usamos buttonVariants sobre <Link>.
              <Link to={`/?${newParams.toString()}`} className={cn(buttonVariants({ size: "default" }))}>
                <Plus />
                <span className="hidden sm:inline">Añadir disco</span>
                <span className="sm:hidden">Añadir</span>
              </Link>
            )}
            {user?.offline && (
              // No hay conexión con el servidor: se muestra la colección guardada en la caché.
              <span
                role="status"
                className="flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground"
              >
                <WifiOff className="size-3.5" aria-hidden />
                Sin conexión
              </span>
            )}
            <ThemeToggle />
            {user && <UserMenu email={user.email} />}
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {/* Outlet: aquí React Router pinta la página que corresponda a la ruta. */}
        <Outlet />
      </main>
    </div>
  )
}

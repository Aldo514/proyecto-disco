import { BarChart3, Disc3, Heart, Library, LogOut, Plus, User, WifiOff } from "lucide-react"
import { Link, NavLink, Outlet, useLocation } from "react-router"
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

// Secciones principales. `short` es la etiqueta de la barra inferior del móvil (poco ancho).
// `end` hace que "/" solo esté activo en la ruta exacta (si no, lo estaría en todas).
const NAV_ITEMS = [
  { to: "/", label: "Colección", short: "Colección", icon: Library, end: true },
  { to: "/wishlist", label: "Deseos", short: "Deseos", icon: Heart, end: false },
  { to: "/stats", label: "Estadísticas", short: "Stats", icon: BarChart3, end: false },
]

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

// Estilo del enlace de la cabecera: NavLink pasa `isActive` a la función de className.
const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
    isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
  )

export function AppLayout() {
  // Sin sesión (páginas públicas) la cabecera solo muestra el logo y el selector de tema.
  const { data: user } = useCurrentUser()
  // "Añadir" abre el modal de alta de la página actual si es una lista ("/" o "/wishlist"),
  // conservando sus filtros y con su estado por defecto (disco / deseo). Desde otra página lleva a "/?new=1".
  const location = useLocation()
  const inList = location.pathname === "/" || location.pathname === "/wishlist"
  const newParams = new URLSearchParams(inList ? location.search : "")
  newParams.set("new", "1")
  const addPath = location.pathname === "/wishlist" ? "/wishlist" : "/"
  const addLabel = location.pathname === "/wishlist" ? "Añadir deseo" : "Añadir disco"

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-2 px-4 sm:h-14">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <Disc3 className="size-6 text-primary" aria-hidden />
            <span className="text-base sm:text-lg">Proyecto Disco</span>
          </Link>
          {user && (
            // Navegación principal en escritorio/tablet. En móvil no cabe en la cabecera: allí va
            // la barra inferior (más abajo).
            <nav aria-label="Secciones" className="mr-auto ml-2 hidden items-center gap-1 sm:flex">
              {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={navLinkClass}>
                  <Icon className="size-4" aria-hidden />
                  {label}
                </NavLink>
              ))}
            </nav>
          )}
          <div className="flex items-center gap-1 sm:gap-2">
            {user && (
              // Los botones de shadcn (base-ui) no son enlaces: usamos buttonVariants sobre <Link>.
              <Link to={`${addPath}?${newParams.toString()}`} className={cn(buttonVariants({ size: "default" }))}>
                <Plus />
                <span className="hidden sm:inline">{addLabel}</span>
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
      {/* Con la barra inferior (solo móvil y con sesión) se deja hueco abajo para no tapar el contenido. */}
      <main className={cn("mx-auto w-full max-w-6xl flex-1 px-4 py-6", user && "pb-24 sm:pb-6")}>
        {/* Outlet: aquí React Router pinta la página que corresponda a la ruta. */}
        <Outlet />
      </main>
      {user && (
        // Barra inferior fija solo en móvil (sm:hidden): icono + texto corto, al alcance del pulgar.
        // `safe-area` evita el gesto de inicio de iOS; el fondo opaco-translúcido imita la cabecera.
        <nav
          aria-label="Secciones"
          className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
        >
          <ul className="grid grid-cols-3">
            {NAV_ITEMS.map(({ to, short, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  aria-label={label}
                  className={({ isActive }) =>
                    cn(
                      "flex flex-col items-center gap-0.5 py-2 text-xs font-medium transition-colors",
                      isActive ? "text-primary" : "text-muted-foreground hover:text-foreground",
                    )
                  }
                >
                  <Icon className="size-5" aria-hidden />
                  {short}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  )
}

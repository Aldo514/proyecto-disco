import { BarChart3, Heart, Library, LogOut, User, WifiOff } from "lucide-react"
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router"
import { toast } from "sonner"
import { errorMessage } from "@/api/errors"
import { AsciiLogo } from "@/components/brand/AsciiLogo"
import { CopperBars } from "@/components/effects/CopperBars"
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
import { useHotkey } from "@/lib/use-hotkey"
import { cn } from "@/lib/utils"
import { DiscMarquee } from "./DiscMarquee"

// Secciones principales. `short` es la etiqueta de la barra inferior del móvil (poco ancho).
// `end` hace que "/" solo esté activo en la ruta exacta (si no, lo estaría en todas).
const NAV_ITEMS = [
  { to: "/", label: "colección", short: "colección", icon: Library, end: true },
  { to: "/wishlist", label: "deseos", short: "deseos", icon: Heart, end: false },
  { to: "/stats", label: "stats", short: "stats", icon: BarChart3, end: false },
]

// Menú del usuario: icono (y email truncado en escritorio) con "Mi perfil" y "Cerrar sesión".
function UserMenu({ email }: { email: string }) {
  const logout = useLogout()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" className="max-w-52 xl:px-3" aria-label="Menú de usuario" />}
      >
        <User />
        <span className="hidden truncate xl:inline">{email}</span>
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

// Estilo del enlace de la cabecera (estilo terminal): NavLink pasa `isActive` a la función de className.
// El activo va entre corchetes (ver `NavLabel`) y en negrita; React Router le pone `aria-current="page"`.
const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    // `nav-tab`: gancho para el relieve del tema winamp (ver index.css).
    "nav-tab px-2 py-1.5 text-sm transition-colors",
    isActive ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
  )

// Los corchetes se reservan (invisibles) en los inactivos para que el texto no se desplace al cambiar.
function NavLabel({ active, children }: { active: boolean; children: string }) {
  return (
    <>
      <span className={active ? undefined : "invisible"} aria-hidden>
        [
      </span>
      {children}
      <span className={active ? undefined : "invisible"} aria-hidden>
        ]
      </span>
    </>
  )
}

export function AppLayout() {
  // Sin sesión (páginas públicas) la cabecera solo muestra el logo y el selector de tema.
  const { data: user } = useCurrentUser()
  // "Añadir" abre el modal de alta de la página actual si es una lista ("/" o "/wishlist"),
  // conservando sus filtros y con su estado por defecto (disco / deseo). Desde otra página lleva a "/?new=1".
  const location = useLocation()
  // Atajos globales de navegación (los que anuncia la marquesina). Solo con sesión iniciada;
  // useHotkey ya ignora los campos de texto y los diálogos abiertos.
  const navigate = useNavigate()
  const hasSession = !!user
  useHotkey("c", () => navigate("/"), { enabled: hasSession })
  useHotkey("d", () => navigate("/wishlist"), { enabled: hasSession })
  useHotkey("e", () => navigate("/stats"), { enabled: hasSession })
  useHotkey("p", () => navigate("/profile"), { enabled: hasSession })
  const inList = location.pathname === "/" || location.pathname === "/wishlist"
  const newParams = new URLSearchParams(inList ? location.search : "")
  newParams.set("new", "1")
  const addPath = location.pathname === "/wishlist" ? "/wishlist" : "/"
  const addLabel = location.pathname === "/wishlist" ? "añadir deseo" : "añadir disco"

  return (
    <div className="flex min-h-svh flex-col">
      {/* Cabecera pegajosa y opaca; las barras de cobre van arriba del todo. */}
      <header className="sticky top-0 z-40 border-b bg-background">
        {/* Barra de título tipo ventana de reproductor: solo se ve en el tema retro (ver
            .retro-titlebar en index.css). En ese tema sustituye al logo de la fila de abajo. */}
        <Link to="/" aria-label="Proyecto Disco" className="retro-titlebar">
          <span aria-hidden className="retro-titlebar-stripes" />
          <span aria-hidden className="retro-titlebar-name">PROYECTO DISCO</span>
          <span aria-hidden className="retro-titlebar-stripes" />
        </Link>
        <CopperBars height={40} />
        <div className="mx-auto flex h-12 max-w-6xl items-center gap-2 px-4 sm:h-14">
          {user && (
            // Sin sesión no se pinta: en login/registro el logo grande lo pone AuthShell (una sola vez).
            <Link to="/" aria-label="Proyecto Disco" className="brand-logo flex shrink-0 items-center">
              {/* El logo ASCII (~350 px) solo cabe en pantallas muy anchas (xl); antes, el texto. */}
              <span className="font-display text-2xl leading-none xl:hidden">proyecto disco</span>
              <AsciiLogo size="sm" className="hidden xl:block" />
            </Link>
          )}
          {user && (
            // Navegación principal en escritorio/tablet. En móvil no cabe en la cabecera: allí va
            // la barra inferior (más abajo).
            <nav aria-label="Secciones" className="mr-auto ml-4 hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ to, label, end }) => (
                <NavLink key={to} to={to} end={end} className={navLinkClass}>
                  {({ isActive }) => <NavLabel active={isActive}>{label}</NavLabel>}
                </NavLink>
              ))}
            </nav>
          )}
          <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-2">
            {user && (
              // Los botones de shadcn (base-ui) no son enlaces: usamos buttonVariants sobre <Link>.
              <Link
                data-slot="button"
                to={`${addPath}?${newParams.toString()}`}
                className={cn(buttonVariants({ variant: "outline", size: "default" }))}
              >
                <span aria-hidden>[+]</span>
                <span className="hidden md:inline">{addLabel}</span>
                <span className="md:hidden">añadir</span>
              </Link>
            )}
            {user?.offline && (
              // No hay conexión con el servidor: se muestra la colección guardada en la caché.
              <span
                role="status"
                className="flex items-center gap-1 border bg-muted px-2 py-1 text-xs text-muted-foreground"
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
      <main className={cn("mx-auto w-full max-w-6xl flex-1 px-4 py-6", user && "pb-24 md:pb-6")}>
        {/* Outlet: aquí React Router pinta la página que corresponda a la ruta. */}
        <Outlet />
      </main>
      {user && (
        // Barra inferior fija solo en móvil (md:hidden): icono + texto corto, al alcance del pulgar.
        // `safe-area` evita el gesto de inicio de iOS; fondo opaco como la cabecera.
        <nav
          aria-label="Secciones"
          className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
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
                      "nav-tab flex flex-col items-center gap-0.5 py-2 text-xs transition-colors",
                      isActive ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className="size-5" aria-hidden />
                      <span>{isActive ? `[${short}]` : short}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {/* Banda de discos al azar: solo con sesión y desde `md`, para no chocar con la barra inferior del móvil. */}
      {user && <DiscMarquee />}
    </div>
  )
}

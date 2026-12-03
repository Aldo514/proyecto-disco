import { Disc3, Plus } from "lucide-react"
import { Link, Outlet } from "react-router"
import { ThemeToggle } from "@/components/theme/ThemeToggle"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function AppLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-2 px-4 sm:h-14">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <Disc3 className="size-6 text-primary" aria-hidden />
            <span className="text-base sm:text-lg">Proyecto Disco</span>
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Los botones de shadcn (base-ui) no son enlaces: usamos buttonVariants sobre <Link>. */}
            <Link to="/discs/new" className={cn(buttonVariants({ size: "default" }))}>
              <Plus />
              <span className="hidden sm:inline">Añadir disco</span>
              <span className="sm:hidden">Añadir</span>
            </Link>
            <ThemeToggle />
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

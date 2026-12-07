import { Link } from "react-router"
import type { DiscStatus, Disc } from "@/api/types"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { formatLabels, priorityLabels } from "../labels"
import { navStateFor } from "../navigation"
import { AcquireButton } from "./AcquireDialog"
import { DiscCover } from "./DiscCover"

// Columnas de la tabla (cabecera y filas comparten plantilla para que alineen).
// En móvil: miniatura + texto (+ acción). Desde md: miniatura, #, artista, título, año, formato
// (y en deseos prioridad + acción). Las clases se escriben completas para que Tailwind las vea.
const COLUMNS: Record<DiscStatus, string> = {
  Owned: "grid-cols-[2rem_1fr] md:grid-cols-[2rem_2rem_1fr_1.5fr_3.5rem_6rem]",
  Wanted: "grid-cols-[2rem_1fr_auto] md:grid-cols-[2rem_2rem_1fr_1.5fr_3.5rem_6rem_5rem_7.5rem]",
}

// Texto secundario: se invierte junto con la fila (hover o foco con teclado en el enlace).
const MUTED = "text-muted-foreground group-hover:text-background group-has-[a:focus-visible]:text-background"

export function DiscListHeader({ status }: { status: DiscStatus }) {
  return (
    <div
      aria-hidden
      className={cn(
        "hidden items-center gap-x-3 border-b border-dashed border-border px-2 pb-2 font-mono text-xs text-muted-foreground md:grid",
        COLUMNS[status],
      )}
    >
      <span />
      <span>#</span>
      <span>artista</span>
      <span>título</span>
      <span>año</span>
      <span>formato</span>
      {status === "Wanted" && (
        <>
          <span>prioridad</span>
          <span />
        </>
      )}
    </div>
  )
}

export function DiscListRow({
  disc,
  index,
  listSearch,
}: {
  disc: Disc
  index: number
  listSearch?: string
}) {
  const wanted = disc.status === "Wanted"
  return (
    // El enlace del título se "estira" (after:inset-0) para cubrir toda la fila: un solo enlace
    // accesible por teclado, y el botón de deseos queda por encima (z-10) sin anidarse en el <a>.
    <div
      data-slot="list-row"
      className={cn(
        "group relative grid items-center gap-x-3 px-2 py-1.5 font-mono text-sm",
        "hover:bg-foreground hover:text-background has-[a:focus-visible]:bg-foreground has-[a:focus-visible]:text-background",
        COLUMNS[disc.status],
      )}
    >
      <DiscCover
        size="sm"
        coverUrl={disc.coverUrl}
        title={disc.title}
        artist={disc.artist}
        className="size-8 max-md:row-span-2"
      />
      <span className={cn("hidden tabular-nums md:block", MUTED)}>
        {String(index).padStart(2, "0")}
      </span>
      {/* En móvil el artista es la segunda línea (más pequeña y atenuada); desde md, texto normal. */}
      <span className="truncate max-md:col-start-2 max-md:row-start-2 max-md:text-xs max-md:text-muted-foreground max-md:group-hover:text-background max-md:group-has-[a:focus-visible]:text-background">
        {disc.artist}
      </span>
      <span className="truncate max-md:col-start-2 max-md:row-start-1">
        <Link
          to={`/discs/${disc.id}`}
          state={navStateFor(listSearch)}
          className="outline-none after:absolute after:inset-0 group-hover:underline group-has-[a:focus-visible]:underline"
        >
          {disc.title}
        </Link>
      </span>
      <span className={cn("hidden tabular-nums md:block", MUTED)}>{disc.year ?? ""}</span>
      <span className={cn("hidden md:block", MUTED)}>{formatLabels[disc.format].toLowerCase()}</span>
      {wanted && (
        <>
          <span className={cn("hidden md:block", MUTED)}>
            {disc.priority ? `[${priorityLabels[disc.priority].toLowerCase()}]` : ""}
          </span>
          <span className="relative z-10 max-md:col-start-3 max-md:row-span-2 max-md:row-start-1">
            <AcquireButton disc={disc} size="sm" className="w-full" />
          </span>
        </>
      )}
    </div>
  )
}

export function DiscListSkeleton({ status, label }: { status: DiscStatus; label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="space-y-1">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-2 py-1.5">
          <Skeleton className="size-8 shrink-0" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className={cn("h-4 w-1/4", status === "Wanted" && "max-md:hidden")} />
        </div>
      ))}
    </div>
  )
}

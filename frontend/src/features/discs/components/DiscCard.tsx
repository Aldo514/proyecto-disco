import { Link } from "react-router"
import type { Disc } from "@/api/types"
import { Badge } from "@/components/ui/badge"
import { formatLabels } from "../labels"
import { AcquireButton } from "./AcquireDialog"
import { DiscCover } from "./DiscCover"
import { PriorityBadge } from "./PriorityBadge"

export function DiscCard({ disc }: { disc: Disc }) {
  const meta = [disc.year, formatLabels[disc.format]]
    .filter(Boolean)
    .join(" · ")
  const wanted = disc.status === "Wanted"

  return (
    // El botón "¡Lo compré!" no puede ir dentro del enlace (un botón dentro de un <a> es HTML
    // inválido), así que el contenedor agrupa el enlace al detalle y, en deseos, el botón debajo.
    <div>
      <Link
        to={`/discs/${disc.id}`}
        className="group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <DiscCover
          coverUrl={disc.coverUrl}
          title={disc.title}
          artist={disc.artist}
          className="shadow-sm ring-1 ring-foreground/10 transition-transform group-hover:-translate-y-0.5 group-hover:shadow-md"
        />
        <div className="mt-2 space-y-0.5 px-0.5">
          <h3 className="truncate text-sm font-medium" title={disc.title}>
            {disc.title}
          </h3>
          <p className="truncate text-sm text-muted-foreground">{disc.artist}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            <Badge variant="secondary" className="font-normal">
              {meta}
            </Badge>
            {wanted && disc.priority && <PriorityBadge priority={disc.priority} />}
          </div>
        </div>
      </Link>
      {wanted && <AcquireButton disc={disc} className="mt-2 w-full" />}
    </div>
  )
}

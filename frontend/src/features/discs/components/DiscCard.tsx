import { Link } from "react-router"
import type { Disc } from "@/api/types"
import { Badge } from "@/components/ui/badge"
import { formatLabels } from "../labels"
import { DiscCover } from "./DiscCover"

export function DiscCard({ disc }: { disc: Disc }) {
  const meta = [disc.year, formatLabels[disc.format]]
    .filter(Boolean)
    .join(" · ")

  return (
    // Toda la tarjeta es un enlace al detalle.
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
        <Badge variant="secondary" className="mt-1 font-normal">
          {meta}
        </Badge>
      </div>
    </Link>
  )
}

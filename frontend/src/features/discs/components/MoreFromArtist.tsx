import type { Disc } from "@/api/types"
import { DiscCard } from "./DiscCard"

// Otros discos del mismo artista (hasta 12), con la tarjeta en variante compacta.
export function MoreFromArtist({
  artist,
  discs,
  listSearch,
}: {
  artist: string
  discs: Disc[]
  listSearch: string
}) {
  if (discs.length === 0) return null
  return (
    <section className="space-y-3">
      <h2 className="font-mono text-sm text-muted-foreground">más de {artist.toLowerCase()}</h2>
      <ul className="grid grid-cols-3 gap-x-3 gap-y-5 md:grid-cols-6">
        {discs.map((d) => (
          <li key={d.id} className="min-w-0">
            <DiscCard disc={d} compact listSearch={listSearch} />
          </li>
        ))}
      </ul>
    </section>
  )
}

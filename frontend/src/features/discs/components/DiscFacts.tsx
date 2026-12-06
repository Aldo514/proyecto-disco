import type { DiscRelated } from "@/api/types"
import { cn } from "@/lib/utils"


// Tiempo desde una fecha "yyyy-MM-dd" en lenguaje natural: "este mes", "hace 3 meses", "hace 7 años".
function sinceText(isoDate: string) {
  const [y, m] = isoDate.split("-").map(Number)
  const now = new Date()
  const months = (now.getFullYear() - y!) * 12 + (now.getMonth() + 1 - m!)
  if (months < 1) return "este mes"
  if (months < 12) return `hace ${months} ${months === 1 ? "mes" : "meses"}`
  const years = Math.floor(months / 12)
  return `hace ${years} ${years === 1 ? "año" : "años"}`
}

// "Datos curiosos": chips con borde fino. El último lleva un "_" parpadeante (fijo con motion-reduce).
export function DiscFacts({
  related,
  artist,
  wanted,
}: {
  related: DiscRelated
  artist: string
  wanted: boolean
}) {
  const name = artist.toLowerCase()
  const facts: string[] = [
    `en tu ${wanted ? "lista de deseos" : "colección"} ${(() => {
      const t = sinceText(related.inCollectionSince)
      return t === "este mes" ? "desde este mes" : `desde ${t}`
    })()}`,
    `${wanted ? "deseo" : "disco"} nº ${related.collectionPosition} de ${related.collectionTotal}`,
  ]
  if (related.artistCount > 1) facts.push(`${related.artistCount} discos de ${name}`)
  const { artistFirstYear: first, artistLastYear: last } = related
  if (first != null && last != null && first !== last) {
    facts.push(`${name} en tu ${wanted ? "lista" : "colección"}: ${first}–${last}`)
  }

  return (
    <ul className="flex flex-wrap gap-2 font-mono text-xs">
      {facts.map((f, i) => (
        <li key={f} className={cn("border border-border px-2 py-1")}>
          &gt; {f}
          {i === facts.length - 1 && (
            <span
              aria-hidden
              className="animate-[disc-cursor-blink_1.1s_steps(1,end)_infinite] text-primary motion-reduce:animate-none"
            >
              _
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

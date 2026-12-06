import { Link } from "react-router"
import { cn } from "@/lib/utils"
import type { Disc } from "@/api/types"
import { formatLabels, priorityLabels } from "../labels"
import { AcquireButton } from "./AcquireDialog"
import { DiscCover } from "./DiscCover"
import { navStateFor } from "../navigation"
import "./effects.css"

// Cada línea de los "créditos" se teclea con retraso escalonado (0, 0.4 s, 0.8 s).
// steps(24) hace crecer el ancho a saltos; `both` mantiene el ancho 0 durante el retraso.
// Con motion-reduce no hay animación y la línea se muestra completa (w-full).
const TYPED_LINE =
  "block w-0 truncate group-hover:animate-[disc-type_0.4s_steps(24)_both] group-focus-visible:animate-[disc-type_0.4s_steps(24)_both] motion-reduce:w-full motion-reduce:group-hover:animate-none motion-reduce:group-focus-visible:animate-none"

// `listSearch`: query de la lista de origen, se pasa al detalle en el state del enlace.
// `compact`: variante pequeña (sin créditos tecleados ni etiquetas), para rejillas densas.
export function DiscCard({
  disc,
  listSearch,
  compact = false,
}: {
  disc: Disc
  listSearch?: string
  compact?: boolean
}) {
  const subtitle = [disc.artist, disc.year].filter(Boolean).join(" · ")
  const wanted = disc.status === "Wanted"
  // Etiqueta tipo "[lp]" (formato) y, en deseos, "[alta]" (prioridad) en texto plano.
  const tags = [
    `[${formatLabels[disc.format].toLowerCase()}]`,
    wanted && disc.priority ? `[${priorityLabels[disc.priority].toLowerCase()}]` : null,
  ]
    .filter(Boolean)
    .join(" ")
  const format = formatLabels[disc.format].toLowerCase()

  return (
    // El botón "¡Lo compré!" no puede ir dentro del enlace (un botón dentro de un <a> es HTML
    // inválido), así que el contenedor agrupa el enlace al detalle y, en deseos, el botón debajo.
    <div>
      <Link
        to={`/discs/${disc.id}`}
        state={navStateFor(listSearch)}
        className="group block outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div className="relative overflow-hidden border border-border">
          <DiscCover coverUrl={disc.coverUrl} title={disc.title} artist={disc.artist} />
          {/* "Créditos tecleados": velo claro (bg-background/70) con tres líneas que se escriben
              una tras otra al hover/foco. Es decorativo (aria-hidden): título y artista ya están
              debajo, y el recorte lo hace el overflow-hidden de la portada. */}
          <div
            aria-hidden
            className={cn("pointer-events-none absolute inset-0 flex flex-col justify-end gap-0.5 bg-background/70 p-2 font-mono text-xs text-foreground opacity-0 backdrop-blur-[1px] transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none", compact && "hidden")}
          >
            <span className={TYPED_LINE} style={{ animationDelay: "0s" }}>
              &gt; {disc.artist.toLowerCase()}
            </span>
            <span className={TYPED_LINE} style={{ animationDelay: "0.4s" }}>
              &gt; {disc.title.toLowerCase()}
              {disc.year ? ` · ${disc.year}` : ""}
            </span>
            <span className={TYPED_LINE} style={{ animationDelay: "0.8s" }}>
              &gt; {format} · [abrir]
              <span className="animate-[disc-cursor-blink_1.1s_steps(1,end)_infinite] text-primary motion-reduce:animate-none">
                _
              </span>
            </span>
          </div>
        </div>
        <div className="mt-2 space-y-0.5 font-mono">
          <h3 className="truncate text-sm font-medium group-hover:underline" title={disc.title}>
            {disc.title}
          </h3>
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
          {!compact && <p className="truncate text-xs text-muted-foreground">{tags}</p>}
        </div>
      </Link>
      {wanted && <AcquireButton disc={disc} className="mt-2 w-full" />}
    </div>
  )
}

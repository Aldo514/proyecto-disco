import type { Disc } from "@/api/types"
import { conditionLabels, formatDate, formatLabels, formatPrice, priorityLabels } from "../labels"

// Ficha técnica estilo NFO. El recuadro es un <fieldset> con <legend>: el navegador dibuja el
// título "incrustado" en el borde superior sin tener que contar caracteres de caja.
// Los datos son una <dl> (lista de definiciones) con puntos guía entre etiqueta y valor.
export function DiscNfo({ disc }: { disc: Disc }) {
  const purchased = [formatDate(disc.purchaseDate), formatPrice(disc.price)]
    .filter(Boolean)
    .join(" · ")

  const rows: [string, string | number | null | undefined][] = [
    ["artista", disc.artist],
    ["año", disc.year],
    ["sello", disc.label],
    ["formato", formatLabels[disc.format].toLowerCase()],
    ["género", disc.genre],
    ["estado", conditionLabels[disc.condition].toLowerCase()],
    ["comprado", purchased],
    ["prioridad", disc.status === "Wanted" && disc.priority ? priorityLabels[disc.priority].toLowerCase() : null],
  ]

  return (
    <fieldset className="min-w-0 border border-foreground px-4 pt-1 pb-4 font-mono text-sm">
      <legend className="max-w-full truncate px-2">
        {disc.artist.toLowerCase()} · {disc.title.toLowerCase()}
      </legend>
      <dl className="space-y-1.5">
        {rows.map(
          ([label, value]) =>
            value != null &&
            value !== "" && (
              <div key={label} className="flex items-baseline gap-2">
                {/* Los puntos guía son un pseudo-elemento ::after que rellena el hueco. */}
                <dt className="flex flex-1 items-baseline gap-2 text-muted-foreground after:flex-1 after:border-b after:border-dotted after:border-border after:content-['']">
                  {label}
                </dt>
                <dd className="max-w-[65%] text-right break-words">{value}</dd>
              </div>
            ),
        )}
      </dl>
    </fieldset>
  )
}

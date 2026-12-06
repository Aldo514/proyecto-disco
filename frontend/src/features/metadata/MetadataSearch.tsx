import { Loader2, Search } from "lucide-react"
import { useState } from "react"
import type { MetadataResult } from "@/api/types"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DiscCover } from "@/features/discs/components/DiscCover"
import { useMetadataSearch } from "@/features/discs/api/queries"
import { formatLabels } from "@/features/discs/labels"
import { useDebouncedValue } from "@/lib/use-debounced-value"

// Buscador de Discogs para autocompletar el formulario. Debounce de 500 ms
// para respetar el límite de peticiones del servicio externo.
export function MetadataSearch({ onPick }: { onPick: (result: MetadataResult) => void }) {
  const [text, setText] = useState("")
  // Tras elegir un resultado se oculta la lista hasta que el usuario vuelva a escribir.
  const [collapsed, setCollapsed] = useState(false)
  const query = useDebouncedValue(text.trim(), 500)
  const { data, isFetching, isError, error } = useMetadataSearch(query)
  const active = !collapsed && query.length >= 2 && text.trim() === query

  return (
    <section className="rounded-xl border bg-card p-4" aria-label="Autocompletar desde Discogs">
      {/* Etiqueta solo para lectores de pantalla (sr-only): visualmente se quitó a petición del autor,
          pero el campo necesita un nombre accesible. */}
      <Label htmlFor="metadata-query" className="sr-only">Buscar en Discogs</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          id="metadata-query"
          type="search"
          autoComplete="off"
          placeholder="Artista y título, p. ej. Kind of Blue"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setCollapsed(false)
          }}
          className="pl-8"
        />
      </div>

      <div aria-live="polite" className="mt-3">
        {text.trim().length > 0 && text.trim().length < 2 && (
          <p className="text-sm text-muted-foreground">Escribe al menos 2 caracteres.</p>
        )}
        {active && isFetching && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Buscando…
          </p>
        )}
        {active && isError && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
        {active && !isFetching && data?.length === 0 && (
          <p className="text-sm text-muted-foreground">Sin resultados.</p>
        )}
      </div>

      {active && data && data.length > 0 && (
        <ul className="mt-2 max-h-96 divide-y overflow-y-auto rounded-lg border">
          {data.map((r) => (
            <li key={r.externalId}>
              <button
                type="button"
                onClick={() => {
                  setCollapsed(true)
                  onPick(r)
                }}
                className="flex w-full items-center gap-3 p-2 text-left outline-none hover:bg-accent focus-visible:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              >
                <DiscCover coverUrl={r.coverUrl} title={r.title} artist={r.artist} className="size-14 shrink-0 text-sm" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.title}</span>
                  <span className="block truncate text-sm text-muted-foreground">{r.artist}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[r.year, r.format && formatLabels[r.format], r.genre, r.country, r.label]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

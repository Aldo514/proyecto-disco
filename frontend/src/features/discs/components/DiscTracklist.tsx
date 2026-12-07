import { Play } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { useTracklist } from "../api/queries"

// Lista de canciones (de Discogs). Siempre discreta: si no hay datos o Discogs falla, una línea
// pequeña o nada, nunca un error que rompa la ficha.
export function DiscTracklist({ discId, artist, hasDiscogs }: { discId: number; artist: string; hasDiscogs: boolean }) {
  const { data, isPending, isError } = useTracklist(discId)

  if (isPending) {
    return (
      <section aria-busy="true" aria-label="Cargando canciones" className="space-y-2">
        <Heading />
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-4 w-full" />
        ))}
      </section>
    )
  }
  if (isError) return <Note>&gt; discogs no responde, prueba más tarde</Note>
  if (!data.available || data.tracks.length === 0) {
    return hasDiscogs ? <Note>&gt; sin datos de canciones en discogs</Note> : null
  }

  const total = data.tracks.length
  return (
    <section data-slot="tracklist" className="font-mono text-sm">
      <Heading />
      <ol className="mt-2">
        {data.tracks.map((t, i) => {
          // Vídeo exacto enlazado en Discogs o, si no hay, búsqueda en YouTube (artista del disco + canción).
          const exact = t.videoUrl != null
          const href = t.videoUrl ?? `https://www.youtube.com/results?search_query=${encodeURIComponent(`${artist} ${t.title}`)}`
          const label = `${exact ? "Ver" : "Buscar"} «${t.title}» en YouTube`
          return (
          <li
            key={i}
            data-slot="track-row"
            className="group flex items-baseline gap-2 px-1 py-0.5 hover:bg-foreground hover:text-background"
          >
            {/* Enlace a YouTube en pestaña nueva. Vídeo exacto: icono relleno y en color primario; búsqueda: contorno y apagado.
                En hover de la fila (fondo invertido) ambos pasan a color de fondo para seguir viéndose. */}
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              title={label}
              className={`shrink-0 self-center p-0.5 outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring group-hover:text-background ${exact ? "text-primary" : "text-muted-foreground"}`}
            >
              <Play aria-hidden className={`size-3 ${exact ? "fill-current" : ""}`} />
            </a>
            <span className="w-8 shrink-0 text-muted-foreground tabular-nums group-hover:text-background">
              {t.position ?? i + 1}
            </span>
            <span className="min-w-0 truncate">{t.title}</span>
            <span
              aria-hidden
              className="min-w-4 flex-1 translate-y-[-0.2em] border-b border-dotted border-border"
            />
            <span className="shrink-0 text-muted-foreground tabular-nums group-hover:text-background">
              {t.duration ?? ""}
            </span>
          </li>
          )
        })}
      </ol>
      <p className="mt-2 px-1 text-xs text-muted-foreground">
        {total} {total === 1 ? "canción" : "canciones"}
        {data.totalDuration ? ` · ${data.totalDuration}` : ""}
      </p>
    </section>
  )
}

function Heading() {
  return <h2 className="font-mono text-sm text-muted-foreground">canciones</h2>
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-xs text-muted-foreground">{children}</p>
}

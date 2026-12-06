import { useState } from "react"
import { cn } from "@/lib/utils"

// Hash sencillo (djb2) de un texto a un número: el mismo texto da siempre el mismo color.
function hashText(text: string) {
  let hash = 5381
  for (const char of text) hash = (hash * 33) ^ char.charCodeAt(0)
  return Math.abs(hash)
}

// Paleta de tokens del tema (--chart-1..5). Las clases se escriben completas (no se construyen
// con plantillas) para que Tailwind las detecte al compilar.
const PALETTE = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"] as const

function initialsFrom(text: string) {
  const words = text.split(/\s+/).filter(Boolean)
  return words
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("")
}

interface DiscCoverProps {
  coverUrl?: string | null
  title: string
  artist: string
  className?: string
  /** "sm" para miniaturas (p. ej. 32 px en la lista): iniciales pequeñas. */
  size?: "md" | "sm"
}

// Portada cuadrada. Si no hay URL o la imagen falla (p. ej. 404 de coverartarchive),
// muestra un color plano (elegido por hash del artista/título) con las iniciales en mono.
// Mientras la imagen remota carga, el fallback se ve debajo y la imagen aparece con un fundido.
export function DiscCover({ coverUrl, title, artist, className, size = "md" }: DiscCoverProps) {
  // Guardamos qué URL falló/cargó (y no un booleano): si cambia la URL, se vuelve a intentar.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const showImage = !!coverUrl && failedUrl !== coverUrl
  const loaded = showImage && loadedUrl === coverUrl

  const color = PALETTE[hashText(`${artist} ${title}`) % PALETTE.length]
  const fallback = (
    <div
      role={showImage ? undefined : "img"}
      aria-label={showImage ? undefined : `Sin portada: ${title} de ${artist}`}
      aria-hidden={showImage ? true : undefined}
      className={cn(
        "flex size-full items-center justify-center overflow-hidden font-mono font-medium text-background",
        size === "sm" ? "text-[10px]" : "text-2xl tracking-wider",
        color,
      )}
    >
      {initialsFrom(artist || title)}
    </div>
  )

  // El contenedor fija el tamaño (className); la imagen se superpone al fallback y pasa de
  // opacity-0 a opacity-100 cuando dispara onLoad.
  return (
    <div className={cn("relative aspect-square w-full", className)}>
      {fallback}
      {showImage && (
        <img
          src={coverUrl}
          alt={`Portada de ${title} de ${artist}`}
          loading="lazy"
          onLoad={() => setLoadedUrl(coverUrl)}
          onError={() => setFailedUrl(coverUrl)}
          className={cn(
            "absolute inset-0 size-full object-cover transition-opacity duration-300",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  )
}

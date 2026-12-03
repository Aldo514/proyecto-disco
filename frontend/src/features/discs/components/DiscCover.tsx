import { Disc3 } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"

// Hash sencillo (djb2) de un texto a un número: el mismo texto da siempre el mismo tono.
function hueFromText(text: string) {
  let hash = 5381
  for (const char of text) hash = (hash * 33) ^ char.charCodeAt(0)
  return Math.abs(hash) % 360
}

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
}

// Portada cuadrada. Si no hay URL o la imagen falla (p. ej. 404 de coverartarchive),
// muestra un degradado generado a partir del artista/título, un icono de disco e iniciales.
// Mientras la imagen remota carga, el fallback se ve debajo y la imagen aparece con un fundido.
export function DiscCover({ coverUrl, title, artist, className }: DiscCoverProps) {
  // Guardamos qué URL falló/cargó (y no un booleano): si cambia la URL, se vuelve a intentar.
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const showImage = !!coverUrl && failedUrl !== coverUrl
  const loaded = showImage && loadedUrl === coverUrl

  const seed = `${artist} ${title}`
  const hue = hueFromText(seed)
  const fallback = (
    <div
      role={showImage ? undefined : "img"}
      aria-label={showImage ? undefined : `Sin portada: ${title} de ${artist}`}
      aria-hidden={showImage ? true : undefined}
      style={{
        backgroundImage: `linear-gradient(135deg, oklch(0.72 0.07 ${hue}), oklch(0.5 0.09 ${(hue + 40) % 360}))`,
      }}
      className={cn(
        "relative flex size-full items-center justify-center overflow-hidden rounded-lg text-white/90",
      )}
    >
      <Disc3 className="absolute size-3/4 text-white/15" aria-hidden />
      <span className="relative text-2xl font-semibold tracking-wide drop-shadow-sm">
        {initialsFrom(artist || title)}
      </span>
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
            "absolute inset-0 size-full rounded-lg object-cover transition-opacity duration-300",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  )
}

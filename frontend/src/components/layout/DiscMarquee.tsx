import { useQuery } from "@tanstack/react-query"
import { api } from "@/api/client"
import { toApiError } from "@/api/errors"

// Clave bajo el prefijo ["discs"]: las mutaciones de discos invalidan `discKeys.all` (["discs"]),
// así que al crear o borrar un disco esta lista se refresca sola. (Al cerrar sesión se vacía toda la
// caché de consultas, por eso no hace falta incluir al usuario en la clave.)
const marqueeKey = ["discs", "marquee"] as const

// Discos aleatorios de la colección para la banda decorativa. Es poco importante: caché larga (10 min).
function useDiscMarquee() {
  return useQuery({
    queryKey: marqueeKey,
    staleTime: 10 * 60 * 1000,
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/discs/marquee", {
        params: { query: { count: 20 } },
        signal,
      })
      if (!data) throw toApiError(error, response, "No se pudo cargar la banda de discos")
      return data
    },
  })
}

// Banda inferior que desplaza "artista — título" de discos al azar en bucle (solo desde `md`).
// Truco del bucle infinito: el texto se repite dos veces y la pista se mueve -50% (una copia
// entera), con lo que al reiniciar la animación no se nota el salto. Las clases `marquee`
// y `marquee-track` (index.css) llevan el @keyframes, la pausa al pasar el ratón y el
// estado estático con prefers-reduced-motion.
// Si no hay discos (vacío, cargando o error) no se pinta nada: ni borde ni hueco.
export function DiscMarquee() {
  const { data } = useDiscMarquee()
  if (!data || data.length === 0) return null

  const text = `${data.map((d) => `${d.artist} — ${d.title}`).join(" · ")} · `
  // Velocidad constante: más discos = más texto = más segundos para recorrerlo.
  const seconds = Math.max(30, Math.round(text.length * 0.25))

  return (
    <div className="marquee hidden overflow-hidden border-t border-dashed bg-background py-1.5 text-xs text-muted-foreground md:block">
      <div className="marquee-track flex w-max whitespace-pre" style={{ animationDuration: `${seconds}s` }}>
        <span className="pr-4">{text}</span>
        {/* La copia es solo para el bucle visual: los lectores de pantalla no la leen. */}
        <span aria-hidden className="pr-4">
          {text}
        </span>
      </div>
    </div>
  )
}
import { useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import { Link, useNavigate } from "react-router"
import { useHotkey } from "@/lib/use-hotkey"
import { neighborsQueryOptions, useNeighbors } from "../api/queries"
import { navStateFor, neighborParamsFrom } from "../navigation"

// Barra superior de la ficha: `‹ colección` a la izquierda y `← anterior · 37 / 412 · siguiente →`
// a la derecha, calculado con los filtros de la lista de origen (listSearch).
export function DiscNavBar({
  discId,
  wanted,
  listSearch,
}: {
  discId: number
  wanted: boolean
  listSearch: string
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const params = neighborParamsFrom(listSearch)
  const { data } = useNeighbors(discId, params)

  const backTo = `${wanted ? "/wishlist" : "/"}${listSearch}`
  const prevId = data?.previousId ?? null
  const nextId = data?.nextId ?? null
  const showCounter = !!data && data.position > 0

  // Al saltar de ficha se conserva el contexto de la lista (state) y se vuelve arriba.
  function goTo(id: number) {
    navigate(`/discs/${id}`, { state: navStateFor(listSearch) })
    window.scrollTo({ top: 0 })
  }

  useHotkey("ArrowLeft", () => prevId != null && goTo(prevId), { enabled: prevId != null })
  useHotkey("ArrowRight", () => nextId != null && goTo(nextId), { enabled: nextId != null })
  useHotkey("Escape", () => navigate(backTo))

  // Precarga de los vecinos: al llegar a ellos, su barra ya tiene los datos en caché.
  useEffect(() => {
    for (const id of [prevId, nextId]) {
      if (id != null) void queryClient.prefetchQuery(neighborsQueryOptions(id, params))
    }
    // `params` se recalcula en cada render; basta con reaccionar a los ids y a la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prevId, nextId, listSearch, queryClient])

  const linkClass = "hover:text-foreground hover:underline underline-offset-4"
  return (
    <nav
      aria-label="Navegación entre discos"
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 font-mono text-sm text-muted-foreground"
    >
      <Link to={backTo} className={linkClass}>
        ‹ {wanted ? "deseos" : "colección"}
      </Link>
      {showCounter && (
        <div className="flex items-center gap-2">
          {prevId != null ? (
            <Link to={`/discs/${prevId}`} state={navStateFor(listSearch)} onClick={() => window.scrollTo({ top: 0 })} className={linkClass}>
              ← anterior
            </Link>
          ) : (
            <span aria-hidden className="opacity-40">← anterior</span>
          )}
          <span className="tabular-nums" aria-live="polite">
            · {data.position} / {data.total} ·
          </span>
          {nextId != null ? (
            <Link to={`/discs/${nextId}`} state={navStateFor(listSearch)} onClick={() => window.scrollTo({ top: 0 })} className={linkClass}>
              siguiente →
            </Link>
          ) : (
            <span aria-hidden className="opacity-40">siguiente →</span>
          )}
        </div>
      )}
    </nav>
  )
}

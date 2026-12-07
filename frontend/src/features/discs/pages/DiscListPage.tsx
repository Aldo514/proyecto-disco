import { LayoutGrid, List, Plus, SlidersHorizontal, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useLocation, useSearchParams } from "react-router"
import { DISC_CONDITIONS, DISC_FORMATS, type DiscStatus } from "@/api/types"
import { Button } from "@/components/ui/button"
import { Pagination } from "@/components/ui/pagination"
import { Skeleton } from "@/components/ui/skeleton"
import { useDebouncedValue } from "@/lib/use-debounced-value"
import { useHotkey } from "@/lib/use-hotkey"
import { cn } from "@/lib/utils"
import {
  DEFAULT_FILTERS,
  defaultSortFor,
  sortOptionsFor,
  type DiscFilters,
  type DiscSort,
} from "../api/filters"
import { useDiscs, useGenres } from "../api/queries"
import { DiscCreateDialog } from "../components/DiscCreateDialog"
import { DiscCard } from "../components/DiscCard"
import { DiscListHeader, DiscListRow, DiscListSkeleton } from "../components/DiscListRow"
import { FilterSelect } from "../components/FilterSelect"
import { SearchPrompt } from "../components/SearchPrompt"
import "../components/effects.css" // keyframes del cursor parpadeante (estado vacío)
import { conditionLabels, formatLabels } from "../labels"
import { COVER_GRID_CLASSES } from "../layout"

const ALL = "all" // valor centinela: los Select no admiten "" como opción
const LABEL_CLASS = "font-mono lowercase"

// --- Vista (portadas / lista) --------------------------------------------------------------
// Es una preferencia de presentación: va en la URL (?view=list) y se recuerda en localStorage,
// pero NO forma parte de DiscFilters, así que no cambia la query a la API ni la paginación.
type DiscView = "grid" | "list"
const VIEW_STORAGE_KEY = "proyecto-disco.view"

function readStoredView(): DiscView {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid"
  } catch {
    return "grid" // localStorage puede no estar disponible (modo privado, etc.)
  }
}

function parseView(params: URLSearchParams): DiscView {
  const v = params.get("view")
  if (v === "list") return "list"
  if (v === "grid") return "grid"
  return readStoredView() // sin parámetro: la última elegida
}

// --- URL <-> filtros -------------------------------------------------------------------
// Los filtros viven en la URL (?search=..&format=..): se pueden compartir y Atrás funciona.
function parseFilters(params: URLSearchParams, status: DiscStatus): DiscFilters {
  const format = params.get("format")
  const condition = params.get("condition")
  const sort = params.get("sort")
  const page = Number(params.get("page"))
  return {
    ...DEFAULT_FILTERS,
    status,
    search: params.get("search") ?? "",
    format: DISC_FORMATS.find((f) => f === format) ?? "",
    condition: DISC_CONDITIONS.find((c) => c === condition) ?? "",
    genre: params.get("genre") ?? "",
    // "priority" solo es válido en deseos: en la colección se ignora y se usa el orden por defecto.
    sort: sortOptionsFor(status).find((o) => o.value === sort)?.value ?? defaultSortFor(status),
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}

// Solo se escriben en la URL los valores distintos del defecto, para mantenerla limpia.
// `view` se conserva tal cual estaba en la URL para que cambiar filtros no lo pierda.
function toSearchParams(f: DiscFilters, view: string | null = null) {
  const p = new URLSearchParams()
  if (view) p.set("view", view)
  if (f.search) p.set("search", f.search)
  if (f.format) p.set("format", f.format)
  if (f.condition) p.set("condition", f.condition)
  if (f.genre) p.set("genre", f.genre)
  if (f.sort !== defaultSortFor(f.status)) p.set("sort", f.sort)
  if (f.page > 1) p.set("page", String(f.page))
  return p
}

// Textos propios de cada lista (colección / deseos).
const COPY = {
  Owned: {
    title: "colección",
    unit: ["disco", "discos"],
    loadError: "No se pudo cargar la colección",
    emptyTitle: "Tu colección está vacía",
    emptyText: "Empieza guardando el primer disco.",
    emptyAction: "Añadir tu primer disco",
  },
  Wanted: {
    title: "deseos",
    unit: ["deseo", "deseos"],
    loadError: "No se pudo cargar la lista de deseos",
    emptyTitle: "Aún no tienes deseos",
    emptyText: "Apunta los discos que quieres conseguir.",
    emptyAction: "Añadir deseo",
  },
} as const satisfies Record<DiscStatus, object>

// Una sola página de lista para las dos rutas: "/" (status=Owned) y "/wishlist" (status=Wanted).
// El estado lo decide la ruta, no la URL de filtros; todo lo demás (filtros, paginación, modal
// de alta) funciona igual.
export function DiscListPage({ status = "Owned" }: { status?: DiscStatus }) {
  const copy = COPY[status]
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = parseFilters(searchParams, status)
  const view = parseView(searchParams)
  const urlView = searchParams.get("view") // se reenvía tal cual al reescribir la URL
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [showFilters, setShowFilters] = useState(false)

  function changeView(next: DiscView) {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, next)
    } catch {
      // sin localStorage la vista simplemente no se recuerda
    }
    // Se parte de los parámetros actuales: filtros y página se mantienen intactos.
    const params = new URLSearchParams(searchParams)
    if (next === "list") params.set("view", "list")
    else params.delete("view") // portadas es el valor por defecto: no aparece en la URL
    setSearchParams(params, { replace: true })
  }
  // El modal de alta vive en la URL (?new=1): Atrás lo cierra y el botón global de la cabecera
  // puede abrirlo desde cualquier página.
  const createOpen = searchParams.get("new") === "1"
  function setCreateOpen(open: boolean) {
    const next = new URLSearchParams(searchParams)
    if (open) next.set("new", "1")
    else next.delete("new")
    // Al cerrar se reemplaza la entrada del historial en vez de apilar otra.
    setSearchParams(next, { replace: !open })
  }

  // Texto del buscador: estado local (para escribir sin lag) que se vuelca a la URL con debounce.
  const [searchText, setSearchText] = useState(filters.search)
  const debouncedSearch = useDebouncedValue(searchText, 300)

  // Si la URL cambia desde fuera (Atrás, limpiar filtros), sincronizamos el cuadro de texto.
  // Patrón "ajustar estado durante el render" recomendado por React en lugar de un efecto.
  const [lastUrlSearch, setLastUrlSearch] = useState(filters.search)
  if (filters.search !== lastUrlSearch) {
    setLastUrlSearch(filters.search)
    setSearchText(filters.search)
  }

  function update(changes: Partial<DiscFilters>) {
    // Cambiar un filtro vuelve a la página 1, salvo que el cambio sea la propia página.
    const next = { ...filters, page: 1, ...changes }
    setSearchParams(toSearchParams(next, urlView))
  }

  useEffect(() => {
    if (debouncedSearch.trim() !== filters.search) {
      setSearchParams(
        toSearchParams({ ...filters, search: debouncedSearch.trim(), page: 1 }, urlView),
      )
    }
    // Solo reaccionamos al valor con debounce; el resto se lee en el momento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  // Query de la lista (sin ?new=1) que se pasa al detalle para volver y navegar entre vecinos.
  const { search: locationSearch } = useLocation()
  const listSearch = (() => {
    const p = new URLSearchParams(locationSearch)
    p.delete("new")
    const s = p.toString()
    return s ? `?${s}` : ""
  })()

  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData } =
    useDiscs(filters)
  const { data: genres = [] } = useGenres(status)

  // Al cambiar de página volvemos al inicio.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [filters.page])

  const hasActiveFilters =
    !!(filters.search || filters.format || filters.condition || filters.genre) || searchText !== ""

  // Orden distinto del predeterminado: también cuenta como filtro activo.
  const sortChanged = filters.sort !== defaultSortFor(status)
  // Número de filtros activos (para el indicador del botón "Filtros" en móvil).
  const activeFilterCount =
    [filters.search || searchText, filters.format, filters.condition, filters.genre].filter(Boolean)
      .length + (sortChanged ? 1 : 0)

  function clearFilters() {
    setSearchText("")
    setSearchParams(
      toSearchParams({ ...DEFAULT_FILTERS, status, sort: defaultSortFor(status) }, urlView),
    )
  }

  const totalCount = data?.totalCount ?? 0
  const totalPages = data?.totalPages ?? 1

  // Atajos de teclado (useHotkey ya ignora campos de texto y diálogos abiertos).
  useHotkey("/", () => searchInputRef.current?.focus())
  useHotkey("n", () => setCreateOpen(true))
  useHotkey("v", () => changeView(view === "grid" ? "list" : "grid"))
  useHotkey("ArrowLeft", () => update({ page: filters.page - 1 }), {
    enabled: !!data && filters.page > 1,
  })
  useHotkey("ArrowRight", () => update({ page: filters.page + 1 }), {
    enabled: !!data && filters.page < totalPages,
  })


  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl font-semibold tracking-tight lowercase">{copy.title}</h1>
          <p className="font-mono text-sm text-muted-foreground" aria-live="polite">
            {data ? `${totalCount} ${totalCount === 1 ? copy.unit[0] : copy.unit[1]}` : " "}
          </p>
        </div>
        {/* Selector de vista: dos botones con aria-pressed; el activo va con borde y entre corchetes. */}
        <div className="flex items-center gap-1" role="group" aria-label="Vista">
          <ViewButton
            active={view === "grid"}
            label="Vista de portadas"
            onClick={() => changeView("grid")}
          >
            <LayoutGrid className="size-4" />
          </ViewButton>
          <ViewButton
            active={view === "list"}
            label="Vista de lista"
            onClick={() => changeView("list")}
          >
            <List className="size-4" />
          </ViewButton>
        </div>
      </div>
      <DiscCreateDialog defaultStatus={status} open={createOpen} onOpenChange={setCreateOpen} />

      {/* Barra de herramientas */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <SearchPrompt
            className="flex-1"
            label={`Buscar ${copy.unit[1]}`}
            value={searchText}
            onChange={setSearchText}
            inputRef={searchInputRef}
          />
          <Button
            variant="outline"
            className="font-mono md:hidden"
            aria-expanded={showFilters}
            aria-controls="disc-filters"
            onClick={() => setShowFilters((v) => !v)}
          >
            <SlidersHorizontal />
            filtros
            {activeFilterCount > 0 && (
              <span
                className="flex size-5 items-center justify-center bg-primary text-xs text-primary-foreground"
                aria-label={`${activeFilterCount} filtros activos`}
              >
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        {/* En móvil se pliegan; desde md siempre visibles. */}
        <div
          id="disc-filters"
          className={cn(
            "grid-cols-2 items-end gap-3 md:grid md:grid-cols-5",
            showFilters ? "grid" : "hidden",
          )}
        >
          <FilterSelect
            id="filter-format"
            label="formato"
            labelClassName={LABEL_CLASS}
            value={filters.format || ALL}
            onChange={(v) => update({ format: v === ALL ? "" : (v as DiscFilters["format"]) })}
            options={[
              { value: ALL, label: "Todos" },
              ...DISC_FORMATS.map((f) => ({ value: f, label: formatLabels[f] })),
            ]}
          />
          <FilterSelect
            id="filter-condition"
            label="estado"
            labelClassName={LABEL_CLASS}
            value={filters.condition || ALL}
            onChange={(v) => update({ condition: v === ALL ? "" : (v as DiscFilters["condition"]) })}
            options={[
              { value: ALL, label: "Todos" },
              ...DISC_CONDITIONS.map((c) => ({ value: c, label: conditionLabels[c] })),
            ]}
          />
          <FilterSelect
            id="filter-genre"
            label="género"
            labelClassName={LABEL_CLASS}
            value={filters.genre || ALL}
            onChange={(v) => update({ genre: v === ALL ? "" : v })}
            options={[{ value: ALL, label: "Todos" }, ...genres.map((g) => ({ value: g, label: g }))]}
          />
          <FilterSelect
            id="filter-sort"
            label="ordenar por"
            labelClassName={LABEL_CLASS}
            value={filters.sort}
            onChange={(v) => update({ sort: v as DiscSort })}
            options={sortOptionsFor(status)}
          />
          {/* Solo se muestra si hay algo que limpiar. */}
          {(hasActiveFilters || sortChanged) && (
            <Button
              variant="ghost"
              onClick={clearFilters}
              className="col-span-2 font-mono md:col-span-1"
            >
              <X />
              limpiar filtros
            </Button>
          )}
        </div>
      </div>

      {/* Contenido según estado */}
      {isPending ? (
        view === "list" ? (
          <DiscListSkeleton status={status} label={`Cargando ${copy.unit[1]}`} />
        ) : (
          <GridSkeleton label={`Cargando ${copy.unit[1]}`} />
        )
      ) : isError ? (
        <div role="alert" className="border border-dashed border-border py-14 text-center font-mono">
          <p className="font-medium">
            &gt; {copy.loadError.toLowerCase()}
            <Cursor />
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{error.message}</p>
          <Button className="mt-4 font-mono" variant="outline" onClick={() => refetch()}>
            reintentar
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState title="sin resultados" text="Prueba con otra búsqueda o quita algún filtro.">
            <Button variant="outline" className="font-mono" onClick={clearFilters}>
              limpiar filtros
            </Button>
          </EmptyState>
        ) : (
          <EmptyState title={copy.emptyTitle} text={copy.emptyText}>
            <Button className="font-mono" onClick={() => setCreateOpen(true)}>
              <Plus />
              {copy.emptyAction.toLowerCase()}
            </Button>
          </EmptyState>
        )
      ) : (
        <>
          {/* Mientras llega la página nueva, la antigua se atenúa en vez de parpadear. */}
          {view === "list" ? (
            <div
              data-slot="disc-list"
              className={cn(
                "space-y-1",
                isFetching && isPlaceholderData && "opacity-60 transition-opacity",
              )}
            >
              <DiscListHeader status={status} />
              <ul>
                {data.items.map((disc, i) => (
                  <li key={disc.id}>
                    {/* Numeración continua entre páginas: (página - 1) * tamaño + posición. */}
                    <DiscListRow disc={disc} listSearch={listSearch} index={(filters.page - 1) * filters.pageSize + i + 1} />
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ul
              className={cn(
                COVER_GRID_CLASSES,
                isFetching && isPlaceholderData && "opacity-60 transition-opacity",
              )}
            >
              {data.items.map((disc) => (
                <li key={disc.id}>
                  <DiscCard disc={disc} listSearch={listSearch} />
                </li>
              ))}
            </ul>
          )}

          <Pagination
            page={filters.page}
            totalPages={totalPages}
            onPageChange={(page) => update({ page })}
          />
        </>
      )}
    </section>
  )
}

function ViewButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center border outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        active
          ? "border-foreground text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  )
}

function GridSkeleton({ label }: { label: string }) {
  return (
    <div className={COVER_GRID_CLASSES} aria-busy="true" aria-label={label}>
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  )
}

// Guion bajo parpadeante tipo cursor de terminal; con motion-reduce no parpadea.
function Cursor() {
  return (
    <span
      aria-hidden
      className="animate-[disc-cursor-blink_1.1s_steps(1,end)_infinite] motion-reduce:animate-none"
    >
      _
    </span>
  )
}

function EmptyState({
  title,
  text,
  children,
}: {
  title: string
  text: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center border border-dashed border-border py-14 text-center font-mono">
      <p className="font-medium lowercase">
        &gt; {title}
        <Cursor />
      </p>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">{text}</p>
      {children}
    </div>
  )
}

// Página de la ruta /wishlist. Vive aquí (y no en su propio archivo) para compartir el chunk con la lista.
export function WishlistPage() {
  return <DiscListPage status="Wanted" />
}

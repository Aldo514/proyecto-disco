import { Disc3, Plus, Search, SlidersHorizontal, X } from "lucide-react"
import { useEffect, useState } from "react"
import { useSearchParams } from "react-router"
import { DISC_CONDITIONS, DISC_FORMATS, type DiscStatus } from "@/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Pagination } from "@/components/ui/pagination"
import { Skeleton } from "@/components/ui/skeleton"
import { useDebouncedValue } from "@/lib/use-debounced-value"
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
import { FilterSelect } from "../components/FilterSelect"
import { conditionLabels, formatLabels } from "../labels"

const ALL = "all" // valor centinela: los Select no admiten "" como opción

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
function toSearchParams(f: DiscFilters) {
  const p = new URLSearchParams()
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
    title: "Tu colección",
    unit: ["disco", "discos"],
    loadError: "No se pudo cargar la colección",
    emptyTitle: "Tu colección está vacía",
    emptyText: "Empieza guardando el primer disco.",
    emptyAction: "Añadir tu primer disco",
  },
  Wanted: {
    title: "Lista de deseos",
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
  const [showFilters, setShowFilters] = useState(false)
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
    setSearchParams(toSearchParams(next))
  }

  useEffect(() => {
    if (debouncedSearch.trim() !== filters.search) {
      setSearchParams(toSearchParams({ ...filters, search: debouncedSearch.trim(), page: 1 }))
    }
    // Solo reaccionamos al valor con debounce; el resto se lee en el momento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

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
    setSearchParams(toSearchParams({ ...DEFAULT_FILTERS, status, sort: defaultSortFor(status) }))
  }

  const totalCount = data?.totalCount ?? 0
  const totalPages = data?.totalPages ?? 1

  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{copy.title}</h1>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {data ? `${totalCount} ${totalCount === 1 ? copy.unit[0] : copy.unit[1]}` : "\u00A0"}
          </p>
        </div>
      </div>
      <DiscCreateDialog defaultStatus={status} open={createOpen} onOpenChange={setCreateOpen} />

      {/* Barra de herramientas */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              aria-label={`Buscar ${copy.unit[1]}`}
              placeholder="Buscar por título o artista"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="pl-8"
            />
          </div>
          <Button
            variant="outline"
            className="md:hidden"
            aria-expanded={showFilters}
            aria-controls="disc-filters"
            onClick={() => setShowFilters((v) => !v)}
          >
            <SlidersHorizontal />
            Filtros
            {activeFilterCount > 0 && (
              <span
                className="flex size-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground"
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
            label="Formato"
            value={filters.format || ALL}
            onChange={(v) => update({ format: v === ALL ? "" : (v as DiscFilters["format"]) })}
            options={[
              { value: ALL, label: "Todos" },
              ...DISC_FORMATS.map((f) => ({ value: f, label: formatLabels[f] })),
            ]}
          />
          <FilterSelect
            id="filter-condition"
            label="Estado"
            value={filters.condition || ALL}
            onChange={(v) => update({ condition: v === ALL ? "" : (v as DiscFilters["condition"]) })}
            options={[
              { value: ALL, label: "Todos" },
              ...DISC_CONDITIONS.map((c) => ({ value: c, label: conditionLabels[c] })),
            ]}
          />
          <FilterSelect
            id="filter-genre"
            label="Género"
            value={filters.genre || ALL}
            onChange={(v) => update({ genre: v === ALL ? "" : v })}
            options={[{ value: ALL, label: "Todos" }, ...genres.map((g) => ({ value: g, label: g }))]}
          />
          <FilterSelect
            id="filter-sort"
            label="Ordenar por"
            value={filters.sort}
            onChange={(v) => update({ sort: v as DiscSort })}
            options={sortOptionsFor(status)}
          />
          {/* Solo se muestra si hay algo que limpiar. */}
          {(hasActiveFilters || sortChanged) && (
            <Button variant="ghost" onClick={clearFilters} className="col-span-2 md:col-span-1">
              <X />
              Limpiar filtros
            </Button>
          )}
        </div>
      </div>

      {/* Contenido según estado */}
      {isPending ? (
        <GridSkeleton label={`Cargando ${copy.unit[1]}`} />
      ) : isError ? (
        <div role="alert" className="rounded-xl border border-dashed py-14 text-center">
          <p className="font-medium">{copy.loadError}</p>
          <p className="mt-1 text-sm text-muted-foreground">{error.message}</p>
          <Button className="mt-4" variant="outline" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            title="Ningún disco coincide"
            text="Prueba con otra búsqueda o quita algún filtro."
          >
            <Button variant="outline" onClick={clearFilters}>
              Limpiar filtros
            </Button>
          </EmptyState>
        ) : (
          <EmptyState title={copy.emptyTitle} text={copy.emptyText}>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus />
              {copy.emptyAction}
            </Button>
          </EmptyState>
        )
      ) : (
        <>
          <ul
            className={cn(
              "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6",
              // Mientras llega la página nueva, la antigua se atenúa en vez de parpadear.
              isFetching && isPlaceholderData && "opacity-60 transition-opacity",
            )}
          >
            {data.items.map((disc) => (
              <li key={disc.id}>
                <DiscCard disc={disc} />
              </li>
            ))}
          </ul>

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

function GridSkeleton({ label }: { label: string }) {
  return (
    <div
      className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
      aria-busy="true"
      aria-label={label}
    >
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="aspect-square w-full rounded-lg" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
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
    <div className="flex flex-col items-center rounded-xl border border-dashed py-14 text-center">
      <Disc3 className="size-10 text-muted-foreground" aria-hidden />
      <p className="mt-3 font-medium">{title}</p>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">{text}</p>
      {children}
    </div>
  )
}

// Página de la ruta /wishlist. Vive aquí (y no en su propio archivo) para compartir el chunk con la lista.
export function WishlistPage() {
  return <DiscListPage status="Wanted" />
}

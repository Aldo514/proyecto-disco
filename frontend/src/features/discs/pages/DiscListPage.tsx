import { Disc3, Download, Plus, Search, SlidersHorizontal, X } from "lucide-react"
import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router"
import { DISC_CONDITIONS, DISC_FORMATS } from "@/api/types"
import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useDebouncedValue } from "@/lib/use-debounced-value"
import { cn } from "@/lib/utils"
import { DEFAULT_FILTERS, SORT_OPTIONS, type DiscFilters, type DiscSort } from "../api/filters"
import { useDiscs, useGenres } from "../api/queries"
import { DiscogsImportDialog } from "../components/DiscogsImportDialog"
import { DiscCard } from "../components/DiscCard"
import { FilterSelect } from "../components/FilterSelect"
import { conditionLabels, formatLabels } from "../labels"

const ALL = "all" // valor centinela: los Select no admiten "" como opción

// --- URL <-> filtros -------------------------------------------------------------------
// Los filtros viven en la URL (?search=..&format=..): se pueden compartir y Atrás funciona.
function parseFilters(params: URLSearchParams): DiscFilters {
  const format = params.get("format")
  const condition = params.get("condition")
  const sort = params.get("sort")
  const page = Number(params.get("page"))
  return {
    ...DEFAULT_FILTERS,
    search: params.get("search") ?? "",
    format: DISC_FORMATS.find((f) => f === format) ?? "",
    condition: DISC_CONDITIONS.find((c) => c === condition) ?? "",
    genre: params.get("genre") ?? "",
    sort: SORT_OPTIONS.find((o) => o.value === sort)?.value ?? DEFAULT_FILTERS.sort,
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
  if (f.sort !== DEFAULT_FILTERS.sort) p.set("sort", f.sort)
  if (f.page > 1) p.set("page", String(f.page))
  return p
}

export function DiscListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = parseFilters(searchParams)
  const [showFilters, setShowFilters] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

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
  const { data: genres = [] } = useGenres()

  // Al cambiar de página volvemos al inicio.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [filters.page])

  const hasActiveFilters =
    !!(filters.search || filters.format || filters.condition || filters.genre) || searchText !== ""

  // Orden distinto del predeterminado: también cuenta como filtro activo.
  const sortChanged = filters.sort !== DEFAULT_FILTERS.sort
  // Número de filtros activos (para el indicador del botón "Filtros" en móvil).
  const activeFilterCount =
    [filters.search || searchText, filters.format, filters.condition, filters.genre].filter(Boolean)
      .length + (sortChanged ? 1 : 0)

  function clearFilters() {
    setSearchText("")
    setSearchParams(toSearchParams(DEFAULT_FILTERS))
  }

  const totalCount = data?.totalCount ?? 0
  const totalPages = data?.totalPages ?? 1

  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tu colección</h1>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {data ? `${totalCount} ${totalCount === 1 ? "disco" : "discos"}` : "\u00A0"}
          </p>
        </div>
        {/* En móvil solo icono (con aria-label); desde sm, icono y texto. */}
        <Button variant="outline" aria-label="Importar desde Discogs" onClick={() => setImportOpen(true)}>
          <Download />
          <span className="hidden sm:inline">Importar desde Discogs</span>
        </Button>
      </div>
      <DiscogsImportDialog open={importOpen} onOpenChange={setImportOpen} />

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
              aria-label="Buscar discos"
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
            options={SORT_OPTIONS}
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
        <GridSkeleton />
      ) : isError ? (
        <div role="alert" className="rounded-xl border border-dashed py-14 text-center">
          <p className="font-medium">No se pudo cargar la colección</p>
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
          <EmptyState title="Tu colección está vacía" text="Empieza guardando el primer disco.">
            <Link to="/discs/new" className={buttonVariants()}>
              <Plus />
              Añadir tu primer disco
            </Link>
            <Button variant="outline" className="mt-2" onClick={() => setImportOpen(true)}>
              <Download />
              Importar desde Discogs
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

          {totalPages > 1 && (
            <nav aria-label="Paginación" className="flex items-center justify-center gap-4 pt-2">
              <Button
                variant="outline"
                disabled={filters.page <= 1}
                onClick={() => update({ page: filters.page - 1 })}
              >
                Anterior
              </Button>
              <span className="text-sm text-muted-foreground">
                Página {filters.page} de {totalPages}
              </span>
              <Button
                variant="outline"
                disabled={filters.page >= totalPages}
                onClick={() => update({ page: filters.page + 1 })}
              >
                Siguiente
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}

function GridSkeleton() {
  return (
    <div
      className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
      aria-busy="true"
      aria-label="Cargando discos"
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

import { BarChart3 } from "lucide-react"
import type { ReactNode } from "react"
import { Link } from "react-router"
import type { DiscFormat } from "@/api/types"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { formatLabels, formatPrice } from "@/features/discs/labels"
import { useStats } from "../api/queries"
import { CountBarChart } from "../components/CountBarChart"
import { PurchasesSection } from "../components/PurchasesSection"

function SummaryCard({ title, value, hint }: { title: string; value: ReactNode; hint?: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <p className="text-xs text-muted-foreground">{title}</p>
        <CardTitle className="text-2xl font-semibold tabular-nums">{value}</CardTitle>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardHeader>
    </Card>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function StatsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando estadísticas">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-64 rounded-xl" />
        ))}
      </div>
    </div>
  )
}

export function StatsPage() {
  const { data: stats, isPending, isError, error, refetch } = useStats()

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Estadísticas</h1>

      {isPending ? (
        <StatsSkeleton />
      ) : isError ? (
        <div role="alert" className="rounded-xl border border-dashed py-14 text-center">
          <p className="font-medium">No se pudieron cargar las estadísticas</p>
          <p className="mt-1 text-sm text-muted-foreground">{error.message}</p>
          <Button className="mt-4" variant="outline" onClick={() => refetch()}>
            Reintentar
          </Button>
        </div>
      ) : stats.summary.ownedCount === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed py-14 text-center">
          <BarChart3 className="size-10 text-muted-foreground" aria-hidden />
          <p className="mt-3 font-medium">Añade discos para ver estadísticas</p>
          <p className="mt-1 mb-4 text-sm text-muted-foreground">
            Aquí verás tu colección por género, formato, década y compras.
          </p>
          <Link to="/?new=1" className={buttonVariants()}>
            Añadir disco
          </Link>
        </div>
      ) : (
        <Stats stats={stats} />
      )}
    </section>
  )
}

function Stats({ stats }: { stats: NonNullable<ReturnType<typeof useStats>["data"]> }) {
  const { summary } = stats
  // La API ya manda el top 10 de géneros (+ "Otros"). Los formatos llegan como el enum de la API
  // ("Vinyl"…): se traducen con las mismas etiquetas que el resto de la app.
  const genres = stats.byGenre.map((g) => ({ label: g.name, value: g.count }))
  const formats = stats.byFormat.map((f) => ({
    label: formatLabels[f.name as DiscFormat] ?? f.name,
    value: f.count,
  }))
  const decades = stats.byDecade.map((d) => ({ label: `${d.decade}s`, value: d.count }))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard title="Discos en la colección" value={summary.ownedCount} />
        <SummaryCard title="Gasto total" value={formatPrice(summary.totalSpent)} />
        <SummaryCard
          title="Precio medio"
          value={summary.pricedCount > 0 ? formatPrice(summary.averagePrice) : "—"}
          hint={`de ${summary.pricedCount} ${summary.pricedCount === 1 ? "disco" : "discos"} con precio`}
        />
        <SummaryCard title="Deseos" value={summary.wantedCount} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Por género">
          <CountBarChart data={genres} layout="horizontal" valueLabel="Discos" />
        </Section>
        <Section title="Por formato">
          <CountBarChart data={formats} layout="horizontal" valueLabel="Discos" />
        </Section>
        <Section
          title="Por década"
          note={stats.unknownYearCount > 0 ? `${stats.unknownYearCount} sin año` : undefined}
        >
          {decades.length > 0 ? (
            <CountBarChart data={decades} layout="vertical" valueLabel="Discos" />
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Ningún disco tiene año.</p>
          )}
        </Section>
        <Section title="Artistas más frecuentes">
          <ol className="space-y-1.5 text-sm">
            {stats.topArtists.map((a, i) => (
              <li key={a.name} className="flex items-center gap-3">
                <span className="w-5 text-right text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{a.name}</span>
                <span className="font-medium tabular-nums">{a.count}</span>
              </li>
            ))}
          </ol>
        </Section>
      </div>

      <Section title="Compras por año">
        <PurchasesSection stats={stats} />
      </Section>
    </div>
  )
}

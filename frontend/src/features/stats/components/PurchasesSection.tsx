import type { Stats } from "@/api/types"
import { formatPrice } from "@/features/discs/labels"

// Compras por año: tabla sencilla (año más reciente primero) con número de discos y gasto.
export function PurchasesSection({ stats }: { stats: Stats }) {
  const years = [...stats.purchasesByYear].sort((a, b) => b.year - a.year)

  if (years.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay compras con fecha.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Compras por año</caption>
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th scope="col" className="py-1.5 font-medium">Año</th>
            <th scope="col" className="py-1.5 text-right font-medium">Discos</th>
            <th scope="col" className="py-1.5 text-right font-medium">Gasto</th>
          </tr>
        </thead>
        <tbody>
          {years.map((y) => (
            <tr key={y.year} className="border-b last:border-0">
              <th scope="row" className="py-1.5 text-left font-medium">{y.year}</th>
              <td className="py-1.5 text-right tabular-nums">{y.count}</td>
              <td className="py-1.5 text-right tabular-nums">{formatPrice(y.spent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

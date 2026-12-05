import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"

export interface BarDatum {
  label: string
  value: number
}

interface Props {
  data: BarDatum[]
  /** Nombre de lo que se cuenta (sale en el tooltip), p. ej. "Discos". */
  valueLabel: string
  /** "horizontal": barras tumbadas con las etiquetas a la izquierda (nombres largos). "vertical": columnas. */
  layout: "horizontal" | "vertical"
}

const truncate = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

// Gráfico de barras reutilizable (género, formato, década). Usa Recharts a través
// del componente `ChartContainer` de shadcn, que define la variable CSS `--color-value` a partir de
// `config` y hace que el gráfico se adapte al ancho disponible. El color es el acento del tema
// (`--primary`, ámbar), que ya tiene versión clara y oscura.
export function CountBarChart({ data, valueLabel, layout }: Props) {
  const config = { value: { label: valueLabel, color: "var(--primary)" } } satisfies ChartConfig
  const horizontal = layout === "horizontal"
  const tick = { fontSize: 12, fill: "var(--muted-foreground)" }
  // En horizontal cada barra necesita ~30 px; en vertical, una altura fija.
  const height = horizontal ? Math.max(120, data.length * 32 + 8) : 220
  const label = (l: string) => truncate(l, 16)

  return (
    <ChartContainer config={config} className="aspect-auto w-full" style={{ height }}>
      <BarChart
        accessibilityLayer
        data={data}
        layout={horizontal ? "vertical" : "horizontal"}
        margin={{ left: 0, right: horizontal ? 16 : 0, top: 4, bottom: 0 }}
      >
        <CartesianGrid horizontal={!horizontal} vertical={horizontal} strokeDasharray="3 3" />
        {horizontal ? (
          <>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="label"
              tickLine={false}
              axisLine={false}
              width={110}
              tick={tick}
              interval={0}
              tickFormatter={label}
            />
          </>
        ) : (
          <>
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={tick}
              interval="preserveStartEnd"
              minTickGap={12}
              tickFormatter={label}
            />
            <YAxis
              type="number"
              tickLine={false}
              axisLine={false}
              width={44}
              tick={tick}
              allowDecimals={false}
                          />
          </>
        )}
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.5 }}
          content={
            <ChartTooltipContent
              formatter={(value, _name, item) => (
                <div className="flex w-full items-center justify-between gap-4">
                  <span className="text-muted-foreground">
                    {String(item.payload?.label ?? valueLabel)}
                  </span>
                  <span className="font-mono font-medium tabular-nums">{Number(value)}</span>
                </div>
              )}
            />
          }
        />
        <Bar dataKey="value" fill="var(--color-value)" radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  )
}

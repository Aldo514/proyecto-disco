// Elemento de la paginación: un número de página o un hueco ("…"). Los huecos llevan nombre
// distinto (inicio/fin) para poder usarlos como `key` en React.
export type PageItem = number | "gap-start" | "gap-end"

// Calcula qué botones mostrar (función pura: misma entrada, misma salida, fácil de probar).
// Reglas:
//  - Hasta 7 páginas: todas.
//  - Siempre la primera y la última, la actual y sus vecinas.
//  - Cerca del principio (actual <= 3) se muestran las 3 primeras: `1 2 3 … 12`; simétrico al final.
//  - Entre bloques va "…", pero si el hueco es de una sola página se muestra su número.
export function getPageItems(current: number, total: number): PageItem[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const page = Math.min(Math.max(current, 1), total)
  const wanted = new Set([1, total, page - 1, page, page + 1])
  if (page <= 3) for (let p = 1; p <= 3; p++) wanted.add(p)
  if (page >= total - 2) for (let p = total - 2; p <= total; p++) wanted.add(p)

  const pages = [...wanted].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)

  const items: PageItem[] = []
  pages.forEach((p, i) => {
    const prev = pages[i - 1]
    if (prev !== undefined) {
      if (p - prev === 2) items.push(prev + 1) // hueco de una página: mejor el número que "…"
      else if (p - prev > 2) items.push(prev === 1 ? "gap-start" : "gap-end")
    }
    items.push(p)
  })
  return items
}

// Elemento de la paginación: un número de página o un hueco ("…"). Los huecos llevan nombre
// distinto (inicio/fin) para poder usarlos como `key` en React.
export type PageItem = number | "gap-start" | "gap-end"

// Tamaño del bloque de páginas visibles.
const BLOCK_SIZE = 4

// Calcula qué botones mostrar (función pura: misma entrada, misma salida, fácil de probar).
// Las páginas se agrupan en bloques fijos de 4: 1-4, 5-8, 9-12… El bloque de la página actual
// es: inicio = floor((actual - 1) / 4) * 4 + 1, fin = inicio + 3 (recortado al total).
// Se muestra: la primera página (si no está en el bloque) + "…" si hay hueco, el bloque,
// y "…" + la última página (si no está en el bloque).
//
// Ejemplos con 21 páginas:
//   actual 1..4  -> 1 2 3 4 … 21
//   actual 6     -> 1 … 5 6 7 8 … 21
//   actual 17    -> 1 … 17 18 19 20 21        (la última cae dentro del bloque)
//   actual 21    -> 1 … 21                    (bloque de una sola página)
// Con 5 páginas o menos se muestran todas.
export function getPageItems(current: number, total: number): PageItem[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1)

  const page = Math.min(Math.max(current, 1), total)
  const start = Math.floor((page - 1) / BLOCK_SIZE) * BLOCK_SIZE + 1
  const end = Math.min(start + BLOCK_SIZE - 1, total)

  const items: PageItem[] = []
  if (start > 1) {
    items.push(1)
    if (start > 2) items.push("gap-start")
  }
  for (let p = start; p <= end; p++) items.push(p)
  if (end < total) {
    if (end < total - 1) items.push("gap-end")
    items.push(total)
  }
  return items
}

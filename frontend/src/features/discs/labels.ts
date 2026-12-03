import type { DiscCondition, DiscFormat, DiscStatus, WishPriority } from "@/api/types"

// Etiquetas en español para los valores (en inglés) que usa la API.
export const formatLabels: Record<DiscFormat, string> = {
  Vinyl: "Vinilo",
  CD: "CD",
  Cassette: "Casete",
  Digital: "Digital",
  Other: "Otro",
}

export const conditionLabels: Record<DiscCondition, string> = {
  New: "Nuevo",
  Used: "Usado",
}

export const statusLabels: Record<DiscStatus, string> = {
  Owned: "Colección",
  Wanted: "Lista de deseos",
}

export const priorityLabels: Record<WishPriority, string> = {
  High: "Alta",
  Medium: "Media",
  Low: "Baja",
}

const eur = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" })
export const formatPrice = (value: number | null | undefined) => {
  const n = value ?? null
  return n === null ? null : eur.format(n)
}

// "2024-03-15" -> "15 de marzo de 2024". Se parsea a mano para evitar desfases de zona horaria.
export function formatDate(value: string | null | undefined) {
  if (!value) return null
  const [y, m, d] = value.split("-").map(Number)
  if (!y || !m || !d) return value
  return new Intl.DateTimeFormat("es-ES", { dateStyle: "long" }).format(new Date(y, m - 1, d))
}

import type { WishPriority } from "@/api/types"
import { cn } from "@/lib/utils"
import { priorityLabels } from "../labels"

// Prioridad como texto entre corchetes, con colores del tema: alta = acento, media = texto, baja = apagado.
const styles: Record<WishPriority, string> = {
  High: "text-primary font-medium",
  Medium: "text-foreground",
  Low: "text-muted-foreground",
}

export function PriorityBadge({ priority, className }: { priority: WishPriority; className?: string }) {
  return (
    <span className={cn("text-xs whitespace-nowrap", styles[priority], className)}>
      <span aria-hidden>[</span>
      <span className="sr-only">Prioridad </span>
      {priorityLabels[priority].toLowerCase()}
      <span aria-hidden>]</span>
    </span>
  )
}

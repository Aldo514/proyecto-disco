import type { WishPriority } from "@/api/types"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { priorityLabels } from "../labels"

// Colores sobrios por prioridad (legibles en claro y oscuro): rojo apagado, ámbar y gris.
const styles: Record<WishPriority, string> = {
  High: "bg-red-500/15 text-red-700 dark:bg-red-500/20 dark:text-red-300",
  Medium: "bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  Low: "bg-muted text-muted-foreground",
}

export function PriorityBadge({ priority, className }: { priority: WishPriority; className?: string }) {
  return (
    <Badge variant="secondary" className={cn("font-normal", styles[priority], className)}>
      Prioridad {priorityLabels[priority].toLowerCase()}
    </Badge>
  )
}

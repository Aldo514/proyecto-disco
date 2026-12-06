import { Button } from "@/components/ui/button"
import { getPageItems } from "@/lib/pagination"

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

// Paginación en texto: `‹ [1] 2 3 … 21 ›`. La página actual va entre corchetes y en negrita
// media; el resto son botones ghost en mono. No pinta nada si solo hay una página.
export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null

  return (
    <nav
      aria-label="Paginación"
      className="flex flex-wrap items-center justify-center gap-0.5 pt-2 font-mono text-sm"
    >
      <Button
        variant="ghost"
        size="icon"
        aria-label="Página anterior"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        ‹
      </Button>

      {getPageItems(page, totalPages).map((item) =>
        typeof item === "string" ? (
          <span key={item} aria-hidden className="flex size-8 items-center justify-center text-muted-foreground">
            …
          </span>
        ) : (
          <Button
            key={item}
            variant="ghost"
            size="icon"
            aria-label={`Página ${item}`}
            aria-current={item === page ? "page" : undefined}
            className={item === page ? "font-medium tabular-nums" : "tabular-nums text-muted-foreground"}
            onClick={() => item !== page && onPageChange(item)}
          >
            {item === page ? `[${item}]` : item}
          </Button>
        ),
      )}

      <Button
        variant="ghost"
        size="icon"
        aria-label="Página siguiente"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        ›
      </Button>
    </nav>
  )
}

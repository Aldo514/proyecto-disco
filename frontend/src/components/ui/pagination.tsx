import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getPageItems } from "@/lib/pagination"

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

// Paginación numérica: Anterior, números con "…" y Siguiente. No pinta nada si solo hay una página.
// En móvil "Anterior/Siguiente" quedan solo con el icono (el texto sigue disponible para lectores
// de pantalla mediante aria-label) para que todo quepa en 375 px.
export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null

  return (
    <nav aria-label="Paginación" className="flex items-center justify-center gap-1 pt-2">
      <Button
        variant="outline"
        aria-label="Página anterior"
        className="max-sm:size-8 max-sm:px-0"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronLeft />
        <span className="max-sm:hidden">Anterior</span>
      </Button>

      {getPageItems(page, totalPages).map((item) =>
        typeof item === "string" ? (
          <span key={item} aria-hidden className="flex size-8 items-center justify-center text-muted-foreground">
            …
          </span>
        ) : (
          <Button
            key={item}
            variant={item === page ? "default" : "outline"}
            size="icon"
            aria-label={`Página ${item}`}
            aria-current={item === page ? "page" : undefined}
            className="tabular-nums"
            onClick={() => item !== page && onPageChange(item)}
          >
            {item}
          </Button>
        ),
      )}

      <Button
        variant="outline"
        aria-label="Página siguiente"
        className="max-sm:size-8 max-sm:px-0"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        <span className="max-sm:hidden">Siguiente</span>
        <ChevronRight />
      </Button>
    </nav>
  )
}

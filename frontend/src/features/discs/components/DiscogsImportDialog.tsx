import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { errorMessage } from "@/api/errors"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useImportFromDiscogs, useImportPreview } from "../api/discogs"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

// Diálogo de importación: primero muestra una vista previa (sin escribir nada) y solo
// importa cuando el usuario pulsa el botón de confirmar.
export function DiscogsImportDialog({ open, onOpenChange }: Props) {
  const preview = useImportPreview(open)
  const importer = useImportFromDiscogs()

  async function handleImport() {
    try {
      const result = await importer.mutateAsync()
      toast.success(`Importados ${result.imported} ${result.imported === 1 ? "disco" : "discos"}`)
      onOpenChange(false)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const data = preview.data
  const busy = importer.isPending

  return (
    // Mientras se importa no se permite cerrar el diálogo.
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Importar desde Discogs</DialogTitle>
          <DialogDescription>
            Añade a tu colección los discos de tu cuenta de Discogs que aún no tienes aquí.
          </DialogDescription>
        </DialogHeader>

        <div aria-live="polite">
          {preview.isPending && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Leyendo tu colección de Discogs…
            </p>
          )}
          {preview.isError && (
            <p role="alert" className="text-sm text-destructive">
              {preview.error.message}
            </p>
          )}
          {data && (
            <div className="space-y-4">
              <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
                <dt className="text-muted-foreground">Usuario de Discogs</dt>
                <dd className="text-right">{data.username}</dd>
                <dt className="text-muted-foreground">Total en Discogs</dt>
                <dd className="text-right">{data.totalInDiscogs}</dd>
                <dt className="text-muted-foreground">Ya importados</dt>
                <dd className="text-right">{data.alreadyImported}</dd>
                <dt className="text-muted-foreground">Posibles duplicados</dt>
                <dd className="text-right">{data.possibleDuplicates}</dd>
                <dt className="font-medium">Se importarán</dt>
                <dd className="text-right font-medium">{data.toImport}</dd>
              </dl>
              {data.possibleDuplicates > 0 && (
                <p className="text-xs text-muted-foreground">
                  Los posibles duplicados coinciden con discos que añadiste a mano y no se importarán.
                </p>
              )}
              {data.sample.length > 0 && (
                <div>
                  <p className="mb-1 text-sm font-medium">Ejemplo</p>
                  <ul className="divide-y rounded-lg border text-sm">
                    {data.sample.map((s, i) => (
                      <li key={`${s.title}-${i}`} className="px-3 py-1.5">
                        <span className="block truncate font-medium">{s.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[s.artist, s.year, s.format].filter(Boolean).join(" · ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {data.toImport === 0 && (
                <p className="text-sm text-muted-foreground">Tu colección ya está al día</p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!data || data.toImport === 0 || busy} onClick={handleImport}>
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            {busy
              ? "Importando…"
              : data && data.toImport > 0
                ? `Importar ${data.toImport} ${data.toImport === 1 ? "disco" : "discos"}`
                : "Importar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

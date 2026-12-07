import { Loader2 } from "lucide-react"
import { toast } from "sonner"
import { errorMessage } from "@/api/errors"
import { Link } from "react-router"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { needsDiscogsConnection, useImportFromDiscogs, useImportPreview } from "../api/discogs"
import type { ImportKind } from "../api/keys"

// Textos y recuentos propios de cada tipo de importación. Así el diálogo es el mismo para la
// colección y para la lista de deseos (wantlist) y solo cambian estas etiquetas.
const COPY = {
  collection: {
    title: "Importar desde Discogs",
    description: "Añade a tu colección los discos de tu cuenta de Discogs que aún no tienes aquí.",
    loading: "Leyendo tu colección de Discogs…",
    alreadyHave: "Ya importados",
    toImport: "Se importarán",
    duplicatesLabel: "Ya registrados a mano",
    duplicatesNote: "Los discos ya registrados a mano se vincularán con tu ejemplar de Discogs (se rellenan solo los datos que les falten) en vez de importarse de nuevo.",
    upToDate: "Tu colección ya está al día",
    unit: ["disco", "discos"],
  },
  wantlist: {
    title: "Importar lista de deseos de Discogs",
    description: "Añade a tu lista de deseos los discos de tu wantlist de Discogs que aún no tienes aquí.",
    loading: "Leyendo tu lista de deseos de Discogs…",
    alreadyHave: "Ya en tu colección o deseos",
    toImport: "Se añadirán",
    duplicatesLabel: "Posibles duplicados",
    duplicatesNote: "Los posibles duplicados coinciden con discos que ya tienes (añadidos a mano) y no se añadirán.",
    upToDate: "Tu lista de deseos ya está al día",
    unit: ["deseo", "deseos"],
  },
} as const satisfies Record<ImportKind, object>

interface Props {
  kind: ImportKind
  open: boolean
  onOpenChange: (open: boolean) => void
}

// Diálogo de importación: primero muestra una vista previa (sin escribir nada) y solo
// importa cuando el usuario pulsa el botón de confirmar.
export function DiscogsImportDialog({ kind, open, onOpenChange }: Props) {
  const copy = COPY[kind]
  const preview = useImportPreview(kind, open)
  const importer = useImportFromDiscogs(kind)

  async function handleImport() {
    try {
      const result = await importer.mutateAsync()
      const unit = result.imported === 1 ? copy.unit[0] : copy.unit[1]
      const promoted = result.promotedFromWishlist
      toast.success(
        kind === "wantlist"
          ? `Añadidos ${result.imported} ${unit}`
          : `Importados ${result.imported} ${unit}` +
              (promoted > 0 ? ` y ${promoted} ${promoted === 1 ? "deseo pasó" : "deseos pasaron"} a la colección` : "") +
              (result.linked > 0
                ? `; ${result.linked} ${result.linked === 1 ? "vinculado" : "vinculados"} con discos que ya tenías`
                : ""),
      )
      onOpenChange(false)
    } catch (err) {
      // Si hay que conectar Discogs, el aviso con el botón ya se muestra en el diálogo.
      if (!needsDiscogsConnection(err)) toast.error(errorMessage(err))
    }
  }

  const data = preview.data
  // En la colección son los discos manuales que se vincularán; en la wantlist, los posibles duplicados.
  const matched = data ? (kind === "collection" ? data.linked : data.possibleDuplicates) : 0
  const busy = importer.isPending
  // Aunque no haya discos nuevos, puede haber deseos que pasen a la colección o discos manuales por vincular.
  const nothingToDo =
    !!data && data.toImport === 0 && data.fromWishlist === 0 && (kind === "wantlist" || data.linked === 0)
  // Error de la vista previa o, si falla el import en sí, el de la importación.
  const error = preview.error ?? importer.error

  return (
    // Mientras se importa no se permite cerrar el diálogo.
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      {/* En un grid los hijos no encogen por debajo de su contenido (min-width:auto). Con una sola
          columna `minmax(0,1fr)` se respeta el ancho del diálogo y los textos largos se parten o
          recortan en vez de desbordar. Si el contenido es alto, el diálogo hace scroll. */}
      <DialogContent className="max-h-[calc(100svh-2rem)] grid-cols-[minmax(0,1fr)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        <div aria-live="polite" className="min-w-0">
          {preview.isPending && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {copy.loading}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm break-words text-destructive">
              {error.message}
            </p>
          )}
          {data && (
            <div className="min-w-0 space-y-4">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-sm">
                <dt className="text-muted-foreground">Usuario de Discogs</dt>
                <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{data.username}</dd>
                <dt className="text-muted-foreground">Total en Discogs</dt>
                <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{data.totalInDiscogs}</dd>
                <dt className="text-muted-foreground">{copy.alreadyHave}</dt>
                <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{data.alreadyHave}</dd>
                <dt className="text-muted-foreground">{copy.duplicatesLabel}</dt>
                <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{matched}</dd>
                <dt className="font-medium">{copy.toImport}</dt>
                <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{data.toImport}</dd>
              </dl>
              {data.fromWishlist > 0 && (
                <p className="text-sm">
                  Pasarán de deseos a la colección: <strong>{data.fromWishlist}</strong>
                </p>
              )}
              {matched > 0 && (
                <p className="text-xs text-muted-foreground">{copy.duplicatesNote}</p>
              )}
              {data.sample.length > 0 && (
                <div className="min-w-0">
                  <p className="mb-1 text-sm font-medium">Ejemplo</p>
                  <ul className="divide-y rounded-lg border text-sm">
                    {data.sample.map((s, i) => (
                      <li key={`${s.title}-${i}`} className="min-w-0 px-3 py-1.5">
                        <span className="block truncate font-medium">{s.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[s.artist, s.year, s.format].filter(Boolean).join(" · ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {nothingToDo && <p className="text-sm text-muted-foreground">{copy.upToDate}</p>}
            </div>
          )}
        </div>

        <DialogFooter className="sm:flex-wrap">
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          {/* Sin Discogs conectado (o token rechazado) el remedio está en el perfil. */}
          {needsDiscogsConnection(error) && (
            <Link
              to="/profile"
              onClick={() => onOpenChange(false)}
              className={buttonVariants()}
            >
              Ir a mi perfil
            </Link>
          )}
          <Button disabled={!data || nothingToDo || busy} onClick={handleImport}>
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            {busy
              ? "Importando…"
              : data && data.toImport > 0
                ? `Importar ${data.toImport} ${data.toImport === 1 ? copy.unit[0] : copy.unit[1]}`
                : "Importar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

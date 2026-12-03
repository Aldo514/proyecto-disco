import { useState } from "react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { DiscStatus } from "@/api/types"
import { useCreateDisc } from "../api/mutations"
import { DiscForm } from "./DiscForm"

const FORM_ID = "disc-create-form"

interface Props {
  /** Dónde se preselecciona el disco nuevo (según la lista desde la que se abre). */
  defaultStatus: DiscStatus
  open: boolean
  onOpenChange: (open: boolean) => void
}

// Modal de alta de disco. Reutiliza DiscForm (con su autocompletar) y deja la colección
// visible detrás. El estado abierto lo controla el padre (vive en la URL: /?new=1 o /wishlist?new=1).
export function DiscCreateDialog({ defaultStatus, open, onOpenChange }: Props) {
  const createDisc = useCreateDisc()
  const [dirty, setDirty] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const saving = createDisc.isPending
  const wanted = defaultStatus === "Wanted"

  // Si el modal se cierra por otra vía (p. ej. el botón Atrás del navegador), se limpia el estado.
  // Patrón "ajustar estado durante el render" de React, igual que en la lista.
  if (!open && (dirty || confirmOpen)) {
    setDirty(false)
    setConfirmOpen(false)
  }

  function close() {
    setConfirmOpen(false)
    setDirty(false)
    onOpenChange(false)
  }

  // Intento de cierre (X, Escape, clic fuera, Cancelar): si hay cambios sin guardar, se pregunta.
  function requestClose() {
    if (saving) return
    if (dirty) setConfirmOpen(true)
    else close()
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !v && requestClose()}>
        {/* Estructura: cabecera fija / cuerpo con scroll / pie fijo. El Popup se vuelve una columna
            flex con altura máxima y solo el cuerpo (`overflow-y-auto`, `min-h-0`) hace scroll.
            En móvil ocupa casi toda la pantalla; desde sm, un ancho moderado. */}
        <DialogContent className="flex max-h-[calc(100svh-1rem)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-h-[90svh] sm:max-w-2xl">
          <DialogHeader className="border-b p-4 pr-12">
            <DialogTitle>{wanted ? "Añadir deseo" : "Añadir disco"}</DialogTitle>
            <DialogDescription>
              Busca en Discogs para autocompletar los datos o rellénalos a mano.
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <DiscForm
              formId={FORM_ID}
              defaultStatus={defaultStatus}
              onDirtyChange={setDirty}
              onSubmit={async (body) => {
                await createDisc.mutateAsync(body)
                // El formulario puede cambiar el destino, así que el aviso depende de lo guardado.
                toast.success(body.status === "Wanted" ? "Deseo añadido" : "Disco añadido")
                close()
              }}
            />
          </div>

          <DialogFooter className="mx-0 mb-0">
            <Button type="button" variant="outline" disabled={saving} onClick={requestClose}>
              Cancelar
            </Button>
            {/* Fuera del <form>: se asocia con el atributo `form` al id del formulario. */}
            <Button type="submit" form={FORM_ID} disabled={saving}>
              {saving ? "Guardando…" : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Descartar los cambios?</AlertDialogTitle>
            <AlertDialogDescription>
              Has rellenado datos que todavía no se han guardado. Si cierras, se perderán.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Seguir editando</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={close}>
              Descartar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

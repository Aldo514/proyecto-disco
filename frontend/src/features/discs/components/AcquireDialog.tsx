import { ShoppingBag } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { errorMessage } from "@/api/errors"
import { DISC_CONDITIONS, type Disc, type DiscCondition } from "@/api/types"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAcquireDisc } from "../api/mutations"
import { conditionLabels } from "../labels"
import { FilterSelect } from "./FilterSelect"

// Fecha de hoy en formato yyyy-MM-dd con la zona horaria local (toISOString usaría UTC y
// podría dar el día anterior/siguiente cerca de medianoche).
function today() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function parsePrice(text: string): number | null | "invalid" {
  const v = text.trim().replace(",", ".")
  if (v === "") return null
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 && n <= 99999 ? n : "invalid"
}

// Botón "¡Lo compré!" + su diálogo. Se usa en la tarjeta del deseo y en el detalle.
export function AcquireButton({
  disc,
  className,
  size = "sm",
}: {
  disc: Disc
  className?: string
  size?: "sm" | "default"
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size={size} className={className} onClick={() => setOpen(true)}>
        <ShoppingBag />
        ¡Lo compré!
      </Button>
      {open && <AcquireDialog disc={disc} open={open} onOpenChange={setOpen} />}
    </>
  )
}

function AcquireDialog({
  disc,
  open,
  onOpenChange,
}: {
  disc: Disc
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const acquire = useAcquireDisc(disc.id)
  const [price, setPrice] = useState("")
  const [date, setDate] = useState(today)
  const [condition, setCondition] = useState<DiscCondition>(disc.condition)
  const [priceError, setPriceError] = useState<string | null>(null)

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault()
    const parsed = parsePrice(price)
    if (parsed === "invalid") {
      setPriceError("El precio debe estar entre 0 y 99999")
      return
    }
    try {
      await acquire.mutateAsync({ price: parsed, purchaseDate: date || null, condition })
      toast.success("Movido a tu colección")
      onOpenChange(false)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !acquire.isPending && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¡Lo compré!</DialogTitle>
          <DialogDescription>
            «{disc.title}» de {disc.artist} pasará a tu colección. Los datos de la compra son opcionales.
          </DialogDescription>
        </DialogHeader>
        <form id="acquire-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="acquire-price">Precio (EUR)</Label>
            <Input
              id="acquire-price"
              inputMode="decimal"
              className="mt-1.5"
              value={price}
              aria-invalid={!!priceError}
              onChange={(e) => {
                setPrice(e.target.value)
                setPriceError(null)
              }}
            />
            {priceError && (
              <p role="alert" className="mt-1 text-sm text-destructive">
                {priceError}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="acquire-date">Fecha de compra</Label>
            <Input
              id="acquire-date"
              type="date"
              className="mt-1.5"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <FilterSelect
            id="acquire-condition"
            label="Estado del disco"
            labelClassName="text-sm text-foreground"
            className="sm:col-span-2"
            value={condition}
            onChange={(v) => setCondition(v as DiscCondition)}
            options={DISC_CONDITIONS.map((c) => ({ value: c, label: conditionLabels[c] }))}
          />
        </form>
        <DialogFooter>
          <Button variant="outline" disabled={acquire.isPending} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="acquire-form" disabled={acquire.isPending}>
            {acquire.isPending ? "Guardando…" : "Mover a mi colección"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

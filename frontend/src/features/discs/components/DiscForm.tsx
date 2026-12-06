import { zodResolver } from "@hookform/resolvers/zod"
import { Search } from "lucide-react"
import { useEffect, useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { useNavigate } from "react-router"
import { toast } from "sonner"
import { z } from "zod"
import { ApiError, errorMessage } from "@/api/errors"
import {
  DISC_CONDITIONS,
  DISC_FORMATS,
  DISC_STATUSES,
  WISH_PRIORITIES,
  type Disc,
  type DiscRequest,
  type DiscStatus,
} from "@/api/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { MetadataSearch } from "@/features/metadata/MetadataSearch"
import { useGenres } from "../api/queries"
import { conditionLabels, formatLabels, priorityLabels, statusLabels } from "../labels"
import { DiscCover } from "./DiscCover"
import { FilterSelect } from "./FilterSelect"

// Los inputs HTML siempre devuelven texto, así que el formulario trabaja con strings
// y se convierten a los tipos de la API (número, null...) justo antes de enviar.
// Las reglas replican las del backend (DiscRequest).
const isBlank = (v: string) => v.trim() === ""

const formSchema = z.object({
  title: z.string().trim().min(1, "El título es obligatorio").max(200, "Máximo 200 caracteres"),
  artist: z.string().trim().min(1, "El artista es obligatorio").max(200, "Máximo 200 caracteres"),
  year: z.string().refine(
    (v) => isBlank(v) || (/^\d+$/.test(v.trim()) && +v >= 1900 && +v <= 2100),
    "El año debe estar entre 1900 y 2100",
  ),
  format: z.enum(DISC_FORMATS),
  condition: z.enum(DISC_CONDITIONS),
  // "¿Dónde va?": colección (Owned) o lista de deseos (Wanted). La prioridad solo se envía en deseos.
  status: z.enum(DISC_STATUSES),
  priority: z.enum(WISH_PRIORITIES),
  genre: z.string().max(100, "Máximo 100 caracteres"),
  label: z.string().max(200, "Máximo 200 caracteres"),
  price: z.string().refine(
    (v) => isBlank(v) || (Number.isFinite(Number(v.replace(",", "."))) && +v.replace(",", ".") >= 0 && +v.replace(",", ".") <= 99999),
    "El precio debe estar entre 0 y 99999",
  ),
  purchaseDate: z.string(),
  coverUrl: z
    .string()
    .max(500, "Máximo 500 caracteres")
    .refine((v) => isBlank(v) || URL.canParse(v.trim()), "Introduce una URL válida"),
  notes: z.string(),
})

type FormValues = z.infer<typeof formSchema>

const emptyToNull = (v: string) => (isBlank(v) ? null : v.trim())

function toRequest(v: FormValues): DiscRequest {
  const wanted = v.status === "Wanted"
  return {
    title: v.title.trim(),
    artist: v.artist.trim(),
    year: isBlank(v.year) ? null : Number(v.year),
    format: v.format,
    condition: v.condition,
    genre: emptyToNull(v.genre),
    label: emptyToNull(v.label),
    // Un deseo aún no se ha comprado: precio y fecha no tienen sentido y se envían vacíos
    // (se piden después, en el diálogo "¡Lo compré!").
    price: wanted || isBlank(v.price) ? null : Number(v.price.replace(",", ".")),
    purchaseDate: wanted ? null : emptyToNull(v.purchaseDate),
    status: v.status,
    priority: wanted ? v.priority : null,
    coverUrl: emptyToNull(v.coverUrl),
    notes: emptyToNull(v.notes),
  }
}

function toFormValues(disc: Disc | undefined, defaultStatus: DiscStatus): FormValues {
  return {
    title: disc?.title ?? "",
    artist: disc?.artist ?? "",
    year: disc?.year != null ? String(disc.year) : "",
    format: disc?.format ?? "Vinyl",
    condition: disc?.condition ?? "Used",
    status: disc?.status ?? defaultStatus,
    priority: disc?.priority ?? "Medium",
    genre: disc?.genre ?? "",
    label: disc?.label ?? "",
    price: disc?.price != null ? String(disc.price) : "",
    purchaseDate: disc?.purchaseDate ?? "",
    coverUrl: disc?.coverUrl ?? "",
    notes: disc?.notes ?? "",
  }
}

const fieldNames = Object.keys(formSchema.shape) as (keyof FormValues)[]

interface DiscFormProps {
  /** Si se pasa, el formulario edita ese disco; si no, crea uno nuevo. */
  disc?: Disc
  /** Al crear: dónde se preselecciona el disco (colección por defecto, deseos desde /wishlist). */
  defaultStatus?: DiscStatus
  /** Envía los datos al backend (la página decide toast y navegación). Lanza ApiError si falla. */
  onSubmit: (body: DiscRequest) => Promise<void>
  /**
   * Si se pasa, el botón "Cancelar" lo llama en vez de volver atrás en el historial
   * (lo usa el modal de alta para cerrarse).
   */
  onCancel?: () => void
  /**
   * Si se pasa, el formulario no pinta sus botones: quien lo use los coloca donde quiera
   * (p. ej. en el pie fijo de un modal) con `<Button type="submit" form={formId}>`.
   */
  formId?: string
  /** Avisa cada vez que cambia el estado "dirty" (hay cambios sin guardar). */
  onDirtyChange?: (dirty: boolean) => void
}

export function DiscForm({ disc, defaultStatus = "Owned", onSubmit, onCancel, formId, onDirtyChange }: DiscFormProps) {
  const navigate = useNavigate()
  const { data: genres = [] } = useGenres()
  // En crear el buscador siempre está visible; en editar se muestra con un botón.
  const [showSearch, setShowSearch] = useState(!disc)

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: toFormValues(disc, defaultStatus),
  })

  // Avisamos al padre del estado "dirty" (el modal lo usa para pedir confirmación al cerrar).
  useEffect(() => {
    onDirtyChange?.(isDirty)
  }, [isDirty, onDirtyChange])

  const [title, artist, coverUrl, status] = useWatch({
    control,
    name: ["title", "artist", "coverUrl", "status"],
  })
  const wanted = status === "Wanted"

  async function submit(values: FormValues) {
    try {
      await onSubmit(toRequest(values))
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && Object.keys(err.fieldErrors).length) {
        // El backend puede devolver las claves en PascalCase o camelCase: comparamos sin mayúsculas.
        let mapped = false
        for (const [key, messages] of Object.entries(err.fieldErrors)) {
          const field = fieldNames.find((f) => f.toLowerCase() === key.toLowerCase())
          if (field) {
            setError(field, { type: "server", message: messages.join(" ") })
            mapped = true
          }
        }
        if (mapped) return
      }
      toast.error(errorMessage(err))
    }
  }

  const err = (name: keyof FormValues) =>
    errors[name] && (
      <p id={`${name}-error`} role="alert" className="mt-1 text-sm text-destructive">
        {errors[name]?.message}
      </p>
    )
  const invalid = (name: keyof FormValues) => ({
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  })

  return (
    <div className="space-y-6">
      {disc && (
        <Button type="button" variant="outline" onClick={() => setShowSearch((v) => !v)}>
          <Search />
          {showSearch ? "Ocultar búsqueda" : "Buscar datos"}
        </Button>
      )}
      {showSearch && (
        <MetadataSearch
          onPick={(r) => {
            // shouldDirty marca el campo como modificado; shouldValidate limpia errores previos.
            const opts = { shouldDirty: true, shouldValidate: true } as const
            setValue("title", r.title, opts)
            setValue("artist", r.artist, opts)
            if (r.year != null) setValue("year", String(r.year), opts)
            if (r.format) setValue("format", r.format, opts)
            if (r.genre) setValue("genre", r.genre, opts)
            if (r.label) setValue("label", r.label, opts)
            if (r.coverUrl) setValue("coverUrl", r.coverUrl, opts)
            toast.success("Datos cargados; revisa y guarda")
          }}
        />
      )}

      <form id={formId} onSubmit={handleSubmit(submit)} noValidate className="grid gap-6 md:grid-cols-[220px_1fr]">
        {/* Vista previa de la portada */}
        <div className="max-w-[220px]">
          <DiscCover coverUrl={coverUrl.trim()} title={title || "Nuevo disco"} artist={artist} />
          <p className="mt-2 text-xs text-muted-foreground">Vista previa de la portada</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className={wanted ? "" : "sm:col-span-2"}>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <FilterSelect
                  id="status"
                  label="¿Dónde va?"
                  value={field.value}
                  onChange={field.onChange}
                  options={DISC_STATUSES.map((s) => ({ value: s, label: statusLabels[s] }))}
                  labelClassName="text-sm text-foreground"
                />
              )}
            />
          </div>
          {wanted && (
            <div>
              <Controller
                control={control}
                name="priority"
                render={({ field }) => (
                  <FilterSelect
                    id="priority"
                    label="Prioridad"
                    value={field.value}
                    onChange={field.onChange}
                    options={WISH_PRIORITIES.map((p) => ({ value: p, label: priorityLabels[p] }))}
                    labelClassName="text-sm text-foreground"
                  />
                )}
              />
            </div>
          )}
          <div className="sm:col-span-2">
            <Label htmlFor="title">Título *</Label>
            <Input id="title" className="mt-1.5" {...register("title")} {...invalid("title")} />
            {err("title")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="artist">Artista *</Label>
            <Input id="artist" className="mt-1.5" {...register("artist")} {...invalid("artist")} />
            {err("artist")}
          </div>
          <div>
            <Label htmlFor="year">Año</Label>
            <Input id="year" inputMode="numeric" className="mt-1.5" {...register("year")} {...invalid("year")} />
            {err("year")}
          </div>
          <div>
            <Label htmlFor="genre">Género</Label>
            <Input id="genre" list="genre-options" autoComplete="off" className="mt-1.5" {...register("genre")} {...invalid("genre")} />
            {/* <datalist> ofrece sugerencias nativas sin impedir escribir un valor nuevo. */}
            <datalist id="genre-options">
              {genres.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
            {err("genre")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="label">Sello</Label>
            <Input id="label" className="mt-1.5" {...register("label")} {...invalid("label")} />
            {err("label")}
          </div>
          <div>
            <Controller
              control={control}
              name="format"
              render={({ field }) => (
                <FilterSelect
                  id="format"
                  label="Formato"
                  value={field.value}
                  onChange={field.onChange}
                  options={DISC_FORMATS.map((f) => ({ value: f, label: formatLabels[f] }))}
                  labelClassName="text-sm text-foreground"
                />
              )}
            />
          </div>
          <div>
            <Controller
              control={control}
              name="condition"
              render={({ field }) => (
                <FilterSelect
                  id="condition"
                  label="Estado"
                  value={field.value}
                  onChange={field.onChange}
                  options={DISC_CONDITIONS.map((c) => ({ value: c, label: conditionLabels[c] }))}
                  labelClassName="text-sm text-foreground"
                />
              )}
            />
          </div>
          {/* Precio y fecha de compra solo existen para discos que ya tienes. */}
          {!wanted && (
            <>
              <div>
                <Label htmlFor="price">Precio (EUR)</Label>
                <Input id="price" inputMode="decimal" className="mt-1.5" {...register("price")} {...invalid("price")} />
                {err("price")}
              </div>
              <div>
                <Label htmlFor="purchaseDate">Fecha de compra</Label>
                <Input id="purchaseDate" type="date" className="mt-1.5" {...register("purchaseDate")} {...invalid("purchaseDate")} />
                {err("purchaseDate")}
              </div>
            </>
          )}
          <div className="sm:col-span-2">
            <Label htmlFor="coverUrl">URL de la portada</Label>
            {/* Solo lectura: la portada la rellena el autocompletado de Discogs, no se escribe a mano.
                readOnly (y no disabled) para que el valor se siga enviando con el formulario. */}
            <Input
              id="coverUrl"
              type="url"
              readOnly
              tabIndex={-1}
              placeholder="se rellena al elegir un disco de discogs"
              className="mt-1.5 cursor-default bg-muted text-muted-foreground focus-visible:ring-0"
              {...register("coverUrl")}
              {...invalid("coverUrl")}
            />
            {err("coverUrl")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="notes">Notas</Label>
            <Textarea id="notes" rows={4} className="mt-1.5" {...register("notes")} {...invalid("notes")} />
            {err("notes")}
          </div>

          {!formId && (
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Guardando…" : "Guardar"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => (onCancel ? onCancel() : navigate(-1))}
              >
                Cancelar
              </Button>
            </div>
          )}
        </div>
      </form>
    </div>
  )
}

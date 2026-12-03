import type { ComponentProps } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface TextFieldProps extends ComponentProps<"input"> {
  label: string
  error?: string
}

// Etiqueta + input + mensaje de error accesible. En React 19 `ref` es una prop normal,
// así que `{...register("campo")}` funciona directamente.
export function TextField({ label, error, id, ...props }: TextFieldProps) {
  const inputId = id ?? props.name
  return (
    <div className="space-y-1.5">
      <Label htmlFor={inputId}>{label}</Label>
      <Input id={inputId} aria-invalid={!!error} aria-describedby={error ? `${inputId}-error` : undefined} {...props} />
      {error && (
        <p id={`${inputId}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

// Mensaje de error general de un formulario.
export function FormError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  )
}

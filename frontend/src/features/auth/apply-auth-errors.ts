import type { FieldValues, Path, UseFormSetError } from "react-hook-form"
import { translateAuthError, type AuthErrorTarget } from "./schemas"

// Reparte los errores del backend entre los campos del formulario y un mensaje general.
// `fields` indica qué campo del formulario corresponde a cada destino (p. ej. password → "newPassword").
// Devuelve el mensaje general (si lo hay) para que la página lo muestre.
export function applyAuthErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: Partial<Record<Exclude<AuthErrorTarget, "general">, Path<T>>>,
): string | undefined {
  const general: string[] = []
  for (const { target, message } of translateAuthError(error)) {
    const field = target === "general" ? undefined : fields[target]
    if (field) setError(field, { type: "server", message })
    else general.push(message)
  }
  return general.length ? general.join(" ") : undefined
}

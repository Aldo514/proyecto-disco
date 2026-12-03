import { z } from "zod"
import { ApiError } from "@/api/errors"

// Reglas de contraseña: las mismas que configura el backend (Identity): ≥ 8, dígito, minúscula y mayúscula.
export const passwordSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .regex(/\d/, "La contraseña debe incluir un número")
  .regex(/[a-z]/, "La contraseña debe incluir una minúscula")
  .regex(/[A-Z]/, "La contraseña debe incluir una mayúscula")

export const emailSchema = z
  .string()
  .trim()
  .min(1, "El email es obligatorio")
  .pipe(z.email("Introduce un email válido"))

// --- Errores del backend (ASP.NET Identity) -------------------------------------------------
// El backend devuelve un ValidationProblem cuyas claves son los códigos de error de Identity
// ("PasswordTooShort", "DuplicateUserName"…) y cuyos mensajes están en inglés: los traducimos.

// A qué campo del formulario va cada error ("general" = mensaje sobre el formulario entero).
export type AuthErrorTarget = "email" | "password" | "currentPassword" | "general"

const IDENTITY_ERRORS: Record<string, { target: AuthErrorTarget; message: string }> = {
  PasswordTooShort: { target: "password", message: "La contraseña debe tener al menos 8 caracteres" },
  PasswordRequiresDigit: { target: "password", message: "La contraseña debe incluir un número" },
  PasswordRequiresLower: { target: "password", message: "La contraseña debe incluir una minúscula" },
  PasswordRequiresUpper: { target: "password", message: "La contraseña debe incluir una mayúscula" },
  PasswordRequiresNonAlphanumeric: {
    target: "password",
    message: "La contraseña debe incluir un símbolo",
  },
  PasswordRequiresUniqueChars: {
    target: "password",
    message: "La contraseña necesita más caracteres distintos",
  },
  PasswordMismatch: { target: "currentPassword", message: "La contraseña actual no es correcta" },
  DuplicateUserName: { target: "email", message: "Ya existe una cuenta con ese email" },
  DuplicateEmail: { target: "email", message: "Ya existe una cuenta con ese email" },
  InvalidEmail: { target: "email", message: "Introduce un email válido" },
  InvalidUserName: { target: "email", message: "Introduce un email válido" },
  InvalidToken: { target: "general", message: "El enlace no es válido o ha caducado" },
}

export interface TranslatedAuthError {
  target: AuthErrorTarget
  message: string
}

// Traduce los errores de un ApiError a mensajes en español asignados a un campo (o a "general").
export function translateAuthError(error: unknown): TranslatedAuthError[] {
  if (!(error instanceof ApiError)) {
    return [{ target: "general", message: "Ha ocurrido un error inesperado" }]
  }
  if (error.status === 429) {
    return [{ target: "general", message: "Demasiados intentos. Espera un minuto." }]
  }
  const keys = Object.keys(error.fieldErrors)
  if (error.status === 400 && keys.length > 0) {
    return keys.map(
      (key) =>
        IDENTITY_ERRORS[key] ?? { target: "general", message: "No se pudo completar la operación" },
    )
  }
  return [{ target: "general", message: error.message }]
}

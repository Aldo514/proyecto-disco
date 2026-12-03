// Error de la API con el status HTTP, el código de negocio (si lo hay) y, si es una
// validación (400), los errores por campo.
// (No usamos "parameter properties" porque tsconfig tiene erasableSyntaxOnly.)
export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string[]>
  // Código estable que el backend añade en `extensions` del ProblemDetails (p. ej. "discogs_not_connected").
  code?: string

  constructor(
    message: string,
    status: number,
    fieldErrors: Record<string, string[]> = {},
    code?: string,
  ) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.fieldErrors = fieldErrors
    this.code = code
  }
}

interface ProblemLike {
  title?: string | null
  detail?: string | null
  code?: string | null
  errors?: Record<string, string[]>
}

// Convierte la respuesta de error de openapi-fetch (ProblemDetails o vacía) en un ApiError.
// Las `extensions` del ProblemDetails se serializan como propiedades de primer nivel, por eso `code`
// se lee directamente del cuerpo.
export function toApiError(error: unknown, response: Response, fallback: string): ApiError {
  const problem = (typeof error === "object" && error !== null ? error : {}) as ProblemLike
  const message = problem.detail || problem.title || fallback
  return new ApiError(message, response.status, problem.errors ?? {}, problem.code ?? undefined)
}

// Mensaje legible para mostrar en un toast, venga el error de donde venga.
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ha ocurrido un error inesperado"
}

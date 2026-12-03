// Error de la API con el status HTTP y, si es una validación (400), los errores por campo.
// (No usamos "parameter properties" porque tsconfig tiene erasableSyntaxOnly.)
export class ApiError extends Error {
  status: number
  fieldErrors: Record<string, string[]>

  constructor(message: string, status: number, fieldErrors: Record<string, string[]> = {}) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

interface ProblemLike {
  title?: string | null
  detail?: string | null
  errors?: Record<string, string[]>
}

// Convierte la respuesta de error de openapi-fetch (ProblemDetails o vacía) en un ApiError.
export function toApiError(error: unknown, response: Response, fallback: string): ApiError {
  const problem = (typeof error === "object" && error !== null ? error : {}) as ProblemLike
  const message = problem.detail || problem.title || fallback
  return new ApiError(message, response.status, problem.errors ?? {})
}

// Mensaje legible para mostrar en un toast, venga el error de donde venga.
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Ha ocurrido un error inesperado"
}

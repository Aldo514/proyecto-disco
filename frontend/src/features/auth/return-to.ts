// Solo se acepta volver a rutas internas ("/algo"); "//dominio" o "https://..." serían una
// redirección abierta (open redirect) hacia otro sitio.
export function safeReturnTo(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/"
}

import createClient from "openapi-fetch"
import type { paths } from "./schema"

// Cliente HTTP tipado a partir del contrato OpenAPI (`paths`).
// baseUrl vacío: las rutas son relativas (/api/...) y en desarrollo pasan por el proxy de Vite.
export const api = createClient<paths>({ baseUrl: "" })

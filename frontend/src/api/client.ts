import createClient from "openapi-fetch"
import { BASE_PATH } from "@/lib/base-path"
import type { paths } from "./schema"

// Cliente HTTP tipado a partir del contrato OpenAPI (`paths`).
// Las rutas del schema empiezan por /api; baseUrl les antepone la ruta base de la app
// (vacía en la raíz, "/aldo" bajo subruta). En desarrollo (base "/") pasan por el proxy de Vite.
export const api = createClient<paths>({ baseUrl: BASE_PATH })

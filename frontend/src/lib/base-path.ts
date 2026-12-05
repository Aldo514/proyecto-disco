// Ruta base con la que se construyó la app (VITE_BASE_PATH, ver vite.config.ts).
// `import.meta.env.BASE_URL` lo inyecta Vite y siempre acaba en "/" ("/" o "/aldo/").
// BASE_PATH es la misma ruta SIN barra final ("" o "/aldo"): es lo que esperan `basename` de
// React Router y `baseUrl` de openapi-fetch, y se concatena con rutas que empiezan por "/".
export const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, "")

// Convierte `window.location.pathname` (que incluye la base) en una ruta relativa a la app,
// la misma que ve React Router: "/aldo/login" -> "/login". Para código fuera del router.
export function appPathname(pathname: string): string {
  return BASE_PATH && pathname.startsWith(BASE_PATH) ? pathname.slice(BASE_PATH.length) || "/" : pathname
}

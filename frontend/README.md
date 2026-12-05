# Proyecto Disco - frontend

React + TypeScript + Vite, Tailwind CSS v4, shadcn/ui (base-ui), React Router, TanStack Query,
React Hook Form + Zod, un cliente HTTP tipado (openapi-fetch) y Recharts (a través del componente `chart` de shadcn) para las estadísticas.

## Instalar y arrancar

```powershell
npm install
npm run dev        # http://localhost:5173
```

La API debe estar corriendo en `http://localhost:5148`. El servidor de Vite reenvía `/api` a ella
(proxy). Para apuntar a otro backend, copia `.env.example` a `.env` y cambia `VITE_API_PROXY_TARGET`.

## Scripts

- `npm run dev`: servidor de desarrollo.
- `npm run build`: comprobación de tipos + build de producción (`dist/`).
- `npm run lint`: oxlint.
- `npm run typecheck`: solo comprobación de tipos.
- `npm run api:types`: regenera `src/api/schema.d.ts` desde `http://localhost:5148/openapi/v1.json`
  (requiere la API arrancada en modo Development). Hazlo cada vez que cambie el contrato. Con otro
  puerto: `npx openapi-typescript http://localhost:5199/openapi/v1.json -o src/api/schema.d.ts`.

## Estructura

```
src/
  api/         cliente openapi-fetch (client.ts), tipos generados (schema.d.ts), alias (types.ts)
               y errores de la API (errors.ts)
  app/         router.tsx y providers.tsx (React Query, tema, Toaster)
  components/
    layout/    AppLayout (cabecera + <Outlet/>)
    theme/     ThemeProvider, ThemeToggle, useTheme
    ui/        componentes de shadcn/ui (se añaden con `npx shadcn@latest add <nombre>`)
  features/
    discs/
      api/         hooks de TanStack Query (queries.ts, mutations.ts, discogs.ts), claves (keys.ts), filtros
      components/  DiscCover, DiscCard, PriorityBadge, AcquireDialog ("¡Lo compré!"), DiscForm, DiscCreateDialog (alta en modal), FilterSelect, DiscogsImportDialog (importar colección o wantlist; solo se usa desde el perfil)
      pages/       lista (DiscListPage, común a la colección y a los deseos; WishlistPage), detalle y editar (carga perezosa desde el router)
      labels.ts    etiquetas en español y formateo de precio/fecha
    stats/         api (useStats, clave `stats`), components (CountBarChart, PurchasesSection) y pages/StatsPage
    metadata/      MetadataSearch (autocompletar desde Discogs)
    auth/
      api/         hooks de sesión (auth.ts: useCurrentUser, useLogin, useRegister, useLogout…) y claves
      components/  RequireAuth (guards), AuthShell (marco de las páginas públicas), TextField
      pages/       Login, Register, ForgotPassword, ResetPassword y Profile
      schemas.ts   reglas de contraseña (zod) y traducción de los errores de Identity al español
    discogs/       api.ts (conexión con Discogs) y DiscogsConnectionCard (vincular, importar y desconectar en el perfil)
  lib/         utilidades (cn)
  pages/       páginas generales (NotFoundPage)
```

El alias `@/` apunta a `src/`.

## Notas

- Se usa TypeScript 6.x: `openapi-typescript` necesita la API JS del compilador, que TypeScript 7
  (nativo) no expone. `overrides` en package.json evita el conflicto de peer sin `legacy-peer-deps`.
  Cuando openapi-typescript soporte TS 7 se podrá volver a subir.
- Los filtros, orden y página del listado viven en la URL (`?search=&format=&page=`).
- shadcn no ofrece el componente `form` en el estilo actual; los formularios usarán react-hook-form
  directamente con `Input`, `Label`, etc.

## Rutas y navegación

| Ruta | Página |
| --- | --- |
| `/` | Colección (discos `Owned`) |
| `/wishlist` | Lista de deseos (discos `Wanted`) |
| `/stats` | Estadísticas |
| `/discs/:id`, `/discs/:id/edit` | Detalle y edición (sirven para discos y deseos) |
| `/profile` | Perfil y Discogs |

Con sesión, la cabecera muestra los enlaces **Colección / Deseos / Estadísticas** (`NavLink`, con la
sección activa resaltada) desde el ancho `sm`. En móvil no caben junto al logo y los botones, así que
se muestran en una **barra inferior fija** (icono + texto corto: "Stats" en vez de "Estadísticas") y el
contenido reserva espacio abajo (`pb-24`); el toast sube para no taparla. El botón "Añadir" de la
cabecera abre el modal de la página actual si es `/` o `/wishlist` (con su estado por defecto) y, si
no, lleva a `/?new=1`.

## Lista de deseos

- `DiscListPage` recibe `status` ("Owned" por defecto; `WishlistPage` lo pasa a "Wanted"). El estado lo
  decide la ruta, no la URL; el resto de filtros siguen en la query (`?search=&format=&genre=&sort=&page=`).
  En deseos el orden por defecto es `priority` (solo existe ahí) y el filtro de género usa `/genres?status=Wanted`.
- La tarjeta de un deseo muestra la prioridad (Alta/Media/Baja) y un botón **¡Lo compré!** (fuera del enlace
  de la tarjeta, porque un botón dentro de un `<a>` no es HTML válido). Abre `AcquireDialog`
  (precio opcional, fecha de compra —hoy por defecto— y estado Nuevo/Usado) y llama a
  `POST /api/discs/{id}/acquire`; tras el éxito: toast "Movido a tu colección" e invalidación de listas y estadísticas.
- El formulario tiene "¿Dónde va?" (Colección / Lista de deseos) y, para deseos, "Prioridad" (Media por
  defecto). En deseos **se ocultan precio y fecha de compra** (no hay compra todavía) y se envían como `null`;
  se piden después en "¡Lo compré!". `/wishlist?new=1` abre el modal con "Lista de deseos" preseleccionada.
- El detalle muestra la lista y la prioridad; "volver" y "borrar" llevan a la lista correcta.
- En el perfil, la tarjeta de Discogs permite también **importar la lista de deseos** (`DiscogsImportDialog`
  con `kind="collection" | "wantlist"`). Al importar la colección se avisa de cuántos deseos pasarán a ella.

## Estadísticas

`/stats` consume `GET /api/stats` (clave de caché `["stats"]`, que se invalida al crear, editar, borrar,
comprar o importar). Muestra tarjetas de resumen, barras por género, formato y década, compras por año
(tabla Año/Discos/Gasto) y los artistas más frecuentes.
Los gráficos usan **Recharts 3** (compatible con React 19) mediante `src/components/ui/chart.tsx` de shadcn
(`npx shadcn@latest add chart`); las barras usan el color de acento del tema (`--primary`), que cambia
en modo oscuro. La página se carga de forma perezosa: Recharts (~360 kB) va en su propio chunk y no
engorda el principal. Si el CLI de shadcn pide sobrescribir `card.tsx`, responde que no.

## Autenticación

La API usa una cookie HttpOnly (`ProyectoDisco.Auth`); el frontend nunca ve el token. Como en
desarrollo `/api` pasa por el proxy de Vite, la cookie es de mismo origen (sin CORS).

- **Sesión**: `useCurrentUser()` consulta `GET /api/auth/me` (clave `["auth","me"]`); un 401 se
  traduce a `null` ("anónimo"). `useLogin`, `useRegister` (registra y entra), `useLogout`,
  `useForgotPassword`, `useResetPassword` y `useChangePassword` están en `features/auth/api/auth.ts`.
- **Rutas públicas**: `/login`, `/register` (redirigen a `/` si ya hay sesión), `/forgot-password`
  y `/reset-password?email=...&code=...`. **Protegidas**: todas las demás (`/`, `/discs/*`,
  `/profile`), detrás de `RequireAuth`, que redirige a `/login?returnTo=<ruta>`. Tras entrar se
  vuelve a `returnTo` solo si es una ruta interna.
- **401 global**: `providers.tsx` usa `QueryCache`/`MutationCache` con `onError`; ante un 401 fuera
  de páginas públicas pone `me` a `null` y el guard redirige. Los errores 4xx no se reintentan.
- **Limpieza al cerrar (y al iniciar) sesión**: se vacía la caché de TanStack Query y se borra la
  cachés de la PWA `api-discs` y `api-stats` (`caches.delete`), para que otro usuario del mismo navegador no vea
  discos ajenos sin conexión.
- **Errores**: `ApiError` conserva `status`, `fieldErrors` y `code` (extensión del ProblemDetails,
  p. ej. `discogs_not_connected`). Los errores de Identity ("PasswordTooShort"…) se traducen en
  `features/auth/schemas.ts`.
- **Modo sin conexión**: `/api/auth/me` no se cachea, así que sin red no se podría saber quién eres.
  Al obtener `me` con éxito se guarda el email en `localStorage` (`pd.lastUser`); si después el fetch
  falla por red (`TypeError`) y existe ese valor, `useCurrentUser` devuelve ese usuario con
  `offline: true` (no verificado: solo deja ver la app y la colección cacheada) y la cabecera muestra
  "Sin conexión". Sin `pd.lastUser`, el error lleva a /login. Se borra al cerrar sesión o ante un 401.
- **Discogs en el perfil**: `DiscogsConnectionCard` usa `GET/DELETE /api/discogs/connection` y
  `POST /api/discogs/connect` (devuelve `authorizeUrl` y el navegador va a Discogs). Al volver, el backend
  redirige a `/profile?discogs=connected|error&reason=...`; `ProfilePage` muestra un toast, refresca la
  conexión y limpia esos parámetros. Desconectar conserva los discos importados. Vincular e importar
  desde Discogs es opcional y **solo está en la tarjeta del perfil** (la lista no tiene botón de importar).
  La búsqueda del autocompletar (`/api/metadata`) usa las credenciales de la app y no necesita vincular.
- **Alta de disco en modal**: `DiscCreateDialog` (sobre `DiscForm`) se abre con `/?new=1`; el botón
  "Añadir disco" de la cabecera lleva ahí desde cualquier página (conserva los filtros si ya estás en `/`).
  Atrás lo cierra; al cerrar se quita el parámetro. Si hay cambios sin guardar pide confirmación.
  `/discs/new` redirige a `/?new=1`. La edición sigue siendo página (`/discs/:id/edit`).
- **Recuperar contraseña**: aún no se envían correos; en desarrollo el enlace aparece en el log de la API.

## PWA

La app es instalable y funciona parcialmente sin conexión (`vite-plugin-pwa`, configurado en `vite.config.ts`).

- **Probarla**: el service worker solo existe en build, no en `npm run dev`.
  `npm run build && npm run preview -- --port 4173` y abrir `http://localhost:4173`.
  En DevTools > Application se ven el manifest, el service worker y las cachés (`api-discs`, `api-stats`, `covers`).
- **Qué cachea**: los assets de la app (precache), `/api/discs` y `/api/stats` (red primero, con 3 s de espera; permiten ver la colección y las estadísticas sin conexión) y las portadas de coverartarchive.org / archive.org (caché primero, 30 días). `/api/metadata`, `/api/discogs` y `/api/auth` no se cachean.
- **Actualizaciones**: con `registerType: "prompt"`, al haber versión nueva aparece un aviso "Hay una nueva versión" con el botón "Actualizar" (`src/components/pwa/PwaUpdatePrompt.tsx`).
- **Instalar en el móvil**: el navegador solo ofrece instalar si la página se sirve por **HTTPS** (o `localhost`). Con la IP de la red local por HTTP no funciona; hay que desplegarla con HTTPS o usar un túnel.
- **Regenerar iconos**: editar `public/pwa-icon.svg` y ejecutar `npm run generate-pwa-assets` (config en `pwa-assets.config.ts`). Los PNG de `public/` se versionan; no se generan en el build.
## Ruta base y despliegue en subruta

La app puede servirse en la raíz (`https://dominio/`) o bajo una subruta (`https://chobos.es/aldo/`).
La ruta base se fija **en tiempo de build** con la variable `VITE_BASE_PATH` (por defecto `/`):

```powershell
$env:VITE_BASE_PATH='/aldo/'; npm run build; Remove-Item Env:VITE_BASE_PATH
```

Qué cambia con la base:
- `vite.config.ts` normaliza el valor (barra inicial y final) y lo pasa a `base`: Vite antepone ese prefijo a los assets del HTML (`/aldo/assets/...`, favicon, manifest). En código está disponible como `import.meta.env.BASE_URL` (acaba siempre en `/`).
- `src/lib/base-path.ts` exporta `BASE_PATH` (la base sin barra final: `""` o `"/aldo"`). Lo usan el router (`basename`) y el cliente de la API (`baseUrl`, de modo que `/api/...` pasa a `/aldo/api/...`, mismo origen).
- Las rutas internas (`<Link to="/login">`, `navigate("/")`, `returnTo`) siguen siendo relativas a la raíz: el router añade y quita la base. Fuera del router, `appPathname()` quita la base de `window.location.pathname`.
- PWA: el manifest usa `scope`, `start_url` e `id` = base; el service worker se registra en `${base}sw.js` con ámbito `${base}`; `navigateFallback` es `${base}index.html` y `${base}api/` queda excluido; las reglas de caché de `/api/discs` y `/api/stats` usan el prefijo.
- Los nombres de Cache Storage y las claves de localStorage llevan el prefijo `proyecto-disco` (son por origen y el dominio puede alojar otras apps). Las claves antiguas se leen como respaldo y el logout borra también las cachés antiguas (`api-discs`, `api-stats`).
- El servidor web debe devolver `index.html` para cualquier ruta bajo la base que no sea un archivo (fallback de SPA) y reenviar `${base}api/` al backend.

En desarrollo (`npm run dev`) la base es `/` y el proxy de `/api` sigue como siempre.

Probar el build con subruta en local (sin API detrás):

```powershell
$env:VITE_BASE_PATH='/aldo/'; npm run build; Remove-Item Env:VITE_BASE_PATH
npx vite preview --base /aldo/ --port 5174 --strictPort
```

y abrir `http://localhost:5174/aldo/`.

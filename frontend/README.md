# Proyecto Disco - frontend

React + TypeScript + Vite, Tailwind CSS v4, shadcn/ui (base-ui), React Router, TanStack Query,
React Hook Form + Zod y un cliente HTTP tipado (openapi-fetch).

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
      components/  DiscCover, DiscCard, DiscForm, DiscCreateDialog (alta en modal), FilterSelect, DiscogsImportDialog (importar; solo se usa desde el perfil)
      pages/       lista (con el modal de alta), detalle y editar (carga perezosa desde el router)
      labels.ts    etiquetas en español y formateo de precio/fecha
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
  caché de la PWA `api-discs` (`caches.delete`), para que otro usuario del mismo navegador no vea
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
  En DevTools > Application se ven el manifest, el service worker y las cachés (`api-discs`, `covers`).
- **Qué cachea**: los assets de la app (precache), `/api/discs` (red primero, con 3 s de espera; permite ver la colección sin conexión) y las portadas de coverartarchive.org / archive.org (caché primero, 30 días). `/api/metadata`, `/api/discogs` y `/api/auth` no se cachean.
- **Actualizaciones**: con `registerType: "prompt"`, al haber versión nueva aparece un aviso "Hay una nueva versión" con el botón "Actualizar" (`src/components/pwa/PwaUpdatePrompt.tsx`).
- **Instalar en el móvil**: el navegador solo ofrece instalar si la página se sirve por **HTTPS** (o `localhost`). Con la IP de la red local por HTTP no funciona; hay que desplegarla con HTTPS o usar un túnel.
- **Regenerar iconos**: editar `public/pwa-icon.svg` y ejecutar `npm run generate-pwa-assets` (config en `pwa-assets.config.ts`). Los PNG de `public/` se versionan; no se generan en el build.
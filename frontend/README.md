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
      components/  DiscCover, DiscCard, DiscForm, FilterSelect, DiscogsImportDialog (importar colección)
      pages/       lista, detalle, crear y editar (carga perezosa desde el router)
      labels.ts    etiquetas en español y formateo de precio/fecha
    metadata/      MetadataSearch (autocompletar desde Discogs)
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

## PWA

La app es instalable y funciona parcialmente sin conexión (`vite-plugin-pwa`, configurado en `vite.config.ts`).

- **Probarla**: el service worker solo existe en build, no en `npm run dev`.
  `npm run build && npm run preview -- --port 4173` y abrir `http://localhost:4173`.
  En DevTools > Application se ven el manifest, el service worker y las cachés (`api-discs`, `covers`).
- **Qué cachea**: los assets de la app (precache), `/api/discs` (red primero, con 3 s de espera; permite ver la colección sin conexión) y las portadas de coverartarchive.org / archive.org (caché primero, 30 días). `/api/metadata` no se cachea.
- **Actualizaciones**: con `registerType: "prompt"`, al haber versión nueva aparece un aviso "Hay una nueva versión" con el botón "Actualizar" (`src/components/pwa/PwaUpdatePrompt.tsx`).
- **Instalar en el móvil**: el navegador solo ofrece instalar si la página se sirve por **HTTPS** (o `localhost`). Con la IP de la red local por HTTP no funciona; hay que desplegarla con HTTPS o usar un túnel.
- **Regenerar iconos**: editar `public/pwa-icon.svg` y ejecutar `npm run generate-pwa-assets` (config en `pwa-assets.config.ts`). Los PNG de `public/` se versionan; no se generan en el build.
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // loadEnv lee los .env; el prefijo '' permite leer variables sin prefijo VITE_.
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget =
    process.env.VITE_API_PROXY_TARGET ?? env.VITE_API_PROXY_TARGET ?? 'http://localhost:5148'

  // Ruta base de la app (p. ej. "/aldo/"), fijada en tiempo de build con VITE_BASE_PATH.
  // `base` de Vite es el prefijo con el que se escriben las URL de los assets (JS, CSS, iconos)
  // en el HTML generado: con base "/aldo/" el HTML pide "/aldo/assets/index-xxx.js".
  // En código, Vite expone ese valor como `import.meta.env.BASE_URL` (siempre con barra final).
  // Se normaliza: barra inicial y final obligatorias; por defecto "/" (raíz, también en dev).
  const rawBase = (process.env.VITE_BASE_PATH ?? env.VITE_BASE_PATH ?? '/').trim()
  const trimmed = rawBase.replace(/^\/+|\/+$/g, '')
  const base = trimmed ? `/${trimmed}/` : '/'

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // "prompt": el service worker nuevo espera a que el usuario acepte (ver PwaUpdatePrompt).
        registerType: 'prompt',
        includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
        manifest: {
          name: 'Proyecto Disco',
          short_name: 'Discos',
          description: 'Gestiona tu colección de discos.',
          lang: 'es',
          // scope y start_url = base: el navegador solo trata como "de la app" las URL bajo esa
          // ruta (importante si en el mismo dominio hay otras apps).
          scope: base,
          start_url: base,
          id: base,
          display: 'standalone',
          theme_color: '#f4f1ea',
          background_color: '#f4f1ea',
          icons: [
            { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Precache de los assets de la app (JS, CSS, HTML, iconos, fuentes).
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          // Las rutas de la SPA devuelven index.html, salvo /api (que debe ir a la red).
          navigateFallback: `${base}index.html`,
          navigateFallbackDenylist: [new RegExp(`^${base}api/`)],
          runtimeCaching: [
            {
              // Colección: red primero (datos frescos); si tarda más de 3 s o no hay red, usa la caché.
              urlPattern: ({ url }) => url.pathname.startsWith(`${base}api/discs`),
              handler: 'NetworkFirst',
              options: {
                // Prefijo propio en los nombres: Cache Storage es por origen y en el mismo dominio
                // puede haber otras apps.
                cacheName: 'proyecto-disco-api-discs',
                networkTimeoutSeconds: 3,
                expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              // Estadísticas: igual que la colección (red primero y, sin red, la última copia).
              urlPattern: ({ url }) => url.pathname.startsWith(`${base}api/stats`),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'proyecto-disco-api-stats',
                networkTimeoutSeconds: 3,
                expiration: { maxEntries: 5, maxAgeSeconds: 60 * 60 * 24 * 7 },
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              // Portadas externas: caché primero (no cambian). Estado 0 = respuestas "opaque" (sin CORS).
              // i.discogs.com: portadas de Discogs (autocompletar e importación).
              // coverartarchive.org / *.archive.org: portadas de MusicBrainz (discos añadidos antes).
              urlPattern: ({ url }) =>
                url.hostname === 'i.discogs.com' ||
                url.hostname === 'coverartarchive.org' ||
                url.hostname.endsWith('.archive.org'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'proyecto-disco-covers',
                // 500 portadas: la colección importada ya tiene ~175 y hay margen para crecer.
                expiration: {
                  maxEntries: 500,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                  // Los navegadores cuentan cada respuesta "opaque" como varios MB de cuota.
                  // Si el almacenamiento se llena, se vacía esta caché en vez de fallar.
                  purgeOnQuotaError: true,
                },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // Ni /api/metadata, ni /api/discogs, ni /api/auth se cachean a propósito: no hay regla para
            // ellos. Son datos de sesión o de terceros (estado de la vinculación, login) que no deben
            // servirse obsoletos ni quedar guardados en el dispositivo. Solo /api/discs y /api/stats van a caché.
            // (El modo sin conexión de la sesión se resuelve en el cliente, ver useCurrentUser.)
          ],
        },
        // Solo en build/preview: en desarrollo el service worker estorba.
        devOptions: { enabled: false },
      }),
    ],
    resolve: {
      // Alias '@/' -> 'src/' (debe coincidir con tsconfig "paths").
      alias: { '@': path.resolve(import.meta.dirname, 'src') },
    },
    build: {
      rolldownOptions: {
        output: {
          // Separa las librerías grandes en chunks propios: se cachean aparte y el chunk
          // principal queda por debajo de 500 kB.
          codeSplitting: {
            groups: [
              { name: 'react-vendor', test: /node_modules[\/](react|react-dom|scheduler)[\/]/, priority: 20 },
              { name: 'router-vendor', test: /node_modules[\/](react-router|@remix-run)[\/]/, priority: 10 },
            ],
          },
        },
      },
    },
    server: {
      port: 5173,
      // Las peticiones a /api se reenvían al backend: evita CORS en desarrollo.
      proxy: { '/api': { target: apiTarget, changeOrigin: true } },
    },
  }
})

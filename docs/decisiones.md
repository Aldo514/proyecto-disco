# Contexto y registro de decisiones

Documento vivo. La primera parte resume **dónde estamos**. La segunda registra **cada decisión**, de la más reciente a la más antigua, con su fecha y su motivo.

Las decisiones importantes que tienen alternativas que merece la pena explicar llevan además un ADR completo en [`adr/`](adr/). Aquí aparecen enlazadas.

---

## Contexto actual

*Última actualización: 2026-12-06 (fase 4: despliegue en el servidor del amigo)*

- **Qué es:** app web (PWA) para gestionar mi colección de discos, usable en escritorio y móvil.
- **Para qué:** proyecto personal para modernizar mi perfil (vengo de JavaScript, .NET y SQL Server).
- **Cómo trabajamos:** Claude escribe el código y yo lo reviso. Las tareas grandes se reparten con la habilidad `orquestar`: Claude planea y revisa, el agente Explore (Haiku) investiga y el agente Coder (Sonnet) programa.
- **Estado:**
  - ✅ Entorno: Git, GitHub, .NET 10, Node y PostgreSQL 17.
  - ✅ Backend: CRUD de discos con búsqueda, filtros y paginación; autocompletar e importación desde Discogs.
  - ✅ Frontend: React con lista, detalle, formulario y autocompletar. Es una PWA instalable.
  - ✅ Usuarios: registro, login y perfil; cada usuario ve solo sus discos y puede vincular su cuenta de Discogs (OAuth).
  - ✅ Lista de deseos (con importación de la *wantlist* de Discogs) y estadísticas.
  - ✅ CI con GitHub Actions; imagen Docker multi-arquitectura (se publica en GHCR al fusionar en `main`).
  - ⏳ En curso: despliegue en `https://chobos.es/aldo/`, en el VPS de un amigo con Nginx Proxy Manager y un PostgreSQL 15 compartido. Después: tests.
- **Repositorio:** https://github.com/Aldo514/proyecto-disco

---

## Registro

| Fecha | Decisión | Motivo | Más info |
|---|---|---|---|
| 2026-12-07 | El **alta de discos solo se hace eligiendo una edición en el buscador de Discogs**: se guarda su `DiscogsReleaseId` (la API lo exige en POST y no deja cambiarlo en PUT) y título, artista, año, género, sello y formato quedan de solo lectura. No hay alta manual de discos que no estén en Discogs | Datos fiables y la edición exacta, para que la sincronización reconozca el disco; sin alta manual tampoco hay que alojar portadas propias en el servidor. Decisión del autor. Columna ya existente: sin migración | — |
| 2026-12-07 | Al **editar** un disco de Discogs esos campos siguen editables, pero se avisa de que cambiarlos puede impedir reconocerlo al sincronizar | Permitir corregir sin bloquear, dejando claro el riesgo | — |
| 2026-12-07 | Al **importar la colección**, un disco creado a mano que coincide (primero por `DiscogsReleaseId`, después por título y artista normalizados: sin tildes, signos ni sufijos como "(2)") **se vincula** con su ejemplar de Discogs en vez de contarse como "posible duplicado". Solo se rellenan sus campos vacíos (portada, año, género, sello); lo que escribió el usuario manda | Evitar duplicados y que el disco manual quede enlazado (canciones, vídeos) | — |
| 2026-12-07 | **30 discos por página** (antes 24) y rejilla de portadas de 2 / 3 / 5 columnas (se quita el paso de 4) | 30 es múltiplo de 2, 3 y 5, así que la última fila de cada página siempre se llena; con 24 y 5 columnas quedaba un hueco. Elegido por el autor | — |
| 2026-12-07 | Nuevos órdenes: **precio más alto / más bajo** y **recientes / antiguos** (por fecha de alta en la app); los discos sin precio van siempre al final | Petición del autor; se usa la fecha de alta y no la de compra porque esta es opcional | — |
| 2026-12-06 | Botón **▶ por canción** en la ficha: abre en pestaña nueva el vídeo de YouTube que Discogs enlaza a esa canción (emparejado por título normalizado y por palabras completas; solo hosts de YouTube) o, si no hay, la búsqueda de YouTube "artista + canción". No se guarda nada: va en la misma caché de 12 h en memoria del tracklist | Opción mixta elegida por el autor: el vídeo exacto cuando existe y siempre algo que escuchar. Limitación conocida: "X" y "X (Instrumental)" encajan igual con un vídeo de "X" | — |
| 2026-12-06 | Rediseño **"keygen minimalista"**: modo claro "papel" (`#f4f1ea`, naranja `#e94e1b`, amarillo, azul y negro) con *copper bars* animadas en la cabecera; modo oscuro "fósforo ámbar" (`#ffb000` sobre `#0b0b0a`). Esquinas rectas, sin sombras ni degradados, logo en bloques ASCII, pestañas entre corchetes, buscador tipo *prompt* y una marquesina inferior con artistas y títulos **al azar de la colección** (`GET /api/discs/marquee`, `ORDER BY random()`; si no hay discos, no se muestra) | Elegido por el autor entre varias maquetas (mezcla de la opción "demoscene clara" y la "NFO / terminal") | — |
| 2026-12-06 | Tipografía **JetBrains Mono** en toda la app y **VT323** para el logo, empaquetadas con `@fontsource` (se quita Inter) | Estética de terminal; empaquetadas y no desde Google Fonts para que la PWA funcione sin conexión | — |
| 2026-12-06 | Dos vistas de la colección: **portadas** (por defecto; al pasar el ratón, un velo claro con los datos del disco "tecleados" como en un terminal) y **lista** tipo NFO; la elegida va en la URL (`view=list`) y se recuerda en `localStorage` | Portadas para ver la colección y lista para buscar rápido; en la URL para poder compartirla | — |
| 2026-12-06 | **Atajos de teclado** con un hook propio (`useHotkey`), sin librería: `/` buscar, `n` nuevo, `←/→` páginas, `v` vista, `c/d/e/p` secciones. Se ignoran al escribir en un campo o con un diálogo abierto. No se anuncian en la interfaz | Pocos atajos y sencillos: no compensa una dependencia |
| 2026-12-06 | Ficha del disco con **ficha NFO**, **canciones** de Discogs, **datos curiosos**, **más del mismo artista** y **navegación anterior/siguiente** (flechas y `Esc`) que respeta los filtros y el orden de la lista (se pasan en el `state` de React Router, no en la URL) | Dar vida a la ficha. Descartados por el autor: el vinilo que sale de la funda y teñir la página con el color de la portada | — |
| 2026-12-06 | Esos datos extra son de **solo lectura y no se guardan en la base de datos**: se calculan al vuelo (`/related`, `/neighbors`) o se piden a Discogs (`/tracklist`) y se cachean **12 h en memoria** del servidor | Decisión del autor: solo mostrarlos. La caché evita repetir la misma consulta a Discogs (límite de peticiones) y desaparece al reiniciar | `backend/.../Discs/DiscDetailEndpoints.cs` |
| 2026-12-06 | Paginación en **bloques fijos de 4 páginas** (`1 2 3 4 … 21`, luego `1 … 5 6 7 8 … 21`) | Petición del autor: avanzar de 4 en 4 | `frontend/src/lib/pagination.ts` | `frontend/src/lib/use-hotkey.ts` |
| 2026-12-06 | Animaciones con `canvas` y CSS (sin librería), que respetan `prefers-reduced-motion` y se pausan con la pestaña oculta | Accesibilidad y consumo de batería | — |
| 2026-12-06 | La app se une a la red Docker del proxy del amigo (**Nginx Proxy Manager**, red `iot_red_global`, configurable con `PROXY_NETWORK`) y NPM reenvía `/aldo/` a `proyecto-disco-app:8080`; sin puertos publicados. Se confía en las cabeceras `X-Forwarded-*` de toda la subred (172.18.0.0/16) | El proxy está dentro de un contenedor, así que no puede llegar a `127.0.0.1:5080`; la IP del contenedor del proxy puede cambiar | `docs/despliegue.md` |
| 2026-12-06 | Base de datos: el **PostgreSQL 15 compartido** del amigo (`postgres_db`), con base y rol `proyecto_disco` propios, en vez de un contenedor PostgreSQL 17 nuestro. La prueba de humo de CI usa `postgres:15-alpine` | Decisión del autor: misma versión y mismo servidor que el resto de servicios del amigo, y menos RAM. Contrapartida: la colección local (17) se migra con un volcado de solo datos | `docs/despliegue.md` |
| 2026-12-06 | El despliegue entra por SSH con una clave **restringida** (`command="/srv/aldo/deploy.sh"`) que solo puede ejecutar ese script, y borra únicamente nuestras imágenes antiguas | Un usuario del grupo `docker` equivale a root en el servidor del amigo; si la clave se filtrara, solo serviría para redesplegar la app | `deploy/deploy.sh` |
| 2026-12-05 | Despliegue continuo: al fusionar en `main`, GitHub Actions sube la imagen a GHCR y, por SSH, el servidor descarga la nueva versión y reinicia (`docker compose pull && up -d`). En cada PR se construye la imagen y se hace una prueba de humo | Desplegar sin pasos manuales y detectar fallos antes de fusionar | `docs/despliegue.md` |
| 2026-12-05 | Imagen base `aspnet:10.0-alpine` (no *chiseled*), compilación multi-arquitectura sin emulación (`--platform=$BUILDPLATFORM` + `-a $TARGETARCH`), despliegue con `ssh` nativo (sin actions de terceros) y job `deploy` activado con la variable `DEPLOY_ENABLED` | Alpine trae `wget` para el healthcheck y pesa ~100 MB; QEMU solo se usa donde hace falta; el `ssh` del runner basta y reduce dependencias; `secrets` no se puede leer en el `if` de un job pero `vars` sí | `Dockerfile`, `.github/workflows/` |
| 2026-12-05 | Imagen en **GitHub Container Registry** (GHCR), compilada para **x86 y ARM** | Gratis para repositorios públicos; no sabemos la arquitectura del servidor y así vale para las dos. La imagen no contiene secretos | — |
| 2026-12-05 | Despliegue con **Docker Compose** en el servidor del amigo: contenedor de la app + PostgreSQL 17 propio, en `/srv/aldo`, con la app escuchando solo en `127.0.0.1:5080` (*sustituido el 2026-12-06: red de Nginx Proxy Manager y PostgreSQL 15 compartido*) | Preferencia del amigo; todo queda aislado de sus otras apps. El "sin Docker" del proyecto solo aplica al PC del autor | `deploy/` |
| 2026-12-05 | Publicación *framework-dependent* con `scripts/publish.ps1` (compila el frontend con la ruta base y lo copia a `wwwroot`). El servidor necesitará el runtime de ASP.NET Core 10, salvo que usemos Docker | Paquete más pequeño; se decidirá Docker o systemd cuando responda el amigo | `scripts/publish.ps1` |
| 2026-12-05 | En producción, OpenAPI, Scalar y `/api/dev/*` no existen. Hay `GET /api/health` para comprobar que la app y la BD responden | No exponer la documentación ni herramientas de prueba; poder vigilar el despliegue | `backend/README.md` |
| 2026-12-05 | Sin redirección a HTTPS ni HSTS en la app: lo hacen Cloudflare y nginx | HSTS afectaría a todo `chobos.es`, que comparte otras apps del amigo | `backend/README.md` |
| 2026-12-05 | Cabeceras de proxy (`X-Forwarded-*` y la IP real de `CF-Connecting-IP`), aceptadas **solo** si vienen de proxies conocidos (loopback por defecto) | El límite de intentos del login necesita la IP real del visitante; confiar en cualquiera permitiría falsificarla | `Program.cs` |
| 2026-12-05 | La cookie de sesión usa `Path=/aldo`; las cachés de la PWA y las claves de `localStorage` llevan el prefijo `proyecto-disco` | El dominio se comparte con otras apps: así no se mezclan sus datos | — |
| 2026-12-05 | En producción la **API sirve el frontend compilado** (un solo proceso y un solo origen) y aplica las migraciones al arrancar | La cookie de sesión funciona sin CORS, como con el proxy de Vite en desarrollo; desplegar es copiar una carpeta y reiniciar | `backend/README.md` |
| 2026-12-05 | La app admite una **ruta base** configurable (`/aldo/` o `/`): `VITE_BASE_PATH` al compilar el frontend y `App:PathBase` en la API | El servidor del amigo da una subruta (`https://chobos.es/aldo/`) y no un subdominio; así sirve también para otro hosting en la raíz | — |
| 2026-12-05 | Primera opción de despliegue: **servidor Hetzner de un amigo** (Cloudflare → nginx → app). Si no es viable, se buscará un hosting gratuito | Sin coste y con un servidor siempre encendido | — |
| 2026-12-03 | Paginación **numérica** en la colección y en los deseos: primera y última página, la actual con sus vecinas y "…" en los huecos (`1 2 3 … 12`), con botones Anterior/Siguiente | Decisión del autor: saltar directamente a una página | — |
| 2026-12-03 | Se quita el gráfico de compras de los últimos 24 meses; se mantiene el resumen de compras por año | Decisión del autor: no aportaba información útil | — |
| 2026-12-03 | En los deseos, el formulario oculta el precio y la fecha de compra: se piden al pulsar "¡Lo compré!" | Un deseo todavía no se ha comprado | — |
| 2026-12-03 | Navegación entre Colección, Deseos y Estadísticas: enlaces en la cabecera en escritorio y **barra inferior fija** en móvil | En móvil no caben en la cabecera; la barra inferior es el patrón habitual de las apps | `AppLayout.tsx` |
| 2026-12-03 | Las estadísticas también se guardan en la caché de la PWA (`api-stats`, NetworkFirst) y se borran al cerrar sesión | Consultarlas sin conexión, igual que la colección | `frontend/vite.config.ts` |
| 2026-12-03 | Las estadísticas se calculan en la BD (`GroupBy` traducido a SQL). En memoria solo se agrupa "Otros" y se rellenan los meses sin compras | No cargar toda la colección para contar | `Stats/StatsEndpoints.cs` |
| 2026-12-03 | Al importar la colección de Discogs, un disco que ya estaba en la lista de deseos **pasa a la colección** en vez de duplicarse. Al importar la *wantlist* se omiten los discos que ya tienes (en la colección o en deseos) | Sin duplicados y reflejando que el deseo se cumplió | `backend/README.md` |
| 2026-12-03 | El listado devuelve por defecto solo la colección (`status=Owned`); los deseos se piden con `status=Wanted` | Que la colección no mezcle los deseos | — |
| 2026-12-03 | Gráficos con **shadcn charts** (componente `Chart`, basado en Recharts) | Decisión del autor: mismo estilo que el resto de la app, colores del tema claro/oscuro y tooltips | — |
| 2026-12-03 | Estadísticas: resumen en cifras, reparto por género, formato y década, compras y gasto por año y artistas más repetidos | Decisión del autor | — |
| 2026-12-03 | Lista de deseos con **prioridad** (alta, media o baja) e **importación de la *wantlist* de Discogs** con la cuenta vinculada | Decisión del autor | — |
| 2026-12-03 | La lista de deseos es un **estado del disco** (`Owned` o `Wanted`), no una tabla aparte. "¡Lo compré!" pasa el disco a la colección | Decisión del autor: reutiliza el formulario, el autocompletar y los filtros sin duplicar código | — |
| 2026-12-03 | Despliegue de prueba **solo con servicios gratuitos**, aunque sea más lento (por ejemplo, la API tarda en despertar). Se elegirá el hosting más adelante | Decisión del autor: es un proyecto personal y de entretenimiento | — |
| 2026-12-03 | Antes de desplegar se termina la fase 3 (lista de deseos y estadísticas). Mientras tanto, el autor prueba la experiencia de usuario con una cuenta de prueba | Decisión del autor | `roadmap.md` |
| 2026-12-03 | "Añadir disco" abre un **modal** amplio sobre la colección (estado en la URL: `/?new=1`) en vez de ir a otra página. La edición sigue siendo una página | Decisión del autor: no perder de vista la colección al registrar un disco. Al estar en la URL, el botón Atrás cierra el modal | — |
| 2026-12-03 | Vincular Discogs e importar la colección solo se hace desde el **perfil** | Decisión del autor: es opcional y no debe ocupar espacio en la pantalla principal | — |
| 2026-12-03 | Sin conexión, la app recuerda el último usuario (`pd.lastUser` en `localStorage`) para seguir mostrando la colección guardada en caché. Se borra al cerrar sesión o al recibir un 401 | Sin conexión no se puede comprobar la sesión; sin esto, la PWA mandaría a `/login` y no se vería nada | `frontend/README.md` |
| 2026-12-03 | Al iniciar y al cerrar sesión se vacían la caché de React Query y la de la PWA (`api-discs`) | Que otra persona que use el mismo navegador no vea discos ajenos sin conexión | `features/auth/api/auth.ts` |
| 2026-12-03 | `/api/auth/me` solo devuelve el email. El estado de Discogs se consulta en `/api/discogs/connection` | Que la autenticación no dependa de Discogs | — |
| 2026-12-03 | Los tokens OAuth de cada usuario se guardan **cifrados** con Data Protection en la tabla `DiscogsAccounts`. El secreto temporal del primer paso solo vive 15 minutos en la memoria del servidor | Son credenciales de terceros: si alguien lee la BD, no puede usarlas. Además, nunca pasan por el navegador | `backend/README.md` |
| 2026-12-03 | Discogs por usuario con **OAuth 1.0a** (firma PLAINTEXT sobre HTTPS). La búsqueda usa la *consumer key/secret* de la app y se elimina el token personal global | Cada amigo vincula su propia cuenta sin dar su contraseña; quien no tenga Discogs puede seguir usando la búsqueda | `backend/README.md` |
| 2026-12-03 | Al registrarse, el email se marca como confirmado (**temporal**) y el enlace para restablecer la contraseña se escribe en el log de la API | Aún no se envían correos. Sin email confirmado, Identity no permite restablecer la contraseña. Se quitará cuando haya envío real de correos | `backend/src/ProyectoDisco.Api/Auth/` |
| 2026-12-03 | Los discos que existían antes de crear usuarios (`UserId` vacío) pasan al usuario cuyo email coincide con el user-secret `Owner:Email` | Conservar la colección ya importada sin tener que repetir la importación | `Auth/OrphanDiscsClaimer.cs` |
| 2026-12-03 | Límite de 10 intentos por minuto y por IP en el registro, el login y la recuperación de contraseña, y bloqueo de la cuenta durante 5 minutos tras 5 fallos | Frenar los ataques de fuerza bruta, porque el registro es abierto | `Program.cs` |
| 2026-12-03 | Las claves de Data Protection (cifran la cookie de sesión y los tokens de Discogs) se guardan en PostgreSQL | Las sesiones siguen siendo válidas tras reiniciar la API o desplegarla en otra máquina | `Program.cs` |
| 2026-12-03 | Sesión con **cookie HttpOnly** (no JWT). La API responde 401/403 en vez de redirigir | El frontend y la API comparten origen. JavaScript no puede leer la cookie, así que un ataque XSS no puede robarla | — |
| 2026-12-03 | Cada disco pertenece a un usuario (`UserId`). Pedir un disco de otro usuario devuelve **404** (no 403) | No revelar qué discos existen | `Discs/DiscEndpoints.cs` |
| 2026-12-03 | Endpoint `DELETE /api/dev/test-users` disponible **solo en Development** | Borrar los usuarios de prueba (`@example.com`) que crean las comprobaciones automáticas | `Auth/DevEndpoints.cs` |
| 2026-12-03 | Fase 3 (alcance): usuarios + Discogs por usuario con OAuth. La lista de deseos y las estadísticas quedan para después | Decisión del autor: primero lo necesario para compartir la app con amigos | `roadmap.md` |
| 2026-12-03 | Fase 3: registro **abierto** a cualquiera | Decisión del autor: compartir la app con un enlace. Cada usuario solo ve sus datos; habrá límite de intentos en el login y el registro | — |
| 2026-12-03 | Fase 3: login con **email y contraseña** (ASP.NET Core Identity con cookie) | Decisión del autor: es lo más completo para aprender y no depende de terceros | — |
| 2026-12-03 | Las portadas de Discogs también se guardan en la caché de la PWA (500 portadas como máximo; la caché se vacía si se llena el almacenamiento) | Ver la colección importada sin conexión | `frontend/vite.config.ts` |
| 2026-12-03 | Los discos importados de Discogs entran con estado "Usado" y la fecha en que se añadieron a Discogs | Discogs no da el estado del disco; se puede corregir a mano | — |
| 2026-12-03 | Importación **sincronizable** sin duplicados: se guarda el `DiscogsInstanceId` (índice único) y se omiten los discos que coinciden por título + artista con uno creado a mano | Se puede repetir la importación para traer solo los discos nuevos | `backend/README.md` |
| 2026-12-03 | Antes de importar se muestra una vista previa con los recuentos y hay que confirmar | Importar es una acción masiva sobre la base de datos | — |
| 2026-12-03 | Autocompletar **solo con Discogs** (MusicBrainz se mantiene en el código, desactivado) | Decisión del autor: Discogs trae género, sello y mejores portadas | `Metadata/IMetadataProvider.cs` |
| 2026-12-03 | Token y usuario de Discogs en *user-secrets*; el token solo viaja en la cabecera `Authorization` y nunca se registra en los logs | Es una credencial de la cuenta del autor | `backend/README.md` |
| 2026-12-03 | Llamadas a MusicBrainz con límite de 1 petición/s, reintentos con espera y caché de 1 hora | MusicBrainz responde 503 de forma intermitente si se le llama demasiado | `backend/README.md` |
| 2026-12-03 | Metadatos de **MusicBrainz + Cover Art Archive** detrás de la interfaz `IMetadataProvider`; Discogs queda para más adelante | La búsqueda de Discogs exige un token personal; MusicBrainz es gratis y no necesita clave | — |
| 2026-12-03 | PWA con `vite-plugin-pwa`: el usuario decide cuándo actualizar (`prompt`), la lista se guarda en caché con *NetworkFirst* y las portadas con *CacheFirst* | Consultar la colección sin conexión sin servir datos antiguos cuando hay red | `frontend/README.md` |
| 2026-12-03 | Los filtros, la búsqueda, el orden y la página viven en la URL | Se pueden compartir y guardar, y el botón Atrás funciona | — |
| 2026-12-03 | Listado paginado con `PagedResponse<T>` (`items`, `page`, `pageSize`, `totalCount`, `totalPages`) | No traer toda la colección de golpe cuando crezca | — |
| 2026-12-03 | Números estrictos en JSON y *query params* en camelCase | Tipos de OpenAPI limpios (`number`, no `number \| string`) y nombres coherentes con el resto del JSON | — |
| 2026-12-03 | Tipos del frontend **generados desde OpenAPI** (`openapi-typescript` + `openapi-fetch`) | Si cambia la API, TypeScript avisa en el frontend | `frontend/README.md` |
| 2026-12-03 | TypeScript **6** (no 7) | TypeScript 7 (compilador nativo) aún no expone la API que necesita `openapi-typescript` | `frontend/README.md` |
| 2026-12-03 | Sin CORS: en desarrollo el frontend llama a la API mediante el proxy de Vite (`/api`) | Menos configuración; en producción se servirán desde el mismo dominio | — |
| 2026-12-03 | Frontend: React 19 + Vite 8, Tailwind v4, shadcn/ui (sobre base-ui), React Router 7, TanStack Query, React Hook Form + Zod | Stack moderno y muy demandado; TanStack Query gestiona caché y estados de carga | — |
| 2026-12-03 | Diseño "estantería de discos": portadas protagonistas, acento ámbar y modo claro/oscuro/sistema | Propuesta por defecto aceptada al no indicar otra preferencia | — |
| 2026-12-03 | Este documento centraliza el contexto y todas las decisiones; los ADR quedan para las decisiones grandes | Un único sitio para consultar el estado y el porqué de las cosas sin tener que leer muchos ADR | — |
| 2026-12-03 | Las tareas grandes se hacen con la habilidad `orquestar` y los agentes Explore (Haiku) y Coder (Sonnet) | Separar la planificación y la revisión de la escritura de código; Haiku sale más barato para explorar | `.claude/skills/orquestar/` |
| 2026-12-03 | **Claude escribe el código** y el autor lo revisa | Probar las capacidades de Claude; se aprende revisando y con las explicaciones | `CLAUDE.md` |
| 2026-12-03 | DELETE con `ExecuteDeleteAsync` (sin cargar la entidad) | Una sola consulta SQL; el número de filas borradas indica si existía (404) | — |
| 2026-12-01 | PR pequeños y con un único propósito; se fusionan pronto | Revisión más fácil y `main` siempre funcionando | — |
| 2026-12-01 | Endpoints con `TypedResults` y `Results<...>` | Tipado en tiempo de compilación y OpenAPI documentado automáticamente | — |
| 2026-12-01 | Scalar como interfaz de la API (en lugar de Swagger UI) | Alternativa moderna; desde .NET 9 la plantilla ya no incluye Swagger | — |
| 2026-12-01 | Enums guardados como texto en la base de datos y en JSON | Más legible (`"Vinyl"` en vez de `0`) y no se rompe si se reordena el enum | — |
| 2026-12-01 | Validación integrada de .NET 10 (`AddValidation`) con DataAnnotations y errores *Problem Details* | Viene de serie, sin librerías extra; el formato de error es estándar (RFC 9457) | — |
| 2026-12-01 | DTOs (`DiscRequest`, `DiscResponse`) separados de la entidad `Disc` | No exponer campos internos ni permitir que el cliente fije `Id` o `CreatedAt` | — |
| 2026-12-01 | Minimal APIs organizadas por funcionalidad (`Discs/`) | Menos código repetitivo que los controladores; todo lo de un recurso queda junto | — |
| 2026-12-01 | EF Core **10** (no 11) | EF Core 11 exige .NET 11; nos quedamos en .NET 10, que es LTS | — |
| 2026-12-01 | Usuario de base de datos `disco_app`, distinto de `postgres` | Mínimo privilegio: la app no usa el superusuario | `backend/db/` |
| 2026-12-01 | Cadena de conexión en *user-secrets* | Las contraseñas nunca llegan al repositorio | `backend/README.md` |
| 2026-12-01 | Código en inglés; documentación, comentarios y comunicación en español | Estándar del sector para el código; comodidad para la documentación | `CLAUDE.md` |
| 2026-12-01 | Repositorio **público** y correo *noreply* de GitHub en los commits | Sirve de portfolio sin exponer el correo personal | — |
| 2026-12-01 | Monorepo (`frontend/`, `backend/`, `docs/`), ramas `feat/...` + PR y commits convencionales | Flujo de trabajo de equipo real | `CLAUDE.md` |
| 2026-12-01 | PostgreSQL 17 instalado en Windows | Alternativa a Docker para tener la base de datos en local | [ADR 0001](adr/0001-eleccion-del-stack.md) |
| 2026-12-01 | **Sin Docker** | La virtualización está desactivada en la BIOS y no queremos tocarla | [ADR 0001](adr/0001-eleccion-del-stack.md) |
| 2026-12-01 | Stack: React + TypeScript + Vite, ASP.NET Core 10, PostgreSQL, PWA | Aprovechar la experiencia en .NET y SQL y sumar tecnologías muy demandadas | [ADR 0001](adr/0001-eleccion-del-stack.md) |

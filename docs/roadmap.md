# Roadmap

Las tareas concretas de cada fase se gestionan como *issues* en GitHub y en el tablero de GitHub Projects.

## Fase 0: Entorno ✅
- [x] Instalar Git, GitHub CLI, Node.js y .NET 10 SDK
- [x] Configurar Git y GitHub
- [x] Crear el repositorio y la documentación base
- [x] Instalar PostgreSQL
- [x] Crear el proyecto `backend`
- [x] Crear el proyecto `frontend`

## Fase 1: MVP ✅
- [x] Modelo `Disc` (título, artista, año, formato, género, estado, precio, fecha de compra, notas)
- [x] Migración inicial de EF Core
- [x] API REST: listar, obtener por id y crear discos
- [x] API REST: modificar y borrar discos
- [x] Lista, detalle y formulario de alta y edición en React
- [x] Diseño responsive (móvil y escritorio) con modo claro y oscuro

## Fase 2: Mejoras de uso ✅
- [x] Búsqueda, filtros, ordenación y paginación (en la URL, para poder compartirlas)
- [x] Autocompletar datos y portada desde MusicBrainz + Cover Art Archive
- [x] Autocompletar desde Discogs (sustituye a MusicBrainz)
- [x] Importar y sincronizar la colección de Discogs
- [x] PWA instalable en el móvil y colección consultable sin conexión

## Fase 3: Usuarios y extras ✅
- [x] Registro e inicio de sesión; cada usuario ve solo su colección
- [x] Búsqueda en Discogs con las credenciales de la app (sin que el usuario necesite cuenta en Discogs)
- [x] Vincular la cuenta de Discogs de cada usuario (opcional, con OAuth) para importar su colección
- [x] Lista de deseos (con prioridad, "¡Lo compré!" e importación de la *wantlist* de Discogs)
- [x] Estadísticas (gasto, discos por género, formato y década, compras por año y artistas más frecuentes)

## Fase 4: Calidad y despliegue
- [ ] Tests de backend (xUnit) y frontend (Vitest, Playwright)
- [ ] CI con GitHub Actions (en curso: workflows `ci.yml` y `docker.yml` escritos; falta verlos en verde en GitHub)
- [x] Despliegue público en https://chobos.es/aldo/ (Docker en el VPS del amigo, detrás de Nginx Proxy Manager y Cloudflare, con su PostgreSQL 15)
- [ ] Despliegue automático al fusionar en `main` (preparado: `deploy.sh` y clave SSH restringida; falta el usuario en el servidor y los secrets)
- [ ] Migrar la colección local al servidor

# Roadmap

Las tareas concretas de cada fase se gestionan como *issues* en GitHub y en el tablero de GitHub Projects.

## Fase 0: Entorno ✅ en curso
- [x] Instalar Git, GitHub CLI, Node.js y .NET 10 SDK
- [x] Configurar Git y GitHub
- [x] Crear el repositorio y la documentación base
- [ ] Instalar PostgreSQL
- [ ] Crear los proyectos `backend` y `frontend`

## Fase 1: MVP
- [ ] Modelo `Disco` (título, artista, año, formato, género, estado, precio, fecha de compra, notas)
- [ ] API REST con CRUD de discos (ASP.NET Core + EF Core + PostgreSQL)
- [ ] Lista de discos y formulario de alta/edición en React
- [ ] Diseño responsive (móvil y escritorio)

## Fase 2: Mejoras de uso
- [ ] Búsqueda, filtros y ordenación
- [ ] Autocompletar datos y portada desde Discogs o MusicBrainz
- [ ] PWA instalable en el móvil

## Fase 3: Usuarios y extras
- [ ] Registro e inicio de sesión
- [ ] Lista de deseos
- [ ] Estadísticas (gasto, discos por género, formato y año)

## Fase 4: Calidad y despliegue
- [ ] Tests de backend (xUnit) y frontend (Vitest, Playwright)
- [ ] CI con GitHub Actions
- [ ] Despliegue público

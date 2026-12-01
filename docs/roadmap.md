# Roadmap

Las tareas concretas de cada fase se gestionan como *issues* en GitHub y en el tablero de GitHub Projects.

## Fase 0: Entorno (en curso)
- [x] Instalar Git, GitHub CLI, Node.js y .NET 10 SDK
- [x] Configurar Git y GitHub
- [x] Crear el repositorio y la documentación base
- [x] Instalar PostgreSQL
- [x] Crear el proyecto `backend`
- [ ] Crear el proyecto `frontend`

## Fase 1: MVP
- [x] Modelo `Disc` (título, artista, año, formato, género, estado, precio, fecha de compra, notas)
- [x] Migración inicial de EF Core
- [x] API REST: listar, obtener por id y crear discos
- [ ] API REST: modificar y borrar discos (ejercicio)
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

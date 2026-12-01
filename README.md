# 💿 Proyecto Disco

Aplicación web para gestionar mi colección de discos (vinilos, CDs, cassettes…): los que ya tengo y los que voy comprando. Funciona en navegadores de escritorio y móvil, y se puede instalar como app (PWA).

> 🚧 En desarrollo. Proyecto personal de aprendizaje para modernizar mi stack.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React + TypeScript + Vite, Tailwind CSS, shadcn/ui, PWA |
| Backend | ASP.NET Core 10 (Minimal APIs), Entity Framework Core |
| Base de datos | PostgreSQL |
| CI/CD | GitHub Actions |
| Datos externos | API de Discogs / MusicBrainz (metadatos y portadas) |

## Estructura

```
proyecto_disco/
├── frontend/   # App React (pendiente)
├── backend/    # API ASP.NET Core (pendiente)
└── docs/       # Documentación: roadmap, arquitectura y decisiones (ADR)
```

## Requisitos para desarrollo

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) 24+
- [.NET SDK](https://dotnet.microsoft.com/) 10
- [PostgreSQL](https://www.postgresql.org/) 17

## Documentación

- [Roadmap](docs/roadmap.md)
- [Arquitectura](docs/arquitectura.md)
- [Decisiones de arquitectura (ADR)](docs/adr/)

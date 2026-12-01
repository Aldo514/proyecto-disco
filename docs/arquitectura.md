# Arquitectura

## Visión general

```mermaid
flowchart LR
    U[Usuario<br/>móvil / escritorio] --> F[Frontend<br/>React + TS, PWA]
    F -- HTTP/JSON --> A[API<br/>ASP.NET Core 10]
    A -- EF Core --> D[(PostgreSQL)]
    A -- HTTP --> X[Discogs / MusicBrainz]
```

- **Frontend**: aplicación de una sola página (SPA). Se comunica con la API mediante JSON.
- **API**: Minimal APIs de ASP.NET Core. Contiene la lógica de negocio y el acceso a datos con Entity Framework Core (migraciones *code-first*).
- **Base de datos**: PostgreSQL local durante el desarrollo.
- **Servicios externos**: búsqueda de metadatos y portadas de discos.

## Modelo de datos

Los nombres del código y de la base de datos van en inglés (ver `CLAUDE.md`).

```mermaid
erDiagram
    Discs {
        int Id PK
        varchar Title "obligatorio"
        varchar Artist "obligatorio, indexado"
        int Year
        varchar Format "Vinyl, CD, Cassette, Digital, Other"
        varchar Genre
        varchar Condition "New, Used"
        numeric Price "10,2"
        date PurchaseDate
        varchar CoverUrl
        text Notes
        timestamptz CreatedAt
    }
```

## Backend

- **Minimal APIs** organizadas por funcionalidad: cada recurso tiene su carpeta (`Discs/`) con sus endpoints y DTOs.
- **DTOs separados de la entidad**: la API nunca expone directamente las clases de EF Core.
- **Validación** con DataAnnotations y la validación integrada de .NET 10 (`AddValidation`). Los errores siguen el formato *Problem Details* (RFC 9457).
- **Secretos**: la cadena de conexión se guarda en los *user-secrets* durante el desarrollo, nunca en `appsettings.json`.
- **Documentación de la API**: OpenAPI (`/openapi/v1.json`) y la interfaz Scalar (`/scalar`), solo en desarrollo.

Este documento se irá ampliando a medida que avance el proyecto.

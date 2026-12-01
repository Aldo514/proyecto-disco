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

## Modelo de datos inicial (borrador)

```mermaid
erDiagram
    DISCO {
        int Id
        string Titulo
        string Artista
        int Anio
        string Formato "Vinilo, CD, Cassette..."
        string Genero
        string Estado "Nuevo, Usado..."
        decimal Precio
        date FechaCompra
        string PortadaUrl
        string Notas
    }
```

Este documento se irá ampliando a medida que avance el proyecto.

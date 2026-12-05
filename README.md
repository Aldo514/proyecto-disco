# 💿 Proyecto Disco

Aplicación web para gestionar mi colección de discos (vinilos, CDs, cassettes…): los que ya tengo y los que voy comprando. Funciona en navegadores de escritorio y móvil, y se puede instalar como app (PWA).

> 🚧 En desarrollo.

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
├── frontend/   # App React + PWA (ver frontend/README.md)
├── backend/    # API ASP.NET Core (ver backend/README.md)
└── docs/       # Documentación: contexto, decisiones, roadmap y arquitectura
```

## ▶️ Arrancar en local

### Forma rápida (recomendada)
Desde la carpeta del proyecto (`D:\proyecto_disco`), en PowerShell:
```powershell
.\dev.ps1
```
El script [`dev.ps1`](dev.ps1):
- comprueba que PostgreSQL está en marcha;
- abre **dos ventanas**: *"Proyecto Disco - API"* (con `dotnet watch`, que se reinicia sola al cambiar el código) y *"Proyecto Disco - Frontend"* (Vite);
- ejecuta `npm install` si falta;
- abre el navegador cuando todo está listo.

Si algo ya está en marcha, no lo arranca dos veces. Usa `.\dev.ps1 -NoBrowser` si no quieres que abra el navegador.

**Para parar:** cierra esas dos ventanas o pulsa `Ctrl+C` en cada una.

| Qué | Dirección |
|---|---|
| Aplicación | http://localhost:5173 |
| API: documentación y pruebas (Scalar) | http://localhost:5148/scalar |

### Forma manual (lo que hace el script por dentro)
1. API (terminal 1):
   ```powershell
   dotnet run --project backend/src/ProyectoDisco.Api --launch-profile http
   ```
2. Frontend (terminal 2):
   ```powershell
   cd frontend; npm install; npm run dev
   ```
3. Abre http://localhost:5173.

### Preparación (solo la primera vez o en un equipo nuevo)
1. Instala los [requisitos](#requisitos-para-desarrollo).
2. Base de datos y secretos (conexión y Discogs): sigue [backend/README.md](backend/README.md).
3. Si PowerShell bloquea los scripts (`npm` o `dev.ps1`), permítelos solo para tu usuario:
   ```powershell
   Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
   ```

### Problemas habituales
| Síntoma | Solución |
|---|---|
| La web carga, pero no aparecen discos | La API no está en marcha: mira la ventana "Proyecto Disco - API" |
| Error de conexión con la base de datos | Comprueba que el servicio `postgresql-x64-17` está arrancado |
| "Discogs no está configurado" | Falta `Discogs:ConsumerKey` o `Discogs:ConsumerSecret` en los user-secrets (ver backend/README.md) |
| No aparecen mis discos al entrar | Tus discos antiguos solo pasan a tu cuenta si el user-secret `Owner:Email` coincide con el email con el que te registras (ver backend/README.md) |
| El puerto 5148 o 5173 está ocupado | Ya tienes otra instancia abierta: ciérrala o úsala |

## Requisitos para desarrollo

- [Git](https://git-scm.com/)
- [Node.js](https://nodejs.org/) 24+
- [.NET SDK](https://dotnet.microsoft.com/) 10
- [PostgreSQL](https://www.postgresql.org/) 17

## Documentación

- [Contexto y registro de decisiones](docs/decisiones.md)
- [Despliegue en el servidor (Docker + GitHub Actions)](docs/despliegue.md). Alternativa sin Docker: `scripts/publish.ps1` (ver `backend/README.md`)
- [Roadmap](docs/roadmap.md)
- [Arquitectura](docs/arquitectura.md)
- [Decisiones de arquitectura (ADR)](docs/adr/)

# Backend: API de Proyecto Disco

API REST en **ASP.NET Core 10 (Minimal APIs)** con **Entity Framework Core 10** y **PostgreSQL**.

## Estructura

```
backend/
├── ProyectoDisco.slnx              # Solución (nuevo formato .slnx, XML)
├── dotnet-tools.json               # Herramientas locales (dotnet-ef)
├── db/                             # Scripts SQL de preparación
└── src/ProyectoDisco.Api/
    ├── Program.cs                  # Arranque: servicios y pipeline HTTP
    ├── Models/Disc.cs              # Entidad (tabla Discs)
    ├── Data/AppDbContext.cs        # DbContext de EF Core
    ├── Data/Migrations/            # Migraciones generadas por EF Core
    ├── Discs/DiscDtos.cs           # DTOs de entrada y salida + validación
    ├── Discs/DiscEndpoints.cs      # Rutas /api/discs
    ├── Common/PagedResponse.cs     # Respuesta paginada genérica
    ├── Metadata/                   # Autocompletar (IMetadataProvider); MusicBrainz conservado sin registrar
    ├── Discogs/                    # Cliente, autocompletar e importación de la colección de Discogs
    └── ProyectoDisco.Api.http      # Peticiones de prueba (extensión REST Client)
```

## Primera puesta en marcha

Todos los comandos se ejecutan desde la carpeta `backend/`.

**1. Crear la base de datos y el usuario `disco_app`** (te pedirá la contraseña de `postgres`):
```powershell
psql -U postgres -f db/01-crear-base-de-datos.sql
```

**2. Ponerle contraseña a `disco_app`** (elige una nueva y guárdala):
```powershell
psql -U postgres -c "\password disco_app"
```

**3. Guardar la cadena de conexión en los user-secrets.** Se guardan fuera del repositorio, en tu perfil de Windows, así que nunca llegan a GitHub. Sustituye `TU_CONTRASEÑA`:
```powershell
dotnet user-secrets set "ConnectionStrings:Default" "Host=localhost;Port=5432;Database=proyecto_disco;Username=disco_app;Password=TU_CONTRASEÑA" --project src/ProyectoDisco.Api
```

**4. Restaurar las herramientas y aplicar las migraciones** (esto crea la tabla `Discs`):
```powershell
dotnet tool restore
dotnet ef database update --project src/ProyectoDisco.Api
```

**5. Arrancar la API:**
```powershell
dotnet run --project src/ProyectoDisco.Api
```
Después abre **http://localhost:5148/scalar** para ver y probar los endpoints.

## Endpoints

| Método | Ruta | Estado |
|---|---|---|
| GET | `/api/discs` (query: `search`, `format`, `condition`, `genre`, `sort`, `page`, `pageSize`; devuelve `PagedResponse`) | ✅ |
| GET | `/api/discs/genres` (géneros distintos, ordenados) | ✅ |
| GET | `/api/metadata/search?query=` (autocompletar con Discogs; 502 si falla Discogs, 503 si no está configurado) | ✅ |
| GET | `/api/discogs/import/preview` (recuentos de lo que se importaría; no guarda nada) | ✅ |
| POST | `/api/discogs/import` (importa la colección sin duplicar; idempotente) | ✅ |
| GET | `/api/discs/{id}` | ✅ |
| POST | `/api/discs` | ✅ |
| PUT | `/api/discs/{id}` | ✅ |
| DELETE | `/api/discs/{id}` | ✅ |

## Discogs: autocompletar e importación

El autocompletar (`/api/metadata/search`) y la importación de tu colección usan la API de Discogs.

**Configuración** (solo en local, con user-secrets; nunca en archivos del repositorio):

1. En Discogs: *Settings > Developers > Generate new token* (token personal).
2. Guárdalo junto a tu nombre de usuario:

```powershell
dotnet user-secrets set "Discogs:Token" "<tu-token>" --project src/ProyectoDisco.Api
dotnet user-secrets set "Discogs:Username" "<tu-usuario>" --project src/ProyectoDisco.Api
```

Si falta alguno, los endpoints responden 503 ("Discogs no está configurado..."). `Discogs:UserAgent` (por defecto `ProyectoDisco/0.1`) está en `appsettings.json`.

**Límites:** Discogs permite 60 peticiones/min con token. El backend limita a ~1 petición/segundo (`DiscogsRateLimiter`), reintenta ante 429/5xx respetando `Retry-After` y cachea las búsquedas 1 hora.

**Importación:**
- `GET /api/discogs/import/preview`: lee toda la colección (cacheada 10 min) y devuelve `{ username, totalInDiscogs, alreadyImported, possibleDuplicates, toImport, sample }`. No escribe en la BD.
- `POST /api/discogs/import`: importa solo los `toImport` en una transacción y devuelve `{ imported, alreadyImported, skippedAsDuplicates, totalInDiscogs }`. Es idempotente: cada disco importado guarda `DiscogsInstanceId` (índice único), así que repetirlo importa 0.
- Los discos creados a mano con el mismo título y artista que uno de Discogs se cuentan como `possibleDuplicates` y no se importan. Discogs no informa del estado del ejemplar: se guarda como `Used`.
- Errores: 404 si el usuario no existe, 502 si Discogs falla o rechaza el token (por ejemplo, colección privada), 503 si no está configurado.

**Volver a MusicBrainz:** `MusicBrainzProvider` sigue en el código sin registrar. En `Program.cs`, cambia `AddDiscogs(...)` por `builder.Services.AddMusicBrainz(builder.Configuration)` (ver `Metadata/MusicBrainzRegistration.cs`; ojo: `AddDiscogs` también registra la importación, que dejaría de estar disponible).

## MusicBrainz (no registrado actualmente): límite de ritmo, reintentos y caché

La búsqueda de metadatos consulta MusicBrainz, que admite ~1 petición/segundo por IP y devuelve 503 de forma intermitente. Por eso el backend:

- **Limita el ritmo** a 1 petición/segundo en todo el proceso (`MusicBrainzRateLimiter`); las peticiones esperan su turno.
- **Reintenta** hasta 3 veces ante 503/429/errores transitorios (backoff exponencial con jitter desde ~1 s, respeta `Retry-After`; plazo total de 15 s) con `Microsoft.Extensions.Http.Resilience`.
- **Cachea** 1 hora en memoria las respuestas correctas (clave: consulta en minúsculas y sin espacios sobrantes).
- Si tras los reintentos sigue fallando, devuelve 502.

MusicBrainz pide un `User-Agent` con el formato `App/versión ( contacto )`. El valor por defecto es `ProyectoDisco/0.1`; para reducir los 503 puedes configurar uno con tu contacto solo en local (user-secrets, no se sube al repositorio):

```powershell
dotnet user-secrets set "MusicBrainz:UserAgent" "ProyectoDisco/0.1 ( tu-contacto )" --project src/ProyectoDisco.Api
```

## Comandos útiles de EF Core

```powershell
# Crear una migración nueva después de cambiar el modelo
dotnet ef migrations add NombreDelCambio --project src/ProyectoDisco.Api --output-dir Data/Migrations

# Aplicar las migraciones pendientes a la base de datos
dotnet ef database update --project src/ProyectoDisco.Api
```

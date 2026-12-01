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
| GET | `/api/discs` | ✅ |
| GET | `/api/discs/{id}` | ✅ |
| POST | `/api/discs` | ✅ |
| PUT | `/api/discs/{id}` | 🧑‍💻 Ejercicio |
| DELETE | `/api/discs/{id}` | 🧑‍💻 Ejercicio |

## Comandos útiles de EF Core

```powershell
# Crear una migración nueva después de cambiar el modelo
dotnet ef migrations add NombreDelCambio --project src/ProyectoDisco.Api --output-dir Data/Migrations

# Aplicar las migraciones pendientes a la base de datos
dotnet ef database update --project src/ProyectoDisco.Api
```

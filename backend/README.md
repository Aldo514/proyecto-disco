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
    ├── Models/DiscogsAccount.cs    # Cuenta de Discogs vinculada (tokens cifrados)
    ├── Data/AppDbContext.cs        # DbContext de EF Core
    ├── Data/Migrations/            # Migraciones generadas por EF Core
    ├── Discs/DiscDtos.cs           # DTOs de entrada y salida + validación
    ├── Discs/DiscEndpoints.cs      # Rutas /api/discs (incluye acquire)
    ├── Stats/                      # GET /api/stats (agregados en SQL)
    ├── Common/PagedResponse.cs     # Respuesta paginada genérica
    ├── Metadata/                   # Autocompletar (IMetadataProvider); MusicBrainz conservado sin registrar
    ├── Auth/                       # Identity: endpoints de sesión, email simulado, reclamo de discos huérfanos
    ├── Discogs/                    # Cliente, OAuth 1.0a, cuentas vinculadas, autocompletar e importación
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

Todas las rutas `/api/discs`, `/api/discogs` y `/api/metadata` **requieren sesión** (401 si no la hay) y cada usuario solo ve sus propios datos.

| Método | Ruta | Estado |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login?useCookies=true`, `/api/auth/forgotPassword`, `/api/auth/resetPassword` (públicas, con límite de intentos) | ✅ |
| POST | `/api/auth/logout` (204; requiere sesión) | ✅ |
| GET | `/api/auth/me` (`{ email }`; requiere sesión) | ✅ |
| GET | `/api/discs` (query: `search`, `format`, `condition`, `genre`, `status` (Owned por defecto | Wanted), `sort` (con `priority` solo para Wanted), `page`, `pageSize`; devuelve `PagedResponse`) | ✅ |
| GET | `/api/discs/genres?status=` (géneros distintos, ordenados; Owned por defecto) | ✅ |
| POST | `/api/discs/{id}/acquire` (pasa un deseo a la colección; ver Lista de deseos) | ✅ |
| GET | `/api/stats` (estadísticas de la colección) | ✅ |
| GET/POST | `/api/discogs/wantlist/preview`, `/api/discogs/wantlist/import` (importar la wantlist de Discogs) | ✅ |
| GET | `/api/metadata/search?query=` (autocompletar con Discogs (credenciales de la app); 502 si falla Discogs, 503 si no está configurado) | ✅ |
| GET/POST/DELETE | `/api/discogs/connection`, `/connect`, `/callback` (vinculación OAuth de la cuenta de Discogs; ver sección Discogs) | ✅ |
| GET | `/api/discogs/import/preview` (recuentos de lo que se importaría; no guarda nada) | ✅ |
| POST | `/api/discogs/import` (importa la colección sin duplicar; idempotente) | ✅ |
| GET | `/api/discs/{id}` | ✅ |
| POST | `/api/discs` | ✅ |
| PUT | `/api/discs/{id}` | ✅ |
| DELETE | `/api/discs/{id}` | ✅ |

## Usuarios y autenticación

Login con **email + contraseña** usando **ASP.NET Core Identity** y una **cookie de sesión**. El registro está abierto y cada usuario solo ve sus discos.

**Endpoints** (`/api/auth`, generados por `MapIdentityApi` salvo `logout` y `me`): `register`, `login`, `refresh`, `confirmEmail`, `resendConfirmationEmail`, `forgotPassword`, `resetPassword`, `manage/info`, `manage/2fa`, más `POST logout` (204) y `GET me` (`{ email }`).

**Cómo funciona la cookie:**
1. `POST /api/auth/login?useCookies=true` con `{ "email": "...", "password": "..." }` devuelve 200 y una cookie `ProyectoDisco.Auth` (HttpOnly, SameSite Lax, 14 días con renovación al usarla). Sin `useCookies=true` devolvería tokens Bearer, que no usamos.
2. El navegador la reenvía sola en cada petición (el frontend va por el mismo origen gracias al proxy de Vite en `/api`).
3. Sin sesión, la API responde **401** (no redirige a ninguna página de login).
4. `POST /api/auth/logout` borra la cookie. En producción irá tras HTTPS (`SecurePolicy = SameAsRequest`).
5. Las claves que cifran la cookie se guardan en la tabla `DataProtectionKeys`, así que las sesiones sobreviven a reinicios.

**Contraseña:** mínimo 8 caracteres, con mayúscula, minúscula y dígito. Tras 5 intentos fallidos la cuenta se bloquea 5 minutos. El email debe ser único.

**Límite de intentos:** `register`, `login`, `forgotPassword` y `resetPassword` admiten 10 peticiones por minuto y por IP; al superarlo devuelven **429** (ProblemDetails en español).

**"Olvidé mi contraseña":** de momento NO se envían emails (`Auth/ConsoleEmailSender.cs`). Tras `POST /api/auth/forgotPassword` con `{ "email": "..." }`, el enlace aparece en el **log de la API** (nivel Warning, `[EMAIL simulado]`), con la forma `{App:FrontendUrl}/reset-password?email=...&code=...`. `App:FrontendUrl` está en `appsettings.json` (`http://localhost:5173`). Con `{ email, resetCode, newPassword }` a `resetPassword` se cambia la contraseña. En la fase 4 se sustituirá por un servicio de email real. Mientras tanto, el email se marca como confirmado al registrarse (Identity solo envía el enlace de reset a emails confirmados); con emails reales habrá que exigir la confirmación.

**Asignar los discos existentes** (anteriores a las cuentas, con `UserId` NULL y por tanto invisibles): guarda tu email en los user-secrets y regístrate con él. Al arrancar la API y justo después de un registro correcto, `OrphanDiscsClaimer` asigna todos los discos sin propietario al usuario con ese email y lo anota en el log:

```powershell
dotnet user-secrets set "Owner:Email" "tu-email" --project src/ProyectoDisco.Api
```

(No se pone en `appsettings.json`; si falta, no se asigna nada.) Las migraciones NO se aplican al arrancar: hay que ejecutar `dotnet ef database update`.

**Solo en Development:** `DELETE /api/dev/test-users` borra los usuarios con email `@example.com` (y sus discos, en cascada). Sirve para limpiar tras las pruebas; no existe en producción.

## Discogs: autocompletar, vinculación de cuenta (OAuth) e importación

Hay **dos tipos de credenciales** distintos:

| Para qué | Credenciales | Dónde viven |
|---|---|---|
| Autocompletar (`/api/metadata/search`) | Las de **la aplicación**: `Discogs:ConsumerKey` y `Discogs:ConsumerSecret` | user-secrets (nunca en archivos ni logs) |
| Importar la colección | Las de **cada usuario**, obtenidas por OAuth 1.0a | Tabla `DiscogsAccounts`, **cifradas** con Data Protection |

**Configuración (una vez, solo en local):**

1. En Discogs: *Settings > Developers > Create an application*. Te da un *Consumer Key* y un *Consumer Secret*.
2. Guárdalos en los user-secrets:

```powershell
dotnet user-secrets set "Discogs:ConsumerKey" "<consumer-key>" --project src/ProyectoDisco.Api
dotnet user-secrets set "Discogs:ConsumerSecret" "<consumer-secret>" --project src/ProyectoDisco.Api
```

Sin ellos, la búsqueda y `connect` responden 503. `Discogs:UserAgent` (por defecto `ProyectoDisco/0.1`) está en `appsettings.json`.

**Ya no hacen falta** `Discogs:Token` ni `Discogs:Username` (el antiguo token personal global): el código ya no los lee y puedes borrarlos:

```powershell
dotnet user-secrets remove "Discogs:Token" --project src/ProyectoDisco.Api
dotnet user-secrets remove "Discogs:Username" --project src/ProyectoDisco.Api
```

### Qué es OAuth 1.0a y cómo lo usamos

OAuth permite que un usuario **dé acceso a su cuenta de Discogs a nuestra app sin darnos su contraseña**. Nuestra app se identifica con su consumer key/secret; el usuario autoriza en la web de Discogs; y Discogs nos entrega un **access token** (con su secreto) propio de ese usuario, que no caduca salvo que lo revoque. Cada petición a Discogs en nombre del usuario se **firma** con esos secretos. Usamos el método de firma `PLAINTEXT` (la firma es `consumerSecret&tokenSecret`, codificada con porcentaje), que solo es seguro sobre HTTPS (la API de Discogs lo es). Los secretos viajan en la cabecera `Authorization: OAuth ...`, nunca en la URL.

```
 Navegador (frontend)          Nuestra API                         Discogs
 --------------------          -----------                         -------
 1. POST /api/discogs/connect ->
                               pide request token ------------->   GET /oauth/request_token
                               (firma: consumerSecret&)            (con oauth_callback)
                               <------ oauth_token + oauth_token_secret
                               guarda el secreto en memoria
                               (IMemoryCache, 15 min, clave
                                discogs:oauth:{oauth_token})
   <- { authorizeUrl }
 2. El navegador va a authorizeUrl -------------------------------> discogs.com/oauth/authorize?oauth_token=...
                                                                    el usuario pulsa "Authorize" (o "Deny")
 3. Discogs redirige el navegador a
    {App:FrontendUrl}/api/discogs/callback?oauth_token=..&oauth_verifier=..
    (mismo origen que el frontend -> llega la cookie de sesión)
    GET /api/discogs/callback ->
                               comprueba que el oauth_token es de este usuario
                               4. POST /oauth/access_token ----->  (firma: consumerSecret&requestTokenSecret,
                                                                    oauth_verifier)
                               <------ access token + secret (no caducan)
                               5. GET /oauth/identity ---------->  (firma con el access token)
                               <------ username
                               guarda username + tokens CIFRADOS (DiscogsAccounts)
   <- 302 a {App:FrontendUrl}/profile?discogs=connected
      (o /profile?discogs=error&reason=denied|expired|invalid|discogs_error|not_configured)
 6. Importación: GET users/{username}/collection/... firmado con el access token del usuario.
```

Detalles de seguridad: el secreto del request token no pasa por el navegador; la entrada de la caché es de un solo uso y se rechaza si la completa otro usuario distinto del que inició el flujo; los tokens nunca aparecen en URLs de redirección ni en logs (solo se anota un código corto de error).

### Endpoints de Discogs (todos requieren sesión)

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/discogs/connection` | `{ connected, username, connectedAt }` |
| POST | `/api/discogs/connect` | 200 `{ authorizeUrl }` a la que enviar al usuario (502/503 si falla Discogs o no está configurado) |
| GET | `/api/discogs/callback` | La usa Discogs (vía navegador); responde 302 a `/profile?discogs=...` |
| DELETE | `/api/discogs/connection` | 204. Desvincula; los discos ya importados se conservan |
| GET | `/api/discogs/import/preview` | Recuentos de lo que se importaría; no guarda nada |
| POST | `/api/discogs/import` | Importa sin duplicar; idempotente |

El callback es `{App:FrontendUrl}/api/discogs/callback`. En desarrollo el proxy de Vite reenvía `/api` a la API, así el navegador llega con la misma cookie. **El callback debe estar permitido por Discogs**: al crear la aplicación en Discogs no se registra una URL de callback (se envía en cada petición), pero en producción `App:FrontendUrl` debe ser la URL pública real. `GET /api/auth/me` no cambia (`{ email }`): el estado de Discogs se consulta en `/api/discogs/connection`, para no acoplar la autenticación con Discogs.

**Errores de importación:** 409 con `extensions.code = "discogs_not_connected"` si el usuario no ha vinculado su cuenta; 409 con `"discogs_reconnect"` si Discogs rechaza (401) sus credenciales (acceso revocado); 404 si no se encuentra su usuario; 502 si Discogs falla; 503 si falta la configuración de la app.

**Límites:** Discogs permite 60 peticiones/min autenticadas. El backend limita a ~1 petición/segundo (`DiscogsRateLimiter`, compartido por búsqueda y OAuth), reintenta ante 429/5xx respetando `Retry-After` y cachea las búsquedas 1 hora.

**Importación:**
- `GET /api/discogs/import/preview`: lee toda la colección del usuario (cacheada 10 min) y devuelve `{ username, totalInDiscogs, alreadyImported, possibleDuplicates, toImport, sample }`. No escribe en la BD.
- `POST /api/discogs/import`: importa solo los `toImport` en una transacción y devuelve `{ imported, alreadyImported, skippedAsDuplicates, totalInDiscogs }`. Es idempotente: cada disco importado guarda `DiscogsInstanceId` (índice único por usuario), así que repetirlo importa 0.
- Los discos creados a mano con el mismo título y artista que uno de Discogs se cuentan como `possibleDuplicates` y no se importan. Discogs no informa del estado del ejemplar: se guarda como `Used`.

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


## Lista de deseos

Un deseo es un `Disc` más con `status = Wanted` (los de la colección son `Owned`). Se usa una sola tabla porque comparten casi todos los campos y "comprarlo" es solo cambiar el estado.

- `status` (`Owned` | `Wanted`) es opcional al crear (`Owned` por defecto); en `PUT` se conserva el actual si no se envía. `priority` (`High` | `Medium` | `Low`) solo se guarda con `Wanted`; con `Owned` se descarta (queda `null`).
- `GET /api/discs?status=Wanted` lista los deseos. **Por defecto el listado es `Owned`**, así la colección no mezcla deseos. Un `status` no válido da 400. Todos los filtros (género, formato, búsqueda...) valen con ambos estados. `sort=priority` (High, Medium, Low y sin prioridad al final) solo existe con `status=Wanted` (400 con Owned). `/api/discs/genres?status=` respeta el mismo parámetro.
- `POST /api/discs/{id}/acquire` con cuerpo opcional `{ price?, purchaseDate?, condition? }` pasa un deseo a `Owned`: pone `priority = null`, `purchaseDate` (hoy si no se indica) y, si se envían, precio y condición. Responde 200 con el disco; 404 si no existe o es de otro usuario; 409 si ya era `Owned`.
- Índice `(UserId, Status, Artist)`: sustituye al antiguo `(UserId, Artist)`; al ser compuesto también cubre las consultas por `(UserId)` y `(UserId, Status)`, así que no hace falta un índice más. La migración `AddWishlist` solo añade las columnas (`Status` con `DEFAULT 'Owned'`, así los discos existentes quedan `Owned`) y cambia ese índice.

### Importar la wantlist de Discogs

- `GET /api/discogs/wantlist/preview`: `{ username, totalInDiscogs, alreadyInCollection, possibleDuplicates, toImport, sample }`. No guarda nada.
- `POST /api/discogs/wantlist/import`: crea los deseos nuevos (`Wanted`, prioridad `Medium`, condición `New`, sin precio ni fecha, `DiscogsReleaseId` = id del release, sin `DiscogsInstanceId`) y devuelve `{ imported, alreadyInCollection, skippedAsDuplicates, totalInDiscogs }`. Idempotente.
- Se omite un deseo si ya tienes un disco (Owned **o** Wanted) con ese `DiscogsReleaseId` (`alreadyInCollection`) o con el mismo título+artista sin distinguir mayúsculas (`possibleDuplicates`).
- Mismos errores (409 `discogs_not_connected` / `discogs_reconnect`, 502, 503) y misma caché por usuario de 10 min que la colección (con otra clave).
- **Importar la colección** sigue creando discos `Owned`. Si en la colección de Discogs aparece un disco que tienes como `Wanted` (mismo release o mismo título+artista), en vez de duplicarlo se **pasa a `Owned`** (se le asigna su `DiscogsInstanceId`; precio y fecha se dejan como estaban). Se informa en `fromWishlist` (preview) y `promotedFromWishlist` (import). Los deseos nunca cuentan como "posibles duplicados" de la colección.

## Estadísticas

`GET /api/stats` (requiere sesión) devuelve, solo sobre los discos `Owned` salvo `wantedCount`:

- `summary`: `ownedCount`, `wantedCount`, `totalSpent`, `averagePrice` (solo discos con precio), `pricedCount`, `currency` ("EUR").
- `byGenre` (top 10 + "Otros"; sin género -> "Sin género"), `byFormat`, `byDecade` + `unknownYearCount`, `purchasesByYear`, `topArtists` (top 10).

Cada agregado es una consulta SQL con `GROUP BY` (EF Core + Npgsql); "Otros" se agrupa en memoria. El dinero es `decimal`. Nota: EF no traduce un `OrderBy` sobre un `record` construido dentro del `Select`, por eso las consultas proyectan tipos anónimos y se convierten a DTO después. Los géneros distinguen mayúsculas ("jazz" != "Jazz").

## Comandos útiles de EF Core

```powershell
# Crear una migración nueva después de cambiar el modelo
dotnet ef migrations add NombreDelCambio --project src/ProyectoDisco.Api --output-dir Data/Migrations

# Aplicar las migraciones pendientes a la base de datos
dotnet ef database update --project src/ProyectoDisco.Api
```

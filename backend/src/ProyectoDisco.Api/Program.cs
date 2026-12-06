using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Auth;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Models;
using ProyectoDisco.Api.Discogs;
using ProyectoDisco.Api.Discs;
using ProyectoDisco.Api.Metadata;
using ProyectoDisco.Api.Stats;
using Scalar.AspNetCore;

// Content root = carpeta donde se buscan appsettings*.json. Por defecto es el directorio ACTUAL del
// proceso, lo que en producción es una trampa: si se lanza el ejecutable desde otra carpeta (un servicio
// systemd sin WorkingDirectory, un acceso directo...) no se carga la configuración. Si en el directorio
// actual no hay appsettings.json pero sí junto al ejecutable, usamos esta última. En desarrollo
// ("dotnet run" parte de la carpeta del proyecto) no cambia nada.
var contentRoot = File.Exists(Path.Combine(Directory.GetCurrentDirectory(), "appsettings.json"))
    ? Directory.GetCurrentDirectory()
    : AppContext.BaseDirectory;
var builder = WebApplication.CreateBuilder(new WebApplicationOptions { Args = args, ContentRootPath = contentRoot });

// --- Ruta base (PathBase) ---
// En producción la app puede colgar de un prefijo del dominio (p. ej. https://chobos.es/aldo/...) porque
// el mismo dominio lo comparten otras aplicaciones. App:PathBase = "/aldo" (vacío = raíz). Se normaliza
// para aceptar "aldo", "/aldo" o "/aldo/": el resultado es "" (raíz) o "/aldo" (con barra inicial y sin final).
var pathBase = (builder.Configuration["App:PathBase"] ?? "").Trim().Trim('/');
pathBase = pathBase.Length == 0 ? "" : "/" + pathBase;

// --- Servicios (inyección de dependencias) ---

// La cadena de conexión NO está en appsettings.json: se lee de los user-secrets en desarrollo.
var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException(
        "Falta la cadena de conexión 'ConnectionStrings:Default'. Configúrala con 'dotnet user-secrets'.");

builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));

// --- Autenticación y usuarios ---

// Data Protection: sistema de .NET que cifra y firma datos sensibles (la cookie de sesión y, más
// adelante, los tokens de Discogs de cada usuario). Por defecto las claves viven en el disco de la
// máquina y se pierden al cambiar de servidor; guardándolas en la BD sobreviven a reinicios y
// despliegues, y las cookies/tokens siguen siendo válidos. SetApplicationName aísla las claves de esta app.
builder.Services.AddDataProtection()
    .PersistKeysToDbContext<AppDbContext>()
    .SetApplicationName("ProyectoDisco");

// Identity: gestiona usuarios, contraseñas (hash seguro), bloqueos... AddIdentityApiEndpoints es la
// variante pensada para SPAs/APIs (sin vistas Razor): añade los servicios necesarios para MapIdentityApi.
builder.Services.AddIdentityApiEndpoints<AppUser>(options =>
    {
        options.Password.RequiredLength = 8;
        options.Password.RequireDigit = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireUppercase = true;
        options.Password.RequireNonAlphanumeric = false;

        options.User.RequireUniqueEmail = true;

        // Tras 5 contraseñas erróneas la cuenta se bloquea 5 minutos.
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(5);

        // Todavía no enviamos emails reales, así que no podemos exigir confirmar el correo para entrar.
        // Cuando exista el servicio de email (fase 4) se pondrá a true.
        options.SignIn.RequireConfirmedEmail = false;
    })
    .AddEntityFrameworkStores<AppDbContext>(); // Guarda usuarios en nuestra BD vía AppDbContext

// Cookie de sesión. El navegador la envía sola en cada petición (mismo origen vía el proxy de Vite).
builder.Services.ConfigureApplicationCookie(options =>
{
    options.Cookie.Name = "ProyectoDisco.Auth";
    // Path de la cookie: el navegador solo la envía a URLs que empiecen por este prefijo. Con PathBase
    // "/aldo" la cookie queda limitada a /aldo/... y no viaja a las otras apps del mismo dominio (ni se
    // mezcla con sus cookies). Sin PathBase, "/" (todo el sitio). El nombre "ProyectoDisco.Auth" ya es
    // propio de esta app, así que tampoco colisiona por nombre.
    options.Cookie.Path = pathBase.Length == 0 ? "/" : pathBase;
    options.Cookie.HttpOnly = true;                              // JavaScript no puede leerla (anti-XSS)
    options.Cookie.SameSite = SameSiteMode.Lax;                  // No se envía en peticiones cruzadas (anti-CSRF básico)
    options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest; // En producción irá tras HTTPS
    options.SlidingExpiration = true;                            // Cada uso renueva la caducidad...
    options.ExpireTimeSpan = TimeSpan.FromDays(14);              // ...que es de 14 días de inactividad

    // Una API no debe redirigir a una página de login (302): debe responder 401/403.
    // Por defecto la cookie redirige; lo sobrescribimos para las rutas /api.
    options.Events.OnRedirectToLogin = context =>
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    };
    options.Events.OnRedirectToAccessDenied = context =>
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    };
});

builder.Services.AddAuthorization();

// Email: de momento escribe los enlaces en el log (ver ConsoleEmailSender). Se registra después de
// AddIdentityApiEndpoints para sustituir al "no-op" por defecto.
builder.Services.AddTransient<IEmailSender<AppUser>, ConsoleEmailSender>();

// Asignación de los discos antiguos (sin propietario) al dueño configurado en Owner:Email.
builder.Services.AddScoped<OrphanDiscsClaimer>();
builder.Services.AddHostedService<OrphanDiscsStartupService>();

// Límite de intentos: ventana fija de 10 peticiones por minuto y por IP. La política "auth" se aplica
// solo a register/login/forgotPassword/resetPassword (ver AuthEndpoints). Al superarlo, 429.
// La partición usa HttpContext.Connection.RemoteIpAddress, que el middleware de ForwardedHeaders (ver
// más abajo, se ejecuta ANTES del limitador) sustituye por la IP real del visitante cuando la petición
// llega desde un proxy de confianza. Sin eso, detrás de nginx todas las peticiones compartirían la IP
// 127.0.0.1 y un solo usuario agotaría el límite de todos.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
    options.OnRejected = async (context, ct) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            context.HttpContext.Response.Headers.RetryAfter = ((int)retryAfter.TotalSeconds).ToString();
        await context.HttpContext.Response.WriteAsJsonAsync(new ProblemDetails
        {
            Status = StatusCodes.Status429TooManyRequests,
            Title = "Demasiados intentos",
            Detail = "Has hecho demasiadas peticiones seguidas. Espera un minuto antes de volver a intentarlo."
        }, ct);
    };
});

// --- Cabeceras reenviadas por el proxy inverso ---
// Detrás de nginx, Kestrel solo ve una conexión HTTP desde 127.0.0.1. nginx le cuenta la verdad en
// cabeceras: X-Forwarded-For (IP del visitante) y X-Forwarded-Proto (http/https original). El middleware
// ForwardedHeaders las aplica a la petición: RemoteIpAddress pasa a ser la IP real y Request.Scheme "https".
//
// RIESGO: cualquiera puede enviar esas cabeceras a mano. Si la app se fiara de ellas venga de donde
// venga, un atacante pondría una IP distinta en cada petición y se saltaría el límite de intentos del
// login (o falsearía su IP en los logs). Por eso SOLO se hace caso si la conexión TCP viene de un proxy
// "conocido": por defecto el loopback (nginx en la misma máquina). Para otro caso (nginx en un
// contenedor Docker) se añaden redes en Proxy:KnownNetworks (CIDR separados por coma, p. ej.
// "172.16.0.0/12") o IPs concretas en Proxy:KnownProxies.
//
// Proxy:ClientIpHeader (p. ej. "CF-Connecting-IP"): con Cloudflare delante, X-Forwarded-For puede traer
// la IP de un nodo de Cloudflare; CF-Connecting-IP trae la del visitante. nginx debe reenviar esa
// cabecera (ver README) y aquí se usa como "cabecera de IP original" en lugar de X-Forwarded-For.
// Solo es fiable si nadie puede llegar a nginx sin pasar por Cloudflare (que la sobrescribe siempre).
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

    // Por defecto la lista ya contiene el loopback (127.0.0.0/8 y ::1); aquí solo se AÑADE.
    foreach (var cidr in (builder.Configuration["Proxy:KnownNetworks"] ?? "")
                 .Split([',', ';', ' '], StringSplitOptions.RemoveEmptyEntries))
        options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse(cidr));
    foreach (var ip in (builder.Configuration["Proxy:KnownProxies"] ?? "")
                 .Split([',', ';', ' '], StringSplitOptions.RemoveEmptyEntries))
        options.KnownProxies.Add(System.Net.IPAddress.Parse(ip));

    var clientIpHeader = builder.Configuration["Proxy:ClientIpHeader"];
    if (!string.IsNullOrWhiteSpace(clientIpHeader))
        options.ForwardedForHeaderName = clientIpHeader.Trim();
});

// Health check: comprueba que la BD responde (AddDbContextCheck ejecuta un "CanConnect"). Se expone en
// GET /api/health (ver más abajo) para que Docker, systemd, Uptime Kuma, etc. sepan si la app está viva.
builder.Services.AddHealthChecks().AddDbContextCheck<AppDbContext>();

builder.Services.AddOpenApi();   // Genera el documento OpenAPI (/openapi/v1.json)
builder.Services.AddValidation(); // Validación automática de DTOs en Minimal APIs (nuevo en .NET 10)
builder.Services.AddProblemDetails(); // Errores en formato estándar RFC 9457

// Los enums se envían como texto en JSON ("Vinyl" en vez de 0).
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter());
    // Por defecto las APIs web de .NET aceptan números escritos como texto ("5"), y por eso OpenAPI
    // describe los enteros/decimales como "number | string". Con Strict solo se admiten números reales
    // y el esquema (y los tipos TypeScript generados) quedan como integer/number.
    options.SerializerOptions.NumberHandling = System.Text.Json.Serialization.JsonNumberHandling.Strict;
});

// Caché en memoria (vive mientras el proceso esté en marcha); la usan el autocompletar y la importación.
builder.Services.AddMemoryCache();

// Discogs: opciones, HttpClient tipado con resiliencia y limitador, proveedor de metadatos e importación.
// (Para volver a MusicBrainz: builder.Services.AddMusicBrainz(builder.Configuration) en su lugar.)
builder.Services.AddDiscogs(builder.Configuration);

var app = builder.Build();

// --- Migraciones al arrancar (opcional) ---
// Con Database:MigrateOnStartup=true la API aplica las migraciones pendientes antes de aceptar tráfico.
// Esto va ANTES de app.Run(): los IHostedService (como OrphanDiscsStartupService) no arrancan en Build()
// sino dentro de app.Run() (host.StartAsync), así que cuando el "reclamador de discos huérfanos" consulta
// la BD, las tablas ya existen. En desarrollo es false: allí se usa "dotnet ef database update".
// Si no puede conectar o la migración falla, la excepción se propaga y el proceso termina con error
// (mejor eso que arrancar con una BD a medias).
if (app.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    try
    {
        app.Logger.LogInformation("Aplicando migraciones pendientes de la base de datos...");
        await db.Database.MigrateAsync();
        app.Logger.LogInformation("Migraciones aplicadas; la base de datos está al día.");
    }
    catch (Exception ex)
    {
        app.Logger.LogCritical(ex, "No se pudieron aplicar las migraciones (¿BD inaccesible o cadena de conexión errónea?). La API no arrancará.");
        throw;
    }
}

// --- Pipeline HTTP ---

// 1) UsePathBase: lo primero de todo. Si la petición llega como /aldo/api/discs, este middleware mueve
// "/aldo" de Request.Path a Request.PathBase: Path = "/api/discs", PathBase = "/aldo". Así el routing
// (que solo mira Path) encuentra los endpoints tal como están definidos, sin prefijo. Además, todo lo
// que genera URLs (redirecciones, cookies, Location) añade PathBase por su cuenta. Tiene que ir antes
// del routing y de cualquier middleware que mire la ruta. Con PathBase vacío no se registra.
// (nginx conserva el prefijo al reenviar; si lo quitara, este middleware no haría falta.)
if (pathBase.Length > 0)
    app.UsePathBase(pathBase);

// 2) ForwardedHeaders: debe ir antes de UseHttpsRedirection, del limitador de peticiones y de la
// autenticación, porque todos ellos usan el esquema (http/https) y la IP del cliente.
app.UseForwardedHeaders();

// 3) UseRouting explícito. WebApplication inserta por su cuenta el middleware de routing AL PRINCIPIO del
// pipeline si no lo llamamos nosotros; entonces el routing decidiría el endpoint con la ruta completa
// (/aldo/api/health, aún sin quitar el prefijo) ANTES de que UsePathBase la corrija, y nada encajaría.
// Llamándolo aquí, después de UsePathBase, el routing ve ya Path = /api/health.
app.UseRouting();

// OpenAPI y Scalar solo en Development: describen toda la API y no conviene publicarlos en producción.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference(); // Interfaz para probar la API en /scalar
}

app.UseExceptionHandler();  // Excepciones no controladas -> 500 en formato ProblemDetails
app.UseStatusCodePages();   // 404, 405... sin cuerpo -> ProblemDetails

// Redirección http -> https. En producción detrás del proxy se desactiva con App:UseHttpsRedirection=false:
// Cloudflare y nginx ya fuerzan HTTPS, y Kestrel solo recibe http por loopback; sin puerto HTTPS
// configurado, UseHttpsRedirection avisa ("Failed to determine the https port for redirect") y no
// redirige. En desarrollo sigue activa como siempre (por defecto true).
// HSTS (Strict-Transport-Security) NO se añade aquí: lo gestiona Cloudflare en el borde, que es quien
// conoce el dominio completo (chobos.es lo comparten otras apps; fijar HSTS desde una de ellas
// afectaría a todas).
if (app.Configuration.GetValue("App:UseHttpsRedirection", true))
    app.UseHttpsRedirection();

// --- Frontend compilado (SPA de React) ---
// Al publicar, el build de Vite se copia a wwwroot junto al ejecutable. Si esa carpeta no existe (en
// desarrollo, donde sirve Vite en otro puerto) no se registra nada y la API se comporta como siempre.
// Se busca primero junto al ejecutable (no depende del directorio desde el que se lance el proceso).
var webRoot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
if (!Directory.Exists(webRoot) && app.Environment.WebRootPath is { } defaultWebRoot)
    webRoot = defaultWebRoot;
var serveFrontend = Directory.Exists(webRoot) && File.Exists(Path.Combine(webRoot, "index.html"));

var staticFileOptions = new StaticFileOptions();
if (serveFrontend)
{
    staticFileOptions.FileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(webRoot);
    // Cabeceras de caché según el archivo:
    //  - /assets/* lleva un hash en el nombre (index-3f2a1b.js): si cambia el contenido cambia el nombre,
    //    así que se puede cachear un año como "immutable" (el navegador ni pregunta).
    //  - index.html, sw.js, registerSW.js y manifest.webmanifest NO llevan hash: si se cachearan, la PWA
    //    nunca vería una versión nueva. "no-cache" = el navegador puede guardarlos pero debe revalidar
    //    (If-None-Match/ETag) en cada uso; si no cambió, recibe un 304 barato.
    var noCacheFiles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        { "index.html", "sw.js", "registerSW.js", "manifest.webmanifest" };
    staticFileOptions.OnPrepareResponse = ctx =>
    {
        var headers = ctx.Context.Response.Headers;
        if (noCacheFiles.Contains(ctx.File.Name))
            headers.CacheControl = "no-cache";
        else if (ctx.Context.Request.Path.StartsWithSegments("/assets"))
            headers.CacheControl = "public, max-age=31536000, immutable";
    };

    // "/" -> index.html (reescribe la ruta; luego la sirve el middleware de archivos estáticos).
    app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = staticFileOptions.FileProvider });
    app.UseStaticFiles(staticFileOptions);
}

// Orden obligatorio: primero el limitador, después quién eres (UseAuthentication: lee la cookie y rellena
// HttpContext.User) y por último qué puedes hacer (UseAuthorization: aplica RequireAuthorization).
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapAuthEndpoints();
if (app.Environment.IsDevelopment())
    app.MapDevEndpoints(); // Limpieza de usuarios de prueba: no existe fuera de desarrollo
app.MapDiscEndpoints();
app.MapMetadataEndpoints();
app.MapDiscogsEndpoints();
app.MapStatsEndpoints();

// GET /api/health: público y sin datos sensibles. 200 {"status":"ok"} si la BD responde; si no, 503
// {"status":"unhealthy"} (el detalle del error no se expone: solo va a los logs).
app.MapHealthChecks("/api/health", new HealthCheckOptions
{
    ResponseWriter = (context, report) =>
        context.Response.WriteAsJsonAsync(new
        {
            status = report.Status == HealthStatus.Healthy ? "ok" : "unhealthy"
        })
});

// Rutas de la SPA (/profile, /discs/5...): React Router las resuelve en el navegador, así que el
// servidor responde con index.html. Dos protecciones:
//  - "nonfile": no captura rutas con extensión (/assets/falta.js -> 404 real, no un index.html disfrazado).
//  - regex "^(?!api(/|$))": las rutas que empiezan por "api" NUNCA devuelven index.html; un
//    /api/loquesea inexistente acaba en 404 (ProblemDetails por UseStatusCodePages).
// Un fallback tiene la prioridad más baja: solo se usa si ningún otro endpoint encaja.
if (serveFrontend)
    app.MapFallbackToFile("{*path:nonfile:regex(^(?!api(/|$)).*)}", "index.html", staticFileOptions);

app.Run();

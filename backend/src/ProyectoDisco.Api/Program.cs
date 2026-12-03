using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Auth;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Models;
using ProyectoDisco.Api.Discogs;
using ProyectoDisco.Api.Discs;
using ProyectoDisco.Api.Metadata;
using ProyectoDisco.Api.Stats;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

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
// Nota: si más adelante hay un proxy inverso delante, habrá que configurar ForwardedHeaders para que
// RemoteIpAddress sea la IP real del cliente y no la del proxy.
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

// --- Pipeline HTTP ---

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference(); // Interfaz para probar la API en /scalar
}

app.UseExceptionHandler();  // Excepciones no controladas -> 500 en formato ProblemDetails
app.UseStatusCodePages();   // 404, 405... sin cuerpo -> ProblemDetails

app.UseHttpsRedirection();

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

app.Run();

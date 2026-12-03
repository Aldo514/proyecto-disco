using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Discogs;
using ProyectoDisco.Api.Discs;
using ProyectoDisco.Api.Metadata;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// --- Servicios (inyección de dependencias) ---

// La cadena de conexión NO está en appsettings.json: se lee de los user-secrets en desarrollo.
var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException(
        "Falta la cadena de conexión 'ConnectionStrings:Default'. Configúrala con 'dotnet user-secrets'.");

builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));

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

app.MapDiscEndpoints();
app.MapMetadataEndpoints();
app.MapDiscogsEndpoints();

app.Run();

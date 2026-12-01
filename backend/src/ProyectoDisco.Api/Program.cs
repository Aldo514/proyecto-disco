using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Discs;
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
    options.SerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter()));

var app = builder.Build();

// --- Pipeline HTTP ---

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference(); // Interfaz para probar la API en /scalar
}

app.UseHttpsRedirection();

app.MapDiscEndpoints();

app.Run();

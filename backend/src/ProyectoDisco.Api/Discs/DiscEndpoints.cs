using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discs;

// Minimal APIs: en lugar de un Controller con atributos, registramos cada ruta con una lambda o un método.
// Un "método de extensión" sobre IEndpointRouteBuilder permite llamar a app.MapDiscEndpoints() desde Program.cs.
public static class DiscEndpoints
{
    public static IEndpointRouteBuilder MapDiscEndpoints(this IEndpointRouteBuilder app)
    {
        // MapGroup: todas las rutas comparten el prefijo /api/discs y la etiqueta en la documentación.
        var group = app.MapGroup("/api/discs").WithTags("Discs");

        group.MapGet("/", GetAll);
        group.MapGet("/{id:int}", GetById).WithName("GetDiscById");
        group.MapPost("/", Create);
        group.MapPut("/{id:int}", Update);
        group.MapDelete("/{id:int}", Delete);

        return app;
    }

    // GET /api/discs
    // AsNoTracking: solo leemos, así que EF no necesita vigilar cambios en los objetos (más rápido).
    private static async Task<Ok<List<DiscResponse>>> GetAll(AppDbContext db)
    {
        var discs = await db.Discs
            .AsNoTracking()
            .OrderBy(d => d.Artist).ThenBy(d => d.Year)
            .Select(d => DiscResponse.FromEntity(d))
            .ToListAsync();

        return TypedResults.Ok(discs);
    }

    // GET /api/discs/5
    // Results<A, B>: el método declara en su firma que puede devolver 200 o 404.
    // Así OpenAPI documenta ambas respuestas automáticamente.
    private static async Task<Results<Ok<DiscResponse>, NotFound>> GetById(int id, AppDbContext db)
    {
        var disc = await db.Discs.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id);

        return disc is null
            ? TypedResults.NotFound()
            : TypedResults.Ok(DiscResponse.FromEntity(disc));
    }

    // POST /api/discs
    // La validación de DiscRequest (atributos [Required], [Range]...) la hace .NET 10 antes de entrar aquí.
    private static async Task<CreatedAtRoute<DiscResponse>> Create(DiscRequest request, AppDbContext db)
    {
        var disc = new Disc
        {
            Title = request.Title,
            Artist = request.Artist,
            Year = request.Year,
            Format = request.Format,
            Genre = request.Genre,
            Condition = request.Condition,
            Price = request.Price,
            PurchaseDate = request.PurchaseDate,
            CoverUrl = request.CoverUrl,
            Notes = request.Notes
        };

        db.Discs.Add(disc);
        await db.SaveChangesAsync();

        // 201 Created + cabecera Location apuntando a GET /api/discs/{id}
        return TypedResults.CreatedAtRoute(DiscResponse.FromEntity(disc), "GetDiscById", new { id = disc.Id });
    }

    // PUT /api/discs/5
    // FindAsync carga la entidad CON seguimiento (tracking): EF guarda una copia de sus valores
    // originales y, en SaveChangesAsync, genera un UPDATE solo con las columnas que han cambiado.
    private static async Task<Results<NoContent, NotFound>> Update(int id, DiscRequest request, AppDbContext db)
    {
        var disc = await db.Discs.FindAsync(id);
        if (disc is null)
        {
            return TypedResults.NotFound();
        }

        disc.Title = request.Title;
        disc.Artist = request.Artist;
        disc.Year = request.Year;
        disc.Format = request.Format;
        disc.Genre = request.Genre;
        disc.Condition = request.Condition;
        disc.Price = request.Price;
        disc.PurchaseDate = request.PurchaseDate;
        disc.CoverUrl = request.CoverUrl;
        disc.Notes = request.Notes;

        await db.SaveChangesAsync();

        // 204 No Content: la operación fue bien y no hace falta devolver cuerpo.
        return TypedResults.NoContent();
    }

    // DELETE /api/discs/5
    // ExecuteDeleteAsync (EF Core 7+) lanza un DELETE directo en la base de datos sin cargar
    // la entidad en memoria. Devuelve el número de filas borradas: 0 significa que no existía.
    private static async Task<Results<NoContent, NotFound>> Delete(int id, AppDbContext db)
    {
        var deleted = await db.Discs.Where(d => d.Id == id).ExecuteDeleteAsync();

        return deleted == 0
            ? TypedResults.NotFound()
            : TypedResults.NoContent();
    }
}

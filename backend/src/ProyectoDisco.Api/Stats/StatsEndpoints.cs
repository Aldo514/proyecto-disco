using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Auth;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Stats;

public static class StatsEndpoints
{
    private const string NoGenre = "Sin género";
    private const string OtherGenres = "Otros";

    public static IEndpointRouteBuilder MapStatsEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGroup("/api/stats").WithTags("Stats").RequireAuthorization()
            .MapGet("/", GetStats);
        return app;
    }
    // GET /api/stats
    // Cada agregado es UNA consulta SQL con GROUP BY: la base de datos cuenta y suma, y a C# solo llegan
    // unas pocas filas ya resumidas (en vez de traer todos los discos y contarlos en memoria).
    // Las consultas se lanzan una tras otra (await): un DbContext no admite operaciones en paralelo.
    private static async Task<Ok<StatsResponse>> GetStats(ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        var userId = user.GetUserId();
        var mine = db.Discs.AsNoTracking().Where(d => d.UserId == userId);
        // Salvo wantedCount, todo se calcula solo con los discos de la colección.
        var owned = mine.Where(d => d.Status == DiscStatus.Owned);

        // --- Resumen ---
        var ownedCount = await owned.CountAsync(ct);
        var wantedCount = await mine.CountAsync(d => d.Status == DiscStatus.Wanted, ct);
        // Sum sobre decimal? devuelve NULL si no hay filas: lo convertimos a 0.
        var totalSpent = await owned.SumAsync(d => d.Price, ct) ?? 0m;
        var pricedCount = await owned.CountAsync(d => d.Price != null, ct);
        var average = pricedCount > 0 ? Math.Round(totalSpent / pricedCount, 2) : 0m;
        var summary = new StatsSummary(ownedCount, wantedCount, totalSpent, average, pricedCount, "EUR");

        // --- Por género ---
        // El CASE (condicional dentro del GroupBy) agrupa NULL y "" bajo "Sin género" en la propia BD.
        // Las mayúsculas cuentan ("jazz" y "Jazz" serían dos grupos); los géneros vienen normalizados de Discogs.
        var genres = await owned
            .GroupBy(d => d.Genre == null || d.Genre == "" ? NoGenre : d.Genre)
            .Select(g => new { Name = g.Key, Count = g.Count() })
            .OrderByDescending(g => g.Count).ThenBy(g => g.Name)
            .ToListAsync(ct);
        // Top 10 y el resto sumado en "Otros" (esto último se hace en memoria: son pocas filas).
        var byGenre = genres.Take(10).Select(g => new NameCount(g.Name, g.Count)).ToList();
        var restCount = genres.Skip(10).Sum(g => g.Count);
        if (restCount > 0) byGenre.Add(new NameCount(OtherGenres, restCount));

        // --- Por formato ---
        // El enum se guarda como texto, así que el GROUP BY y el valor devuelto son el nombre ("Vinyl").
        var formatRows = await owned
            .GroupBy(d => d.Format)
            .Select(g => new { Format = g.Key, Count = g.Count() })
            .ToListAsync(ct);
        var byFormat = formatRows
            .OrderByDescending(f => f.Count).ThenBy(f => f.Format)
            .Select(f => new NameCount(f.Format.ToString(), f.Count))
            .ToList();

        // --- Por década ---
        // División entera en SQL: 1975 / 10 * 10 = 1970. (Year es int?, el "!.Value" se traduce igual.)
        var decadeRows = await owned
            .Where(d => d.Year != null)
            .GroupBy(d => d.Year!.Value / 10 * 10)
            .Select(g => new { Decade = g.Key, Count = g.Count() })
            .OrderBy(g => g.Decade)
            .ToListAsync(ct);
        var unknownYearCount = await owned.CountAsync(d => d.Year == null, ct);

        // --- Compras por año (todos los años con compras) ---
        var yearRows = await owned
            .Where(d => d.PurchaseDate != null)
            .GroupBy(d => d.PurchaseDate!.Value.Year)
            .Select(g => new { Year = g.Key, Count = g.Count(), Spent = g.Sum(d => d.Price ?? 0m) })
            .OrderBy(g => g.Year)
            .ToListAsync(ct);

        // --- Artistas con más discos ---
        var artistRows = await owned
            .GroupBy(d => d.Artist)
            .Select(g => new { Name = g.Key, Count = g.Count() })
            .OrderByDescending(g => g.Count).ThenBy(g => g.Name)
            .Take(10)
            .ToListAsync(ct);

        // Los resultados de las consultas son tipos anónimos (EF no traduce bien un OrderBy sobre un record
        // construido dentro del Select); los convertimos aquí a los DTO.
        var byDecade = decadeRows.Select(r => new DecadeCount(r.Decade, r.Count)).ToList();
        var purchasesByYear = yearRows.Select(r => new YearPurchases(r.Year, r.Count, r.Spent)).ToList();
        var topArtists = artistRows.Select(r => new NameCount(r.Name, r.Count)).ToList();

        return TypedResults.Ok(new StatsResponse(
            summary, byGenre, byFormat, byDecade, unknownYearCount, purchasesByYear, topArtists));
    }
}

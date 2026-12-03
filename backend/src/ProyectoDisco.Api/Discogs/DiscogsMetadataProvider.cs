using Microsoft.Extensions.Caching.Memory;
using ProyectoDisco.Api.Metadata;

namespace ProyectoDisco.Api.Discogs;

// Autocompletar con Discogs (database/search). Implementa la misma interfaz que MusicBrainzProvider.
public class DiscogsMetadataProvider(DiscogsClient client, IMemoryCache cache) : IMetadataProvider
{
    public async Task<IReadOnlyList<MetadataResult>> SearchAsync(string query, CancellationToken ct)
    {
        // Clave de caché: consulta normalizada. Solo se cachean respuestas correctas (los errores lanzan).
        var cacheKey = "discogs:search:" + query.Trim().ToLowerInvariant();
        if (cache.TryGetValue(cacheKey, out IReadOnlyList<MetadataResult>? cached) && cached is not null)
            return cached;

        var body = await client.SearchReleasesAsync(query, ct);
        IReadOnlyList<MetadataResult> results = body.Results?.Select(Map).ToList() ?? [];

        cache.Set(cacheKey, results, TimeSpan.FromHours(1));
        return results;
    }

    private static MetadataResult Map(DiscogsSearchResult r)
    {
        // El título llega como "Artista - Título": separamos por el primer " - ".
        var raw = r.Title ?? "";
        var idx = raw.IndexOf(" - ", StringComparison.Ordinal);
        var artist = idx >= 0 ? DiscogsMapping.CleanName(raw[..idx]) : "";
        var title = idx >= 0 ? raw[(idx + 3)..].Trim() : raw.Trim();

        return new MetadataResult(
            Source: "Discogs",
            ExternalId: r.Id.ToString(),
            Title: title,
            Artist: artist,
            Year: ParseYear(r.Year),
            // "format" es una lista (["Vinyl","LP","Album"]): usamos el primer valor que reconozcamos.
            Format: r.Format?.Select(DiscogsMapping.MapKnownFormat).FirstOrDefault(f => f is not null),
            Country: r.Country,
            Label: r.Label?.FirstOrDefault() is { } l ? DiscogsMapping.CleanName(l) : null,
            CoverUrl: DiscogsMapping.CleanCover(r.CoverImage),
            Genre: r.Genre?.FirstOrDefault());
    }

    private static int? ParseYear(System.Text.Json.JsonElement? year) => year?.ValueKind switch
    {
        System.Text.Json.JsonValueKind.Number => year.Value.TryGetInt32(out var n) && n > 0 ? n : null,
        System.Text.Json.JsonValueKind.String => int.TryParse(year.Value.GetString(), out var n) && n > 0 ? n : null,
        _ => null
    };
}

using System.Net.Http.Json;
using Microsoft.Extensions.Caching.Memory;
using System.Text.Json.Serialization;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Metadata;

// HttpClient tipado: AddHttpClient<IMetadataProvider, MusicBrainzProvider>() inyecta un HttpClient
// ya configurado (BaseAddress, cabeceras, timeout) y gestiona el ciclo de vida de las conexiones.
public class MusicBrainzProvider(HttpClient http, IMemoryCache cache) : IMetadataProvider
{
    public async Task<IReadOnlyList<MetadataResult>> SearchAsync(string query, CancellationToken ct)
    {
        // Clave de caché: la consulta normalizada, para que "Kind of Blue " y "kind of blue" compartan entrada.
        var cacheKey = "mb:search:" + query.Trim().ToLowerInvariant();
        if (cache.TryGetValue(cacheKey, out IReadOnlyList<MetadataResult>? cached) && cached is not null)
        {
            return cached;
        }

        var url = $"https://musicbrainz.org/ws/2/release?query={Uri.EscapeDataString(query)}&fmt=json&limit=10";

        // EnsureSuccessStatusCode lanza HttpRequestException si el código no es 2xx.
        using var response = await http.GetAsync(url, ct);
        response.EnsureSuccessStatusCode();

        var body = await response.Content.ReadFromJsonAsync<MbSearchResponse>(ct);
        IReadOnlyList<MetadataResult> results = body?.Releases?.Select(Map).ToList() ?? [];

        // Solo se llega aquí si la respuesta fue correcta (si no, EnsureSuccessStatusCode ya lanzó
        // la excepción), así que los errores nunca se cachean. Caducidad: 1 hora.
        cache.Set(cacheKey, results, TimeSpan.FromHours(1));
        return results;
    }

    private static MetadataResult Map(MbRelease r)
    {
        // El artista puede venir en varios fragmentos: "A" + " & " + "B".
        var artist = string.Concat(r.ArtistCredit?.Select(c => c.Name + c.JoinPhrase) ?? []);

        return new MetadataResult(
            Source: "MusicBrainz",
            ExternalId: r.Id,
            Title: r.Title,
            Artist: artist,
            Year: ParseYear(r.Date),
            Format: MapFormat(r.Media?.FirstOrDefault()?.Format),
            Country: r.Country,
            Label: r.LabelInfo?.FirstOrDefault()?.Label?.Name,
            // La portada puede no existir en Cover Art Archive; el cliente debe tolerar el error de imagen.
            CoverUrl: $"https://coverartarchive.org/release/{r.Id}/front-250");
    }

    // La fecha llega como "1959", "1959-08" o "1959-08-17": nos quedamos con los 4 primeros dígitos.
    private static int? ParseYear(string? date) =>
        date is { Length: >= 4 } && int.TryParse(date.AsSpan(0, 4), out var year) ? year : null;

    private static DiscFormat? MapFormat(string? format)
    {
        if (string.IsNullOrWhiteSpace(format)) return null;
        if (format.Contains("Vinyl", StringComparison.OrdinalIgnoreCase)) return DiscFormat.Vinyl;
        if (format.Contains("CD", StringComparison.OrdinalIgnoreCase)) return DiscFormat.CD;
        if (format.Contains("Cassette", StringComparison.OrdinalIgnoreCase)) return DiscFormat.Cassette;
        if (format.Contains("Digital", StringComparison.OrdinalIgnoreCase)) return DiscFormat.Digital;
        return null;
    }

    // --- Modelos internos para deserializar el JSON de MusicBrainz ---
    // [JsonPropertyName] enlaza nombres con guiones ("artist-credit") con propiedades C#.
    private sealed record MbSearchResponse(
        [property: JsonPropertyName("releases")] List<MbRelease>? Releases);

    private sealed record MbRelease(
        [property: JsonPropertyName("id")] string Id,
        [property: JsonPropertyName("title")] string Title,
        [property: JsonPropertyName("date")] string? Date,
        [property: JsonPropertyName("country")] string? Country,
        [property: JsonPropertyName("artist-credit")] List<MbArtistCredit>? ArtistCredit,
        [property: JsonPropertyName("label-info")] List<MbLabelInfo>? LabelInfo,
        [property: JsonPropertyName("media")] List<MbMedia>? Media);

    private sealed record MbArtistCredit(
        [property: JsonPropertyName("name")] string? Name,
        [property: JsonPropertyName("joinphrase")] string? JoinPhrase);

    private sealed record MbLabelInfo(
        [property: JsonPropertyName("label")] MbLabel? Label);

    private sealed record MbLabel(
        [property: JsonPropertyName("name")] string? Name);

    private sealed record MbMedia(
        [property: JsonPropertyName("format")] string? Format);
}

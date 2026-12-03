using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;

namespace ProyectoDisco.Api.Discogs;

// HttpClient tipado para la API de Discogs. Solo se ocupa de hablar con la red y deserializar;
// el mapeo a nuestros modelos lo hacen el proveedor de metadatos y el servicio de importación.
public class DiscogsClient
{
    private readonly HttpClient _http;
    private readonly DiscogsOptions _options;

    // IOptions<T> da acceso a la configuración enlazada. El valor se lee al construir el cliente.
    public DiscogsClient(HttpClient http, IOptions<DiscogsOptions> options)
    {
        _http = http;
        _options = options.Value;
        _http.BaseAddress = new Uri("https://api.discogs.com/");
        _http.DefaultRequestHeaders.UserAgent.ParseAdd(_options.UserAgent);
    }

    // Username configurado (lanza DiscogsNotConfiguredException si falta token o usuario).
    public string RequireUsername()
    {
        EnsureConfigured();
        return _options.Username!;
    }

    private void EnsureConfigured()
    {
        if (string.IsNullOrWhiteSpace(_options.Token) || string.IsNullOrWhiteSpace(_options.Username))
            throw new DiscogsNotConfiguredException();
    }

    // La cabecera Authorization se añade por petición (nunca se loguea). Lanza HttpRequestException
    // con StatusCode si la respuesta no es 2xx.
    private async Task<T> GetAsync<T>(string relativeUrl, CancellationToken ct)
    {
        EnsureConfigured();
        using var request = new HttpRequestMessage(HttpMethod.Get, relativeUrl);
        request.Headers.Authorization = new AuthenticationHeaderValue("Discogs", $"token={_options.Token}");

        using var response = await _http.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();

        var body = await response.Content.ReadFromJsonAsync<T>(ct);
        return body ?? throw new HttpRequestException("Respuesta vacía de Discogs.");
    }

    public Task<DiscogsSearchResponse> SearchReleasesAsync(string query, CancellationToken ct) =>
        GetAsync<DiscogsSearchResponse>(
            $"database/search?q={Uri.EscapeDataString(query)}&type=release&per_page=10", ct);

    public Task<DiscogsCollectionResponse> GetCollectionPageAsync(int page, CancellationToken ct) =>
        GetAsync<DiscogsCollectionResponse>(
            $"users/{Uri.EscapeDataString(RequireUsername())}/collection/folders/0/releases" +
            $"?per_page=100&page={page}&sort=added&sort_order=asc", ct);
}

// --- Modelos para deserializar el JSON de Discogs (solo los campos que usamos) ---

public sealed record DiscogsSearchResponse(
    [property: JsonPropertyName("results")] List<DiscogsSearchResult>? Results);

public sealed record DiscogsSearchResult(
    [property: JsonPropertyName("id")] int Id,
    [property: JsonPropertyName("title")] string? Title,
    // El año suele llegar como texto ("1959"), pero JsonElement tolera también un número.
    [property: JsonPropertyName("year")] JsonElement? Year,
    [property: JsonPropertyName("country")] string? Country,
    [property: JsonPropertyName("label")] List<string>? Label,
    [property: JsonPropertyName("genre")] List<string>? Genre,
    [property: JsonPropertyName("format")] List<string>? Format,
    [property: JsonPropertyName("cover_image")] string? CoverImage);

public sealed record DiscogsCollectionResponse(
    [property: JsonPropertyName("pagination")] DiscogsPagination? Pagination,
    [property: JsonPropertyName("releases")] List<DiscogsCollectionRelease>? Releases);

public sealed record DiscogsPagination(
    [property: JsonPropertyName("pages")] int Pages);

public sealed record DiscogsCollectionRelease(
    [property: JsonPropertyName("id")] int Id,
    [property: JsonPropertyName("instance_id")] long InstanceId,
    [property: JsonPropertyName("date_added")] DateTimeOffset? DateAdded,
    [property: JsonPropertyName("basic_information")] DiscogsBasicInformation? BasicInformation);

public sealed record DiscogsBasicInformation(
    [property: JsonPropertyName("title")] string? Title,
    [property: JsonPropertyName("year")] int? Year,
    [property: JsonPropertyName("cover_image")] string? CoverImage,
    [property: JsonPropertyName("artists")] List<DiscogsArtist>? Artists,
    [property: JsonPropertyName("formats")] List<DiscogsFormat>? Formats,
    [property: JsonPropertyName("genres")] List<string>? Genres,
    [property: JsonPropertyName("labels")] List<DiscogsLabel>? Labels);

public sealed record DiscogsArtist(
    [property: JsonPropertyName("name")] string? Name,
    [property: JsonPropertyName("join")] string? Join);

public sealed record DiscogsFormat(
    [property: JsonPropertyName("name")] string? Name);

public sealed record DiscogsLabel(
    [property: JsonPropertyName("name")] string? Name);

using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;

namespace ProyectoDisco.Api.Discogs;

// HttpClient tipado para la API de Discogs. Solo se ocupa de hablar con la red y deserializar;
// el mapeo a nuestros modelos lo hacen el proveedor de metadatos y el servicio de importación.
//
// Usa dos tipos de credenciales:
//  (a) Búsqueda: las de la APP (ConsumerKey/ConsumerSecret), cabecera "Discogs key=..., secret=...".
//  (b) Colección: las OAuth del USUARIO, cabecera OAuth firmada con el access token.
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

    // La cabecera Authorization se pone por petición (nunca se loguea). Lanza HttpRequestException
    // con StatusCode si la respuesta no es 2xx.
    private async Task<T> GetAsync<T>(string relativeUrl, AuthenticationHeaderValue authorization, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, relativeUrl);
        request.Headers.Authorization = authorization;

        using var response = await _http.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();

        var body = await response.Content.ReadFromJsonAsync<T>(ct);
        return body ?? throw new HttpRequestException("Respuesta vacía de Discogs.");
    }

    // (a) Búsqueda con las credenciales de la app.
    public Task<DiscogsSearchResponse> SearchReleasesAsync(string query, CancellationToken ct)
    {
        if (!_options.HasAppCredentials) throw new DiscogsNotConfiguredException();
        return GetAsync<DiscogsSearchResponse>(
            $"database/search?q={Uri.EscapeDataString(query)}&type=release&per_page=10",
            new AuthenticationHeaderValue("Discogs", $"key={_options.ConsumerKey}, secret={_options.ConsumerSecret}"),
            ct);
    }

    // (a2) Un release concreto (lista de pistas incluida), también con las credenciales de la app.
    // Lanza HttpRequestException con StatusCode NotFound si el release no existe.
    public Task<DiscogsReleaseResponse> GetReleaseAsync(int releaseId, CancellationToken ct)
    {
        if (!_options.HasAppCredentials) throw new DiscogsNotConfiguredException();
        return GetAsync<DiscogsReleaseResponse>(
            $"releases/{releaseId}",
            new AuthenticationHeaderValue("Discogs", $"key={_options.ConsumerKey}, secret={_options.ConsumerSecret}"),
            ct);
    }

    // (b) Colección del usuario, firmada con SU access token. Un 401 significa que revocó el acceso.
    public async Task<DiscogsCollectionResponse> GetCollectionPageAsync(
        DiscogsUserCredentials credentials, int page, CancellationToken ct)
    {
        if (!_options.HasAppCredentials) throw new DiscogsNotConfiguredException();
        try
        {
            return await GetAsync<DiscogsCollectionResponse>(
                $"users/{Uri.EscapeDataString(credentials.Username)}/collection/folders/0/releases" +
                $"?per_page=100&page={page}&sort=added&sort_order=asc",
                DiscogsOAuthHeader.Create(_options.ConsumerKey!, _options.ConsumerSecret!,
                    token: credentials.AccessToken, tokenSecret: credentials.AccessTokenSecret),
                ct);
        }
        catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.Unauthorized)
        {
            throw new DiscogsReconnectRequiredException();
        }
    }

    // (b2) Lista de deseos (wantlist) del usuario: mismo patrón y misma firma OAuth que la colección.
    public async Task<DiscogsWantsResponse> GetWantsPageAsync(
        DiscogsUserCredentials credentials, int page, CancellationToken ct)
    {
        if (!_options.HasAppCredentials) throw new DiscogsNotConfiguredException();
        try
        {
            return await GetAsync<DiscogsWantsResponse>(
                $"users/{Uri.EscapeDataString(credentials.Username)}/wants?per_page=100&page={page}",
                DiscogsOAuthHeader.Create(_options.ConsumerKey!, _options.ConsumerSecret!,
                    token: credentials.AccessToken, tokenSecret: credentials.AccessTokenSecret),
                ct);
        }
        catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.Unauthorized)
        {
            throw new DiscogsReconnectRequiredException();
        }
    }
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

public sealed record DiscogsReleaseResponse(
    [property: JsonPropertyName("tracklist")] List<DiscogsTrack>? Tracklist,
    [property: JsonPropertyName("videos")] List<DiscogsVideo>? Videos);

// Vídeo enlazado en el release (casi siempre de YouTube). `duration` va en segundos.
public sealed record DiscogsVideo(
    [property: JsonPropertyName("uri")] string? Uri,
    [property: JsonPropertyName("title")] string? Title,
    [property: JsonPropertyName("duration")] int? Duration,
    [property: JsonPropertyName("embed")] bool? Embed);

// 	ype_ es "track", "heading" (encabezado de cara) o "index" (pista con sub-pistas).
public sealed record DiscogsTrack(
    [property: JsonPropertyName("position")] string? Position,
    [property: JsonPropertyName("type_")] string? Type,
    [property: JsonPropertyName("title")] string? Title,
    [property: JsonPropertyName("duration")] string? Duration,
    [property: JsonPropertyName("sub_tracks")] List<DiscogsTrack>? SubTracks);

public sealed record DiscogsCollectionResponse(
    [property: JsonPropertyName("pagination")] DiscogsPagination? Pagination,
    [property: JsonPropertyName("releases")] List<DiscogsCollectionRelease>? Releases);

// La wantlist devuelve "wants" (en vez de "releases"). Cada item trae el id del release y su basic_information
// (mismo formato que en la colección); rating y notes no los usamos.
public sealed record DiscogsWantsResponse(
    [property: JsonPropertyName("pagination")] DiscogsPagination? Pagination,
    [property: JsonPropertyName("wants")] List<DiscogsWant>? Wants);

public sealed record DiscogsWant(
    [property: JsonPropertyName("id")] int Id,
    [property: JsonPropertyName("date_added")] DateTimeOffset? DateAdded,
    [property: JsonPropertyName("basic_information")] DiscogsBasicInformation? BasicInformation);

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

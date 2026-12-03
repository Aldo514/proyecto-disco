using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace ProyectoDisco.Api.Discogs;

// Resultado de completar el flujo: lo que hay que guardar de la cuenta vinculada.
public sealed record DiscogsOAuthResult(string Username, string AccessToken, string AccessTokenSecret);

// Flujo OAuth 1.0a con Discogs (ver el diagrama en backend/README.md):
//   1. StartAsync: pide un "request token" y devuelve la URL donde el usuario autoriza la app.
//   2. (el usuario autoriza en discogs.com y vuelve a nuestro callback con oauth_token y oauth_verifier)
//   3. CompleteAsync: cambia request token + verifier por el "access token" definitivo y consulta la identidad.
public class DiscogsOAuthService
{
    private static readonly TimeSpan PendingLifetime = TimeSpan.FromMinutes(15);

    private readonly HttpClient _http;
    private readonly DiscogsOptions _options;
    private readonly IMemoryCache _cache;

    // Lo que recordamos entre el paso 1 y el callback: quién inició el flujo y el secreto del request token.
    private sealed record PendingAuthorization(string UserId, string TokenSecret);

    public DiscogsOAuthService(HttpClient http, IOptions<DiscogsOptions> options, IMemoryCache cache)
    {
        _http = http;
        _options = options.Value;
        _cache = cache;
        _http.BaseAddress = new Uri("https://api.discogs.com/");
        _http.DefaultRequestHeaders.UserAgent.ParseAdd(_options.UserAgent);
    }

    private static string CacheKey(string requestToken) => $"discogs:oauth:{requestToken}";

    // Paso 1. Devuelve la URL de autorización de Discogs a la que hay que enviar al usuario.
    public async Task<string> StartAsync(string userId, string callbackUrl, CancellationToken ct)
    {
        if (!_options.HasAppCredentials) throw new DiscogsNotConfiguredException();

        using var request = new HttpRequestMessage(HttpMethod.Get, "oauth/request_token");
        request.Headers.Authorization = DiscogsOAuthHeader.Create(
            _options.ConsumerKey!, _options.ConsumerSecret!, callback: callbackUrl);

        var form = await SendFormAsync(request, ct);
        if (!form.TryGetValue("oauth_token", out var token) || !form.TryGetValue("oauth_token_secret", out var secret))
            throw new HttpRequestException("Respuesta inesperada de Discogs al pedir el request token.");

        // El secreto del request token NO viaja por el navegador: se queda aquí, en memoria, 15 minutos.
        _cache.Set(CacheKey(token), new PendingAuthorization(userId, secret), PendingLifetime);

        return $"https://www.discogs.com/oauth/authorize?oauth_token={Uri.EscapeDataString(token)}";
    }

    // Pasos 3-5: tras el callback. Lanza DiscogsOAuthException con un código corto si algo no cuadra.
    public async Task<DiscogsOAuthResult> CompleteAsync(
        string userId, string? requestToken, string? verifier, CancellationToken ct)
    {
        if (!_options.HasAppCredentials) throw new DiscogsNotConfiguredException();

        // Sin token o sin verifier: el usuario pulsó "Deny" (o la petición está mal formada).
        if (string.IsNullOrWhiteSpace(requestToken) || string.IsNullOrWhiteSpace(verifier))
        {
            if (!string.IsNullOrWhiteSpace(requestToken)) _cache.Remove(CacheKey(requestToken));
            throw new DiscogsOAuthException("denied", "El usuario no ha autorizado la conexión.");
        }

        if (!_cache.TryGetValue(CacheKey(requestToken), out PendingAuthorization? pending) || pending is null)
            throw new DiscogsOAuthException("expired", "La autorización ha caducado o no existe.");

        // Defensa: el flujo debe terminarlo el mismo usuario que lo empezó (no se consume la entrada).
        if (pending.UserId != userId)
            throw new DiscogsOAuthException("invalid", "La autorización pertenece a otro usuario.");

        // De un solo uso: se consume ya, haya éxito o no.
        _cache.Remove(CacheKey(requestToken));

        // Paso 4: access token. Firma con el secreto del request token.
        using var accessRequest = new HttpRequestMessage(HttpMethod.Post, "oauth/access_token");
        accessRequest.Headers.Authorization = DiscogsOAuthHeader.Create(
            _options.ConsumerKey!, _options.ConsumerSecret!,
            token: requestToken, tokenSecret: pending.TokenSecret, verifier: verifier);
        accessRequest.Content = new StringContent("", null, "application/x-www-form-urlencoded");

        Dictionary<string, string> form;
        try { form = await SendFormAsync(accessRequest, ct); }
        catch (HttpRequestException) { throw new DiscogsOAuthException("discogs_error", "Discogs rechazó el intercambio."); }

        if (!form.TryGetValue("oauth_token", out var accessToken) || !form.TryGetValue("oauth_token_secret", out var accessSecret))
            throw new DiscogsOAuthException("discogs_error", "Respuesta inesperada de Discogs.");

        // Paso 5: identidad (¿qué usuario de Discogs es?), firmada ya con el access token.
        using var identityRequest = new HttpRequestMessage(HttpMethod.Get, "oauth/identity");
        identityRequest.Headers.Authorization = DiscogsOAuthHeader.Create(
            _options.ConsumerKey!, _options.ConsumerSecret!, token: accessToken, tokenSecret: accessSecret);

        string? username;
        try
        {
            using var response = await _http.SendAsync(identityRequest, ct);
            response.EnsureSuccessStatusCode();
            using var json = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
            username = json.RootElement.TryGetProperty("username", out var u) ? u.GetString() : null;
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException)
        {
            throw new DiscogsOAuthException("discogs_error", "No se pudo obtener la identidad en Discogs.");
        }

        if (string.IsNullOrWhiteSpace(username))
            throw new DiscogsOAuthException("discogs_error", "Discogs no devolvió el nombre de usuario.");

        return new DiscogsOAuthResult(username, accessToken, accessSecret);
    }

    // Las respuestas de los pasos 1 y 4 son "form-encoded" (clave=valor&clave=valor), no JSON.
    private async Task<Dictionary<string, string>> SendFormAsync(HttpRequestMessage request, CancellationToken ct)
    {
        using var response = await _http.SendAsync(request, ct);
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadAsStringAsync(ct);
        return QueryHelpers.ParseQuery(body).ToDictionary(kv => kv.Key, kv => kv.Value.ToString());
    }
}

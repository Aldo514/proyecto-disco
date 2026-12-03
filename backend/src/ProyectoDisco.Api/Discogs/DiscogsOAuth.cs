using System.Net.Http.Headers;

namespace ProyectoDisco.Api.Discogs;

// Credenciales OAuth de un usuario ya descifradas (viven solo en memoria durante la petición).
public sealed record DiscogsUserCredentials(string Username, string AccessToken, string AccessTokenSecret);

// Construcción de la cabecera Authorization de OAuth 1.0a con firma PLAINTEXT.
//
// OAuth 1.0a en una frase: en vez de pedir al usuario su contraseña de Discogs, nuestra app obtiene
// un "access token" que el propio usuario autoriza en la web de Discogs. Cada petición se "firma"
// para demostrar que viene de nuestra app (consumer secret) y de ese usuario (token secret).
// Hay varios métodos de firma; PLAINTEXT es el más simple (la "firma" es los dos secretos unidos
// por '&') y solo es seguro sobre HTTPS, que es lo que usa api.discogs.com.
public static class DiscogsOAuthHeader
{
    public static AuthenticationHeaderValue Create(
        string consumerKey, string consumerSecret,
        string? token = null, string? tokenSecret = null,
        string? callback = null, string? verifier = null)
    {
        var parameters = new List<(string Name, string Value)>
        {
            ("oauth_consumer_key", consumerKey),
            // Nonce: valor único por petición para evitar repeticiones (replay).
            ("oauth_nonce", Guid.NewGuid().ToString("N")),
            // PLAINTEXT: "{consumerSecret}&{tokenSecret}" (el tokenSecret va vacío al pedir el request token).
            // Los valores en la cabecera van codificados con porcentaje (el '&' pasa a %26).
            ("oauth_signature", $"{Uri.EscapeDataString(consumerSecret)}&{Uri.EscapeDataString(tokenSecret ?? "")}"),
            ("oauth_signature_method", "PLAINTEXT"),
            ("oauth_timestamp", DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString())
        };
        if (token is not null) parameters.Add(("oauth_token", token));
        if (callback is not null) parameters.Add(("oauth_callback", callback));
        if (verifier is not null) parameters.Add(("oauth_verifier", verifier));

        var value = string.Join(", ", parameters.Select(p => $"{p.Name}=\"{Uri.EscapeDataString(p.Value)}\""));
        return new AuthenticationHeaderValue("OAuth", value);
    }
}

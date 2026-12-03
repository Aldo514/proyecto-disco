using ProyectoDisco.Api.Common;

namespace ProyectoDisco.Api.Metadata;

// Un DelegatingHandler es un "eslabón" de la cadena por la que pasa cada petición de un HttpClient
// (como un middleware, pero para peticiones salientes). Este eslabón garantiza como máximo
// 1 petición por segundo hacia MusicBrainz en TODO el proceso.
//
// Se registra después del handler de resiliencia, así que cada REINTENTO también pasa por aquí
// y respeta el límite.
public class MusicBrainzRateLimitHandler(MusicBrainzRateLimiter limiter) : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        await limiter.WaitForTurnAsync(cancellationToken);
        return await base.SendAsync(request, cancellationToken);
    }
}

// Limitador propio de MusicBrainz: 1 petición/segundo. La lógica está en MinIntervalRateLimiter.
// Es SINGLETON (una única instancia para toda la aplicación): el estado compartido es lo que
// permite coordinar todas las peticiones concurrentes. El HttpClient/handler en sí es transitorio.
public class MusicBrainzRateLimiter() : MinIntervalRateLimiter(TimeSpan.FromSeconds(1));

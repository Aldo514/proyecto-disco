using ProyectoDisco.Api.Common;

namespace ProyectoDisco.Api.Discogs;

// Discogs permite 60 peticiones/min con token: limitamos a ~1 por segundo.
// Singleton propio (independiente del de MusicBrainz).
public class DiscogsRateLimiter() : MinIntervalRateLimiter(TimeSpan.FromSeconds(1));

// Eslabón de la cadena del HttpClient: cada petición (y cada reintento) espera su turno.
public class DiscogsRateLimitHandler(DiscogsRateLimiter limiter) : DelegatingHandler
{
    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        await limiter.WaitForTurnAsync(cancellationToken);
        return await base.SendAsync(request, cancellationToken);
    }
}

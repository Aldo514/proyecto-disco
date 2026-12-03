using Microsoft.Extensions.Http.Resilience;
using Polly;

namespace ProyectoDisco.Api.Metadata;

// Registro de MusicBrainz como proveedor de metadatos. Actualmente NO se llama desde Program.cs
// (se usa Discogs); se conserva para poder volver a MusicBrainz cambiando una línea.
public static class MusicBrainzRegistration
{
    public static IServiceCollection AddMusicBrainz(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton<MusicBrainzRateLimiter>();
        services.AddTransient<MusicBrainzRateLimitHandler>();

        // MusicBrainz exige un User-Agent con el formato "App/versión ( contacto )".
        var client = services.AddHttpClient<IMetadataProvider, MusicBrainzProvider>(c =>
            c.DefaultRequestHeaders.UserAgent.ParseAdd(configuration["MusicBrainz:UserAgent"] ?? "ProyectoDisco/0.1"));

        // Se registra ANTES que el limitador: así cada reintento vuelve a pasar por él.
        client.AddResilienceHandler("musicbrainz", pipeline =>
        {
            pipeline.AddTimeout(TimeSpan.FromSeconds(15)); // Plazo total, reintentos incluidos
            pipeline.AddRetry(new HttpRetryStrategyOptions
            {
                MaxRetryAttempts = 3,
                Delay = TimeSpan.FromSeconds(1),
                BackoffType = DelayBackoffType.Exponential,
                UseJitter = true,
                ShouldRetryAfterHeader = true
            });
            pipeline.AddTimeout(TimeSpan.FromSeconds(10)); // Plazo de cada intento
        });
        client.AddHttpMessageHandler<MusicBrainzRateLimitHandler>();

        return services;
    }
}

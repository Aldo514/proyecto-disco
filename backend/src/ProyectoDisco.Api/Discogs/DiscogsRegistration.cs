using Microsoft.Extensions.Http.Resilience;
using Polly;
using ProyectoDisco.Api.Metadata;

namespace ProyectoDisco.Api.Discogs;

public static class DiscogsRegistration
{
    public static IServiceCollection AddDiscogs(this IServiceCollection services, IConfiguration configuration)
    {
        // Enlaza la sección "Discogs" (appsettings + user-secrets) con DiscogsOptions.
        services.Configure<DiscogsOptions>(configuration.GetSection(DiscogsOptions.SectionName));

        services.AddSingleton<DiscogsRateLimiter>();
        services.AddTransient<DiscogsRateLimitHandler>();

        // Dos HttpClient tipados (API de datos y flujo OAuth) con la misma resiliencia y el mismo
        // limitador (singleton: comparten el ritmo de 1 petición/segundo).
        services.AddHttpClient<DiscogsClient>().AddDiscogsPipeline();
        services.AddHttpClient<DiscogsOAuthService>().AddDiscogsPipeline();

        services.AddScoped<DiscogsAccountService>();
        services.AddScoped<IMetadataProvider, DiscogsMetadataProvider>();
        services.AddScoped<DiscogsImportService>();
        return services;
    }

    // Sin client.Timeout: los plazos los gestiona la política de resiliencia.
    private static void AddDiscogsPipeline(this IHttpClientBuilder client)
    {
        // Se registra ANTES que el limitador: cada reintento vuelve a pasar por él.
        client.AddResilienceHandler("discogs", pipeline =>
        {
            // Plazo total por llamada (reintentos y esperas incluidos).
            pipeline.AddTimeout(TimeSpan.FromSeconds(30));
            pipeline.AddRetry(new HttpRetryStrategyOptions
            {
                MaxRetryAttempts = 3,
                Delay = TimeSpan.FromSeconds(2),
                BackoffType = DelayBackoffType.Exponential,
                UseJitter = true,
                // Por defecto reintenta ante 5xx, 408, 429 y errores de red; con Retry-After usa esa espera.
                ShouldRetryAfterHeader = true
            });
            pipeline.AddTimeout(TimeSpan.FromSeconds(10)); // Plazo de cada intento
        });
        client.AddHttpMessageHandler<DiscogsRateLimitHandler>();
    }
}

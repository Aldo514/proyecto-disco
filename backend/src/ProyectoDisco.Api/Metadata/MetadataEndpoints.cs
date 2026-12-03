using Microsoft.AspNetCore.Http.HttpResults;
using ProyectoDisco.Api.Discogs;

namespace ProyectoDisco.Api.Metadata;

public static class MetadataEndpoints
{
    public static IEndpointRouteBuilder MapMetadataEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/metadata").WithTags("Metadata").RequireAuthorization();

        group.MapGet("/search", Search)
            .ProducesProblem(StatusCodes.Status502BadGateway)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return app;
    }

    // GET /api/metadata/search?query=kind of blue
    private static async Task<Results<Ok<IReadOnlyList<MetadataResult>>, ValidationProblem, ProblemHttpResult>> Search(
        string? query, IMetadataProvider provider, ILogger<DiscogsMetadataProvider> logger, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(query) || query.Trim().Length < 2)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["query"] = ["El parámetro 'query' es obligatorio y debe tener al menos 2 caracteres."]
            });
        }

        try
        {
            return TypedResults.Ok(await provider.SearchAsync(query.Trim(), ct));
        }
        // Falta de configuración (503) o fallo de red/timeout/código no exitoso de Discogs (502).
        catch (Exception ex) when (DiscogsErrors.IsHandled(ex, ct))
        {
            return DiscogsErrors.ToProblem(ex, isCollection: false, logger, ct)!;
        }
    }
}

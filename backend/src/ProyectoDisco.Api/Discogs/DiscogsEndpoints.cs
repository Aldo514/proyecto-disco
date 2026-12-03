using Microsoft.AspNetCore.Http.HttpResults;

namespace ProyectoDisco.Api.Discogs;

public static class DiscogsEndpoints
{
    public static IEndpointRouteBuilder MapDiscogsEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/discogs").WithTags("Discogs");

        group.MapGet("/import/preview", Preview)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status502BadGateway)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        group.MapPost("/import", Import)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status502BadGateway)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return app;
    }

    // GET /api/discogs/import/preview: cuenta qué se importaría, sin guardar nada.
    private static async Task<Results<Ok<ImportPreviewResponse>, ProblemHttpResult>> Preview(
        DiscogsImportService service, ILogger<DiscogsImportService> logger, CancellationToken ct)
    {
        try
        {
            return TypedResults.Ok(await service.PreviewAsync(ct));
        }
        // "when" con una función auxiliar: solo capturamos las excepciones que sabemos traducir.
        catch (Exception ex) when (DiscogsErrors.IsHandled(ex, ct))
        {
            return DiscogsErrors.ToProblem(ex, true, logger, ct)!;
        }
    }

    // POST /api/discogs/import: importa lo nuevo. Idempotente: repetirlo no duplica.
    private static async Task<Results<Ok<ImportResultResponse>, ProblemHttpResult>> Import(
        DiscogsImportService service, ILogger<DiscogsImportService> logger, CancellationToken ct)
    {
        try
        {
            return TypedResults.Ok(await service.ImportAsync(ct));
        }
        catch (Exception ex) when (DiscogsErrors.IsHandled(ex, ct))
        {
            return DiscogsErrors.ToProblem(ex, true, logger, ct)!;
        }
    }
}

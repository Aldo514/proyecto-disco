using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.Options;
using ProyectoDisco.Api.Auth;

namespace ProyectoDisco.Api.Discogs;

// Estado de la vinculación con Discogs del usuario actual.
public record DiscogsConnectionResponse(bool Connected, string? Username, DateTime? ConnectedAt);

// URL a la que el frontend debe enviar al usuario para autorizar la app en discogs.com.
public record DiscogsConnectResponse(string AuthorizeUrl);

public static class DiscogsEndpoints
{
    public static IEndpointRouteBuilder MapDiscogsEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/discogs").WithTags("Discogs").RequireAuthorization();

        group.MapGet("/connection", GetConnection);
        group.MapPost("/connect", Connect)
            .ProducesProblem(StatusCodes.Status502BadGateway)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        // Redirige (302) al frontend: no es una ruta de datos para fetch, sino a la que vuelve el navegador.
        group.MapGet("/callback", Callback)
            .ExcludeFromDescription();
        group.MapDelete("/connection", Disconnect);

        group.MapGet("/import/preview", Preview)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status502BadGateway)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        group.MapPost("/import", Import)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status502BadGateway)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        // Lista de deseos de Discogs: mismo patrón y mismos errores que la colección.
        group.MapGet("/wantlist/preview", WantlistPreview)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status502BadGateway)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        group.MapPost("/wantlist/import", WantlistImport)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .ProducesProblem(StatusCodes.Status502BadGateway)
            .ProducesProblem(StatusCodes.Status503ServiceUnavailable);

        return app;
    }

    // GET /api/discogs/wantlist/preview: qué deseos se importarían, sin guardar nada.
    private static async Task<Results<Ok<WantlistPreviewResponse>, ProblemHttpResult>> WantlistPreview(
        DiscogsImportService service, ClaimsPrincipal user, ILogger<DiscogsImportService> logger, CancellationToken ct)
    {
        try
        {
            return TypedResults.Ok(await service.WantlistPreviewAsync(user.GetUserId(), ct));
        }
        catch (Exception ex) when (DiscogsErrors.IsHandled(ex, ct))
        {
            return DiscogsErrors.ToProblem(ex, true, logger, ct)!;
        }
    }

    // POST /api/discogs/wantlist/import: crea los deseos nuevos (Wanted, prioridad Medium). Idempotente.
    private static async Task<Results<Ok<WantlistImportResultResponse>, ProblemHttpResult>> WantlistImport(
        DiscogsImportService service, ClaimsPrincipal user, ILogger<DiscogsImportService> logger, CancellationToken ct)
    {
        try
        {
            return TypedResults.Ok(await service.WantlistImportAsync(user.GetUserId(), ct));
        }
        catch (Exception ex) when (DiscogsErrors.IsHandled(ex, ct))
        {
            return DiscogsErrors.ToProblem(ex, true, logger, ct)!;
        }
    }

    // GET /api/discogs/connection:¿tiene el usuario una cuenta de Discogs vinculada?
    private static async Task<Ok<DiscogsConnectionResponse>> GetConnection(
        DiscogsAccountService accounts, ClaimsPrincipal user, CancellationToken ct)
    {
        var account = await accounts.FindAsync(user.GetUserId(), ct);
        return TypedResults.Ok(account is null
            ? new DiscogsConnectionResponse(false, null, null)
            : new DiscogsConnectionResponse(true, account.DiscogsUsername,
                DateTime.SpecifyKind(account.ConnectedAt, DateTimeKind.Utc)));
    }

    // Dirección a la que Discogs devolverá al usuario tras autorizar. Apunta al ORIGEN DEL FRONTEND
    // (en desarrollo el proxy de Vite reenvía /api a esta API): así el navegador llega con la misma
    // cookie de sesión y sabemos qué usuario está volviendo.
    private static string FrontendUrl(IConfiguration config) =>
        (config["App:FrontendUrl"] ?? "http://localhost:5173").TrimEnd('/');

    // POST /api/discogs/connect: paso 1 del flujo OAuth. Devuelve la URL de autorización de Discogs.
    private static async Task<Results<Ok<DiscogsConnectResponse>, ProblemHttpResult>> Connect(
        DiscogsOAuthService oauth, ClaimsPrincipal user, IConfiguration config,
        ILogger<DiscogsOAuthService> logger, CancellationToken ct)
    {
        try
        {
            var callback = $"{FrontendUrl(config)}/api/discogs/callback";
            return TypedResults.Ok(new DiscogsConnectResponse(await oauth.StartAsync(user.GetUserId(), callback, ct)));
        }
        catch (Exception ex) when (DiscogsErrors.IsHandled(ex, ct))
        {
            return DiscogsErrors.ToProblem(ex, false, logger, ct)!;
        }
    }

    // GET /api/discogs/callback?oauth_token=&oauth_verifier=: Discogs devuelve aquí al usuario (vía el
    // navegador). Completa el flujo y redirige al perfil. Los tokens NUNCA van en la URL de redirección
    // ni en los logs: solo un código corto de error.
    private static async Task<RedirectHttpResult> Callback(
        DiscogsOAuthService oauth, DiscogsAccountService accounts, ClaimsPrincipal user, IConfiguration config,
        ILogger<DiscogsOAuthService> logger, CancellationToken ct,
        string? oauth_token = null, string? oauth_verifier = null)
    {
        var profile = $"{FrontendUrl(config)}/profile";
        try
        {
            var userId = user.GetUserId();
            var result = await oauth.CompleteAsync(userId, oauth_token, oauth_verifier, ct);
            await accounts.SaveAsync(userId, result.Username, result.AccessToken, result.AccessTokenSecret, ct);
            return TypedResults.Redirect($"{profile}?discogs=connected");
        }
        catch (DiscogsOAuthException ex)
        {
            logger.LogWarning("Vinculación con Discogs fallida: {Reason}", ex.Code);
            return TypedResults.Redirect($"{profile}?discogs=error&reason={ex.Code}");
        }
        catch (DiscogsNotConfiguredException)
        {
            return TypedResults.Redirect($"{profile}?discogs=error&reason=not_configured");
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
        {
            logger.LogError("Error de red al vincular con Discogs: {Type}", ex.GetType().Name);
            return TypedResults.Redirect($"{profile}?discogs=error&reason=discogs_error");
        }
    }

    // DELETE /api/discogs/connection: desvincula la cuenta. Los discos ya importados se conservan.
    private static async Task<NoContent> Disconnect(
        DiscogsAccountService accounts, ClaimsPrincipal user, CancellationToken ct)
    {
        await accounts.DeleteAsync(user.GetUserId(), ct);
        return TypedResults.NoContent();
    }

    // GET /api/discogs/import/preview: cuenta qué se importaría, sin guardar nada.
    private static async Task<Results<Ok<ImportPreviewResponse>, ProblemHttpResult>> Preview(
        DiscogsImportService service, ClaimsPrincipal user, ILogger<DiscogsImportService> logger, CancellationToken ct)
    {
        try
        {
            return TypedResults.Ok(await service.PreviewAsync(user.GetUserId(), ct));
        }
        // "when" con una función auxiliar: solo capturamos las excepciones que sabemos traducir.
        catch (Exception ex) when (DiscogsErrors.IsHandled(ex, ct))
        {
            return DiscogsErrors.ToProblem(ex, true, logger, ct)!;
        }
    }

    // POST /api/discogs/import: importa lo nuevo. Idempotente: repetirlo no duplica.
    private static async Task<Results<Ok<ImportResultResponse>, ProblemHttpResult>> Import(
        DiscogsImportService service, ClaimsPrincipal user, ILogger<DiscogsImportService> logger, CancellationToken ct)
    {
        try
        {
            return TypedResults.Ok(await service.ImportAsync(user.GetUserId(), ct));
        }
        catch (Exception ex) when (DiscogsErrors.IsHandled(ex, ct))
        {
            return DiscogsErrors.ToProblem(ex, true, logger, ct)!;
        }
    }
}

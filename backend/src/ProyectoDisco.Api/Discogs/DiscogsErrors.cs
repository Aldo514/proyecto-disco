using System.Net;
using Microsoft.AspNetCore.Http.HttpResults;

namespace ProyectoDisco.Api.Discogs;

// Traduce las excepciones de Discogs a respuestas ProblemDetails. Devuelve null si la excepción
// no es de las esperadas (entonces se relanza y la gestiona el manejador global: 500).
public static class DiscogsErrors
{
    // Filtro de excepciones: ¿sabemos traducir esta excepción? (sin efectos secundarios como el log).
    public static bool IsHandled(Exception ex, CancellationToken ct) =>
        ex is DiscogsNotConfiguredException or DiscogsNotConnectedException or DiscogsReconnectRequiredException
        || (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested);

    // 409 con un "code" estable en extensions para que el frontend decida qué mostrar sin parsear textos.
    private static ProblemHttpResult Conflict(string title, string detail, string code) =>
        TypedResults.Problem(
            title: title,
            detail: detail,
            statusCode: StatusCodes.Status409Conflict,
            extensions: new Dictionary<string, object?> { ["code"] = code });

    public static ProblemHttpResult? ToProblem(Exception ex, bool isCollection, ILogger logger, CancellationToken ct)
    {
        switch (ex)
        {
            case DiscogsNotConfiguredException:
                return TypedResults.Problem(
                    title: "Discogs no configurado",
                    detail: ex.Message,
                    statusCode: StatusCodes.Status503ServiceUnavailable);

            case DiscogsNotConnectedException:
                return Conflict("Cuenta de Discogs no conectada", ex.Message, "discogs_not_connected");

            case DiscogsReconnectRequiredException:
                return Conflict("Reconecta tu cuenta de Discogs", ex.Message, "discogs_reconnect");

            // Solo logueamos el código de estado, nunca cabeceras ni tokens.
            case HttpRequestException { StatusCode: HttpStatusCode.NotFound } when isCollection:
                return TypedResults.Problem(
                    title: "Usuario de Discogs no encontrado",
                    detail: "No se encontró tu usuario de Discogs. Prueba a desconectar y volver a conectar tu cuenta.",
                    statusCode: StatusCodes.Status404NotFound);

            case HttpRequestException { StatusCode: HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden } hex:
                logger.LogError("Discogs rechazó la petición ({Status})", (int?)hex.StatusCode);
                return TypedResults.Problem(
                    title: "Discogs rechazó la petición",
                    detail: isCollection
                        ? "Discogs rechazó la petición (403). Comprueba que tu colección es accesible."
                        : "Discogs rechazó las credenciales de la aplicación (401/403). Comprueba Discogs:ConsumerKey y Discogs:ConsumerSecret.",
                    statusCode: StatusCodes.Status502BadGateway);

            // TaskCanceledException sin cancelación del cliente = timeout; OperationCanceled del cliente se relanza.
            case HttpRequestException or TaskCanceledException when !ct.IsCancellationRequested:
                logger.LogError("Error consultando Discogs: {Type} {Status}", ex.GetType().Name,
                    (ex as HttpRequestException)?.StatusCode is { } s ? (int)s : null);
                return TypedResults.Problem(
                    title: "Servicio externo no disponible",
                    detail: "No se pudo consultar Discogs. Inténtalo de nuevo más tarde.",
                    statusCode: StatusCodes.Status502BadGateway);

            default:
                return null;
        }
    }
}

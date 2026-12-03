using System.Net;
using Microsoft.AspNetCore.Http.HttpResults;

namespace ProyectoDisco.Api.Discogs;

// Traduce las excepciones de Discogs a respuestas ProblemDetails. Devuelve null si la excepción
// no es de las esperadas (entonces se relanza y la gestiona el manejador global: 500).
public static class DiscogsErrors
{
    // Filtro de excepciones: ¿sabemos traducir esta excepción? (sin efectos secundarios como el log).
    public static bool IsHandled(Exception ex, CancellationToken ct) =>
        ex is DiscogsNotConfiguredException
        || (ex is HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested);

    public static ProblemHttpResult? ToProblem(Exception ex, bool isCollection, ILogger logger, CancellationToken ct)
    {
        switch (ex)
        {
            case DiscogsNotConfiguredException:
                return TypedResults.Problem(
                    title: "Discogs no configurado",
                    detail: ex.Message,
                    statusCode: StatusCodes.Status503ServiceUnavailable);

            // Solo logueamos el código de estado, nunca cabeceras ni el token.
            case HttpRequestException { StatusCode: HttpStatusCode.NotFound } when isCollection:
                return TypedResults.Problem(
                    title: "Usuario de Discogs no encontrado",
                    detail: "No existe el usuario de Discogs configurado en Discogs:Username.",
                    statusCode: StatusCodes.Status404NotFound);

            case HttpRequestException { StatusCode: HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden } hex:
                logger.LogError("Discogs rechazó la petición ({Status})", (int?)hex.StatusCode);
                return TypedResults.Problem(
                    title: "Discogs rechazó la petición",
                    detail: "Discogs rechazó el token (401/403). Comprueba que Discogs:Token es válido y que la colección es accesible con ese token.",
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

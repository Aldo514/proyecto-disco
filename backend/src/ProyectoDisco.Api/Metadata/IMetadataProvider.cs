using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Metadata;

// Resultado normalizado de una búsqueda de metadatos, independiente del servicio externo.
public record MetadataResult(
    string Source,
    string ExternalId,
    string Title,
    string Artist,
    int? Year,
    DiscFormat? Format,
    string? Country,
    string? Label,
    string? CoverUrl,
    string? Genre = null);

// Abstracción sobre los servicios externos de metadatos (hoy Discogs).
// Los endpoints dependen de la interfaz, no de la implementación concreta.
//
// Cómo volver a MusicBrainz: MusicBrainzProvider sigue en el código pero no está registrado.
// En Program.cs, sustituye builder.Services.AddDiscogs(...) por builder.Services.AddMusicBrainz(builder.Configuration)
// (ver MusicBrainzRegistration.cs, que conserva el HttpClient, la resiliencia y el limitador).
public interface IMetadataProvider
{
    Task<IReadOnlyList<MetadataResult>> SearchAsync(string query, CancellationToken ct);
}

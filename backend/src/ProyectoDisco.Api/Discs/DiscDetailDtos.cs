using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discs;

// DTOs de los endpoints de la ficha de un disco (solo lectura; no se guarda nada en la base de datos).

// Una pista de la lista de canciones. Position ("A1", "2") y Duration ("3:45") pueden faltar en Discogs.
// VideoUrl: vídeo de YouTube enlazado en Discogs para esa canción (si se pudo emparejar).
public record TrackItem(string? Position, string Title, string? Duration, string? VideoUrl = null);

// Available = false si el disco no tiene release de Discogs o Discogs no lo conoce.
public record DiscTracklistResponse(bool Available, IReadOnlyList<TrackItem> Tracks, string? TotalDuration);

public record DiscRelatedResponse(
    // Discos del mismo artista y mismo estado (Owned/Wanted) del usuario, incluido este.
    int ArtistCount,
    // Hasta 12 de esos discos, sin este, con el mismo formato que los items del listado.
    IReadOnlyList<DiscResponse> SameArtist,
    int? ArtistFirstYear,
    int? ArtistLastYear,
    // PurchaseDate si existe; si no, la fecha de alta.
    DateOnly InCollectionSince,
    // "Disco nº CollectionPosition de CollectionTotal" por fecha de alta (y Id), mismo estado.
    int CollectionPosition,
    int CollectionTotal);

// Mismos parámetros de filtro/orden que GET /api/discs (sin status, paginación: el estado lo da el disco).
public record DiscNeighborsQuery(
    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "search")] string? Search = null,
    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "format")] string? Format = null,
    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "condition")] string? Condition = null,
    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "genre")] string? Genre = null,
    [Microsoft.AspNetCore.Mvc.FromQuery(Name = "sort")] string? Sort = null);

// Position es 1-based; 0 si el disco no está en el resultado filtrado (entonces los ids son null).
public record DiscNeighborsResponse(int? PreviousId, int? NextId, int Position, int Total);
namespace ProyectoDisco.Api.Discogs;

public record ImportSampleItem(string Title, string Artist, int? Year, string Format);

public record ImportPreviewResponse(
    string Username,
    int TotalInDiscogs,
    int AlreadyImported,
    // Discos creados a mano que se vincularán con un ejemplar de Discogs (no se importan de nuevo).
    int Linked,
    int ToImport,
    List<ImportSampleItem> Sample,
    // Discos de la lista de deseos que ya están en tu colección de Discogs: se pasarán a Owned.
    int FromWishlist = 0);

public record ImportResultResponse(
    int Imported,
    int AlreadyImported,
    // Discos creados a mano que se han vinculado con un ejemplar de Discogs.
    int Linked,
    int TotalInDiscogs,
    // Deseos que se han pasado a Owned en vez de crear un disco duplicado.
    int PromotedFromWishlist = 0);

// --- Lista de deseos (wantlist) ---

public record WantlistPreviewResponse(
    string Username,
    int TotalInDiscogs,
    // Ya tienes un disco (Owned o Wanted) con el mismo release de Discogs.
    int AlreadyInCollection,
    // Coincide título+artista con un disco que ya tienes (sin vínculo con Discogs).
    int PossibleDuplicates,
    int ToImport,
    List<ImportSampleItem> Sample);

public record WantlistImportResultResponse(
    int Imported,
    int AlreadyInCollection,
    int SkippedAsDuplicates,
    int TotalInDiscogs);

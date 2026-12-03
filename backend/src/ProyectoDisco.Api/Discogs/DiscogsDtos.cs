namespace ProyectoDisco.Api.Discogs;

public record ImportSampleItem(string Title, string Artist, int? Year, string Format);

public record ImportPreviewResponse(
    string Username,
    int TotalInDiscogs,
    int AlreadyImported,
    int PossibleDuplicates,
    int ToImport,
    List<ImportSampleItem> Sample);

public record ImportResultResponse(
    int Imported,
    int AlreadyImported,
    int SkippedAsDuplicates,
    int TotalInDiscogs);

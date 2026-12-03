namespace ProyectoDisco.Api.Stats;

// DTOs de GET /api/stats. Todo el dinero va en decimal (nunca double: los binarios en coma flotante
// no representan bien 0,10 y acumulan errores de redondeo).

public record StatsSummary(
    int OwnedCount,
    int WantedCount,
    decimal TotalSpent,
    // Media solo de los discos Owned que tienen precio; 0 si no hay ninguno.
    decimal AveragePrice,
    int PricedCount,
    string Currency);

public record NameCount(string Name, int Count);

public record DecadeCount(int Decade, int Count);

public record YearPurchases(int Year, int Count, decimal Spent);

public record StatsResponse(
    StatsSummary Summary,
    List<NameCount> ByGenre,
    List<NameCount> ByFormat,
    List<DecadeCount> ByDecade,
    int UnknownYearCount,
    List<YearPurchases> PurchasesByYear,
    List<NameCount> TopArtists);

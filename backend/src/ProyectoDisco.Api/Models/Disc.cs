namespace ProyectoDisco.Api.Models;

// Entidad que EF Core convierte en la tabla "Discs".
// "required" obliga a dar valor al crear el objeto; "?" indica que admite NULL en la base de datos.
public class Disc
{
    public int Id { get; set; }

    public required string Title { get; set; }
    public required string Artist { get; set; }
    public int? Year { get; set; }
    public DiscFormat Format { get; set; }
    public string? Genre { get; set; }
    public DiscCondition Condition { get; set; }

    public decimal? Price { get; set; }
    public DateOnly? PurchaseDate { get; set; }

    public string? CoverUrl { get; set; }
    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public enum DiscFormat
{
    Vinyl,
    CD,
    Cassette,
    Digital,
    Other
}

public enum DiscCondition
{
    New,
    Used
}

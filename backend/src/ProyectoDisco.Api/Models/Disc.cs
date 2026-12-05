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
    public string? Label { get; set; }
    public DiscCondition Condition { get; set; }

    // Estado del disco: en la colección (Owned) o en la lista de deseos (Wanted).
    // Es un solo tipo de entidad con un "estado" en vez de dos tablas: un deseo y un disco comprado
    // comparten casi todos los datos, y "comprarlo" es solo cambiar el estado.
    public DiscStatus Status { get; set; } = DiscStatus.Owned;

    // Prioridad del deseo. Solo tiene sentido con Status = Wanted; en Owned siempre es NULL.
    public WishPriority? Priority { get; set; }

    public decimal? Price { get; set; }
    public DateOnly? PurchaseDate { get; set; }

    public string? CoverUrl { get; set; }
    public string? Notes { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // --- Vínculo con Discogs (NULL en los discos creados a mano) ---
    // Id del "release" (la edición del disco) en Discogs. Varios ejemplares pueden compartirlo.
    public int? DiscogsReleaseId { get; set; }
    // Id del ejemplar concreto en TU colección de Discogs: identifica de forma única cada fila
    // importada y permite sincronizar sin duplicar.
    public long? DiscogsInstanceId { get; set; }

    // --- Propietario ---
    // Clave foránea al usuario dueño del disco. Es nullable solo porque los discos creados antes de
    // existir las cuentas no tenían dueño; OrphanDiscsClaimer se los asigna al propietario.
    // Mientras sea NULL, ningún endpoint devuelve ese disco.
    public string? UserId { get; set; }
    public AppUser? User { get; set; }
}

public enum DiscFormat
{
    Vinyl,
    CD,
    Cassette,
    Digital,
    Other
}

public enum DiscStatus
{
    Owned,
    Wanted
}

public enum WishPriority
{
    High,
    Medium,
    Low
}

public enum DiscCondition
{
    New,
    Used
}

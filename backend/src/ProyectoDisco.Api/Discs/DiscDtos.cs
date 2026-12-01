using System.ComponentModel.DataAnnotations;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discs;

// DTOs (Data Transfer Objects): lo que la API recibe y devuelve.
// Separarlos de la entidad evita exponer campos internos y que el cliente pueda fijar Id o CreatedAt.
// "record" = clase inmutable con igualdad por valor, ideal para datos que solo viajan.

public record DiscResponse(
    int Id,
    string Title,
    string Artist,
    int? Year,
    DiscFormat Format,
    string? Genre,
    DiscCondition Condition,
    decimal? Price,
    DateOnly? PurchaseDate,
    string? CoverUrl,
    string? Notes,
    DateTime CreatedAt)
{
    public static DiscResponse FromEntity(Disc d) => new(
        d.Id, d.Title, d.Artist, d.Year, d.Format, d.Genre, d.Condition,
        d.Price, d.PurchaseDate, d.CoverUrl, d.Notes, d.CreatedAt);
}

// Se usa tanto para crear (POST) como para modificar (PUT).
public record DiscRequest(
    [Required, MaxLength(200)] string Title,
    [Required, MaxLength(200)] string Artist,
    [Range(1900, 2100)] int? Year,
    DiscFormat Format,
    [MaxLength(100)] string? Genre,
    DiscCondition Condition,
    [Range(0, 99999)] decimal? Price,
    DateOnly? PurchaseDate,
    [MaxLength(500), Url] string? CoverUrl,
    string? Notes);

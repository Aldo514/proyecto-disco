using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discs;

// DTOs (Data Transfer Objects): lo que la API recibe y devuelve.
// Separarlos de la entidad evita exponer campos internos y que el cliente pueda fijar Id o CreatedAt.
// "record" = clase inmutable con igualdad por valor, ideal para datos que solo viajan.

// Versión mínima de un disco para la banda decorativa del frontend: solo artista y título.
public record DiscMarqueeItem(string Artist, string Title);

public record DiscResponse(
    int Id,
    string Title,
    string Artist,
    int? Year,
    DiscFormat Format,
    string? Genre,
    string? Label,
    DiscCondition Condition,
    decimal? Price,
    DateOnly? PurchaseDate,
    string? CoverUrl,
    string? Notes,
    DateTime CreatedAt,
    int? DiscogsReleaseId,
    DiscStatus Status,
    WishPriority? Priority)
{
    public static DiscResponse FromEntity(Disc d) => new(
        d.Id, d.Title, d.Artist, d.Year, d.Format, d.Genre, d.Label, d.Condition,
        d.Price, d.PurchaseDate, d.CoverUrl, d.Notes, d.CreatedAt, d.DiscogsReleaseId, d.Status, d.Priority);
}

// Parámetros de la query string de GET /api/discs. Todos opcionales (con valores por defecto).
// [FromQuery(Name = ...)] fija el nombre en la URL y en OpenAPI en camelCase (si no, saldría PascalCase).
public record DiscListQuery(
    [FromQuery(Name = "search")] string? Search = null,
    // Format y Condition llegan como texto y se convierten a mano en el endpoint: si el enum se enlaza
    // directamente, un valor inválido provoca un 500 en vez de un 400.
    [FromQuery(Name = "format")] string? Format = null,
    [FromQuery(Name = "condition")] string? Condition = null,
    [FromQuery(Name = "genre")] string? Genre = null,
    // Owned (por defecto) o Wanted. También se parsea a mano para devolver 400 si no es válido.
    [FromQuery(Name = "status")] string? Status = null,
    [FromQuery(Name = "sort")] string? Sort = null,
    [FromQuery(Name = "page")] int Page = 1,
    [FromQuery(Name = "pageSize")] int PageSize = 30);

// Se usa tanto para crear (POST) como para modificar (PUT).
public record DiscRequest(
    [Required, MaxLength(200)] string Title,
    [Required, MaxLength(200)] string Artist,
    [Range(1900, 2100)] int? Year,
    DiscFormat Format,
    [MaxLength(100)] string? Genre,
    [MaxLength(200)] string? Label,
    DiscCondition Condition,
    [Range(0, 99999)] decimal? Price,
    DateOnly? PurchaseDate,
    [MaxLength(500), Url] string? CoverUrl,
    string? Notes,
    // Opcionales. Status: si falta, en POST es Owned y en PUT se conserva el actual.
    // Priority solo se guarda si el disco queda como Wanted; en Owned se ignora (se pone a NULL).
    DiscStatus? Status = null,
    WishPriority? Priority = null,
    // Edición (release) de Discogs elegida en el buscador. Obligatoria en POST (se valida a mano en el
    // endpoint, porque en PUT es opcional); en PUT se ignora: el vínculo con Discogs no se cambia al editar.
    int? DiscogsReleaseId = null);

// Cuerpo (opcional) de POST /api/discs/{id}/acquire: datos de la compra de un disco de la lista de deseos.
public record AcquireRequest(
    [Range(0, 99999)] decimal? Price = null,
    DateOnly? PurchaseDate = null,
    DiscCondition? Condition = null);

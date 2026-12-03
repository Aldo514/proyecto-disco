namespace ProyectoDisco.Api.Common;

// Respuesta paginada genérica. <T> es un "tipo genérico": sirve para cualquier tipo de elemento.
// Contrato JSON (camelCase): items, page, pageSize, totalCount, totalPages.
public record PagedResponse<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount, int TotalPages);

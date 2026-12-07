using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Auth;
using ProyectoDisco.Api.Common;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discs;

// Minimal APIs: en lugar de un Controller con atributos, registramos cada ruta con una lambda o un método.
// Un "método de extensión" sobre IEndpointRouteBuilder permite llamar a app.MapDiscEndpoints() desde Program.cs.
public static class DiscEndpoints
{
    public static IEndpointRouteBuilder MapDiscEndpoints(this IEndpointRouteBuilder app)
    {
        // MapGroup: todas las rutas comparten el prefijo /api/discs y la etiqueta en la documentación.
        // RequireAuthorization(): sin cookie de sesión válida, 401. Cada handler filtra además por UserId.
        var group = app.MapGroup("/api/discs").WithTags("Discs").RequireAuthorization();

        group.MapGet("/", GetAll);
        group.MapGet("/genres", GetGenres);
        group.MapGet("/marquee", GetMarquee).ProducesValidationProblem();
        // Endpoints de solo lectura de la ficha de un disco (listado de pistas, relacionados, vecinos).
        group.MapDiscDetailEndpoints();
        group.MapGet("/{id:int}", GetById).WithName("GetDiscById");
        group.MapPost("/", Create).ProducesValidationProblem();
        group.MapPut("/{id:int}", Update).ProducesValidationProblem();
        group.MapDelete("/{id:int}", Delete);
        group.MapPost("/{id:int}/acquire", Acquire).ProducesProblem(StatusCodes.Status409Conflict);

        return app;
    }

    private static readonly string[] ValidSorts = ["artist", "title", "year", "-year", "recent", "oldest", "price", "-price", "priority"];

    // Valida los parámetros de filtro/orden y compone la consulta del listado (aún sin ejecutar).
    // Lo usan GET /api/discs y GET /api/discs/{id}/neighbors. orcedStatus (neighbors) fija el estado
    // del propio disco e ignora q.Status. Si hay errores devuelve Query = null y el diccionario relleno.
    internal static (IQueryable<Disc>? Query, Dictionary<string, string[]> Errors, DiscStatus Status) BuildListQuery(
        DiscListQuery q, string userId, AppDbContext db, DiscStatus? forcedStatus = null)
    {
        // Validación manual de los parámetros de la query.
        var errors = new Dictionary<string, string[]>();
        var sort = (q.Sort ?? "artist").ToLowerInvariant();
        if (!ValidSorts.Contains(sort))
            errors["sort"] = [$"Valor no válido. Valores permitidos: {string.Join(", ", ValidSorts)}."];
        DiscFormat? format = null;
        if (!string.IsNullOrWhiteSpace(q.Format))
        {
            // IsDefined evita que "5" (número fuera del enum) se acepte como válido.
            if (Enum.TryParse<DiscFormat>(q.Format, ignoreCase: true, out var f) && Enum.IsDefined(f)) format = f;
            else errors["format"] = [$"Valor no válido. Valores permitidos: {string.Join(", ", Enum.GetNames<DiscFormat>())}."];
        }
        // Status: por defecto Owned, para que la colección no mezcle los deseos.
        var status = DiscStatus.Owned;
        if (!string.IsNullOrWhiteSpace(q.Status))
        {
            if (Enum.TryParse<DiscStatus>(q.Status, ignoreCase: true, out var st) && Enum.IsDefined(st)) status = st;
            else errors["status"] = [$"Valor no válido. Valores permitidos: {string.Join(", ", Enum.GetNames<DiscStatus>())}."];
        }
        if (sort == "priority" && status != DiscStatus.Wanted)
            errors["sort"] = ["La ordenación por prioridad solo existe con status=Wanted."];
        DiscCondition? condition = null;
        if (!string.IsNullOrWhiteSpace(q.Condition))
        {
            if (Enum.TryParse<DiscCondition>(q.Condition, ignoreCase: true, out var c) && Enum.IsDefined(c)) condition = c;
            else errors["condition"] = [$"Valor no válido. Valores permitidos: {string.Join(", ", Enum.GetNames<DiscCondition>())}."];
        }
        if (forcedStatus is not null) status = forcedStatus.Value;
        if (errors.Count > 0)
            return (null, errors, status);

        // IQueryable: la consulta se va componiendo y no se ejecuta hasta ToListAsync/CountAsync.
        // Siempre se parte de los discos del usuario autenticado.
        IQueryable<Disc> query = db.Discs.AsNoTracking().Where(d => d.UserId == userId && d.Status == status);

        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            // ILike = LIKE sin distinguir mayúsculas (solo PostgreSQL). Escapamos % y _ con "\"
            // para que el usuario los busque como texto literal y no como comodines.
            var escaped = q.Search.Trim().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
            var pattern = $"%{escaped}%";
            query = query.Where(d => EF.Functions.ILike(d.Title, pattern) || EF.Functions.ILike(d.Artist, pattern));
        }
        if (format is not null)
            query = query.Where(d => d.Format == format);
        if (condition is not null)
            query = query.Where(d => d.Condition == condition);
        if (!string.IsNullOrWhiteSpace(q.Genre))
        {
            var genre = q.Genre.Trim().ToLower();
            query = query.Where(d => d.Genre != null && d.Genre.ToLower() == genre);
        }

        // Id como desempate final para que la paginación sea estable.
        query = sort switch
        {
            "title" => query.OrderBy(d => d.Title).ThenBy(d => d.Id),
            // "== null" da false/true: ordenar por él primero deja los NULL siempre al final.
            "year" => query.OrderBy(d => d.Year == null).ThenBy(d => d.Year).ThenBy(d => d.Id),
            "-year" => query.OrderBy(d => d.Year == null).ThenByDescending(d => d.Year).ThenBy(d => d.Id),
            "recent" => query.OrderByDescending(d => d.CreatedAt).ThenBy(d => d.Id),
            "oldest" => query.OrderBy(d => d.CreatedAt).ThenBy(d => d.Id),
            // En los dos órdenes de precio, los discos sin precio van siempre al final.
            "price" => query.OrderBy(d => d.Price == null).ThenBy(d => d.Price).ThenBy(d => d.Id),
            "-price" => query.OrderBy(d => d.Price == null).ThenByDescending(d => d.Price).ThenBy(d => d.Id),
            // CASE WHEN: High=0, Medium=1, Low=2, sin prioridad=3. No se puede ordenar el texto directamente
            // (alfabéticamente "High" < "Low" < "Medium"), así que se traduce a un número.
            "priority" => query
                .OrderBy(d => d.Priority == WishPriority.High ? 0 : d.Priority == WishPriority.Medium ? 1 : d.Priority == WishPriority.Low ? 2 : 3)
                .ThenBy(d => d.Artist).ThenBy(d => d.Id),
            _ => query.OrderBy(d => d.Artist).ThenBy(d => d.Year).ThenBy(d => d.Id)
        };

        return (query, errors, status);
    }

    // GET /api/discs?search=&format=&condition=&genre=&sort=&page=&pageSize=
    // [AsParameters] agrupa los parámetros de la query string en un único record.
    // AsNoTracking: solo leemos, así que EF no necesita vigilar cambios en los objetos (más rápido).
    private static async Task<Results<Ok<PagedResponse<DiscResponse>>, ValidationProblem>> GetAll(
        [AsParameters] DiscListQuery q, ClaimsPrincipal user, AppDbContext db)
    {
        var userId = user.GetUserId();

        // La validación y la construcción de la consulta (filtros + orden) están en BuildListQuery,
        // compartido con GET /api/discs/{id}/neighbors para que ambos filtren y ordenen igual.
        var (query, errors, _) = BuildListQuery(q, userId, db);
        if (q.Page < 1)
            errors["page"] = ["Debe ser 1 o mayor."];
        if (q.PageSize is < 1 or > 100)
            errors["pageSize"] = ["Debe estar entre 1 y 100."];
        if (errors.Count > 0 || query is null)
            return TypedResults.ValidationProblem(errors);
        // Primero contamos el total (con filtros), luego pedimos solo la página: Skip/Take = OFFSET/LIMIT.
        var totalCount = await query.CountAsync();
        var items = await query
            .Skip((q.Page - 1) * q.PageSize)
            .Take(q.PageSize)
            .Select(d => DiscResponse.FromEntity(d))
            .ToListAsync();

        var totalPages = (int)Math.Ceiling(totalCount / (double)q.PageSize);
        return TypedResults.Ok(new PagedResponse<DiscResponse>(items, q.Page, q.PageSize, totalCount, totalPages));
    }

    // GET /api/discs/marquee?count=20: artista y título de discos Owned del usuario, en orden aleatorio.
    // EF.Functions.Random() se traduce a la función random() de PostgreSQL, así que el sorteo y el
    // LIMIT (Take) los hace la base de datos y no se cargan todos los discos en memoria.
    private static async Task<Results<Ok<DiscMarqueeItem[]>, ValidationProblem>> GetMarquee(
        ClaimsPrincipal user, AppDbContext db, int count = 20)
    {
        if (count is < 1 or > 50)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["count"] = ["Debe estar entre 1 y 50."]
            });
        }

        var userId = user.GetUserId();
        var items = await db.Discs
            .AsNoTracking()
            .Where(d => d.UserId == userId && d.Status == DiscStatus.Owned)
            .OrderBy(_ => EF.Functions.Random())
            .Take(count)
            .Select(d => new DiscMarqueeItem(d.Artist, d.Title))
            .ToArrayAsync();
        return TypedResults.Ok(items);
    }

    // GET /api/discs/genres?status=: géneros distintos para el desplegable de filtros, de la colección
    // (Owned, por defecto) o de la lista de deseos (Wanted). Un parámetro simple de la query se enlaza
    // por nombre; lo recibimos como texto para poder devolver 400 si no es válido.
    private static async Task<Results<Ok<string[]>, ValidationProblem>> GetGenres(
        ClaimsPrincipal user, AppDbContext db, string? status = null)
    {
        var userId = user.GetUserId();
        var discStatus = DiscStatus.Owned;
        if (!string.IsNullOrWhiteSpace(status) &&
            !(Enum.TryParse<DiscStatus>(status, ignoreCase: true, out discStatus) && Enum.IsDefined(discStatus)))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["status"] = [$"Valor no válido. Valores permitidos: {string.Join(", ", Enum.GetNames<DiscStatus>())}."]
            });
        }

        var genres = await db.Discs
            .AsNoTracking()
            .Where(d => d.UserId == userId && d.Status == discStatus && d.Genre != null && d.Genre != "")
            .Select(d => d.Genre!)
            .Distinct()
            .OrderBy(g => g)
            .ToArrayAsync();

        return TypedResults.Ok(genres);
    }

    // GET /api/discs/5
    // Results<A, B>: el método declara en su firma que puede devolver 200 o 404.
    // Así OpenAPI documenta ambas respuestas automáticamente.
    private static async Task<Results<Ok<DiscResponse>, NotFound>> GetById(int id, ClaimsPrincipal user, AppDbContext db)
    {
        // Un disco de otro usuario da 404 (no 403) para no revelar que existe.
        var userId = user.GetUserId();
        var disc = await db.Discs.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id && d.UserId == userId);

        return disc is null
            ? TypedResults.NotFound()
            : TypedResults.Ok(DiscResponse.FromEntity(disc));
    }

    // POST /api/discs
    // La validación de DiscRequest (atributos [Required], [Range]...) la hace .NET 10 antes de entrar aquí.
    private static async Task<Results<CreatedAtRoute<DiscResponse>, ValidationProblem>> Create(
        DiscRequest request, ClaimsPrincipal user, AppDbContext db)
    {
        // Todo disco nuevo (Owned o Wanted) nace de una edición de Discogs: el id es obligatorio.
        // Se valida aquí y no con [Required] porque el mismo DTO se usa en PUT, donde no se exige.
        if (request.DiscogsReleaseId is not > 0)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["discogsReleaseId"] = ["Elige el disco en el buscador de Discogs."]
            });
        }

        var disc = new Disc
        {
            UserId = user.GetUserId(),
            Title = request.Title,
            Artist = request.Artist,
            Year = request.Year,
            Format = request.Format,
            Genre = request.Genre,
            Label = request.Label,
            Condition = request.Condition,
            Price = request.Price,
            PurchaseDate = request.PurchaseDate,
            CoverUrl = request.CoverUrl,
            Notes = request.Notes,
            DiscogsReleaseId = request.DiscogsReleaseId,
            Status = request.Status ?? DiscStatus.Owned
        };
        // Solo un deseo tiene prioridad; en Owned se descarta.
        disc.Priority = disc.Status == DiscStatus.Wanted ? request.Priority : null;

        db.Discs.Add(disc);
        await db.SaveChangesAsync();

        // 201 Created + cabecera Location apuntando a GET /api/discs/{id}
        return TypedResults.CreatedAtRoute(DiscResponse.FromEntity(disc), "GetDiscById", new { id = disc.Id });
    }

    // PUT /api/discs/5
    // FirstOrDefaultAsync (sin AsNoTracking) carga la entidad CON seguimiento (tracking): EF guarda una
    // copia de sus valores originales y, en SaveChangesAsync, genera un UPDATE solo con las columnas
    // que han cambiado. No usamos FindAsync porque solo busca por clave y no permite filtrar por UserId.
    private static async Task<Results<NoContent, NotFound>> Update(
        int id, DiscRequest request, ClaimsPrincipal user, AppDbContext db)
    {
        var userId = user.GetUserId();
        var disc = await db.Discs.FirstOrDefaultAsync(d => d.Id == id && d.UserId == userId);
        if (disc is null)
        {
            return TypedResults.NotFound();
        }

        disc.Title = request.Title;
        disc.Artist = request.Artist;
        disc.Year = request.Year;
        disc.Format = request.Format;
        disc.Genre = request.Genre;
        disc.Label = request.Label;
        disc.Condition = request.Condition;
        disc.Price = request.Price;
        disc.PurchaseDate = request.PurchaseDate;
        disc.CoverUrl = request.CoverUrl;
        disc.Notes = request.Notes;
        // DiscogsReleaseId NO se toca: el vínculo con Discogs se fija al crear (o al importar) y no se
        // cambia al editar. Se ignora el valor de la petición y se conserva el de la BD; así los discos
        // antiguos sin id siguen siendo editables.
        // Si el cliente no envía status, se conserva el actual (un PUT antiguo no debe mover el disco).
        disc.Status = request.Status ?? disc.Status;
        disc.Priority = disc.Status == DiscStatus.Wanted ? request.Priority : null;

        await db.SaveChangesAsync();

        // 204 No Content: la operación fue bien y no hace falta devolver cuerpo.
        return TypedResults.NoContent();
    }

    // POST /api/discs/5/acquire: "lo he comprado". Pasa un disco de la lista de deseos a la colección.
    // El cuerpo es opcional: al declarar el parámetro como nullable, .NET no exige enviarlo.
    // Un conflicto de estado (ya es Owned) se responde con 409, no con 400: la petición es válida,
    // pero choca con el estado actual del recurso.
    private static async Task<Results<Ok<DiscResponse>, NotFound, ProblemHttpResult>> Acquire(
        int id, AcquireRequest? request, ClaimsPrincipal user, AppDbContext db)
    {
        var userId = user.GetUserId();
        var disc = await db.Discs.FirstOrDefaultAsync(d => d.Id == id && d.UserId == userId);
        if (disc is null)
            return TypedResults.NotFound();

        if (disc.Status == DiscStatus.Owned)
            return TypedResults.Problem(
                title: "El disco ya está en la colección",
                detail: "Solo se pueden adquirir los discos de la lista de deseos.",
                statusCode: StatusCodes.Status409Conflict);

        disc.Status = DiscStatus.Owned;
        disc.Priority = null;
        disc.Price = request?.Price ?? disc.Price;
        // Sin fecha indicada, se asume que la compra es hoy.
        disc.PurchaseDate = request?.PurchaseDate ?? DateOnly.FromDateTime(DateTime.Today);
        disc.Condition = request?.Condition ?? disc.Condition;

        await db.SaveChangesAsync();
        return TypedResults.Ok(DiscResponse.FromEntity(disc));
    }

    // DELETE /api/discs/5
    // ExecuteDeleteAsync (EF Core 7+) lanza un DELETE directo en la base de datos sin cargar
    // la entidad en memoria. Devuelve el número de filas borradas: 0 significa que no existía.
    private static async Task<Results<NoContent, NotFound>> Delete(int id, ClaimsPrincipal user, AppDbContext db)
    {
        var userId = user.GetUserId();
        var deleted = await db.Discs.Where(d => d.Id == id && d.UserId == userId).ExecuteDeleteAsync();

        return deleted == 0
            ? TypedResults.NotFound()
            : TypedResults.NoContent();
    }
}

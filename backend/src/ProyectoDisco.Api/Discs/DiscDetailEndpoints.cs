using System.Globalization;
using System.Net;
using System.Text;
using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using ProyectoDisco.Api.Auth;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Discogs;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discs;

// Endpoints de solo lectura de la ficha de un disco. Se registran dentro del grupo /api/discs
// (ver DiscEndpoints.MapDiscEndpoints), así que heredan RequireAuthorization() y la etiqueta "Discs".
// Un disco de otro usuario da 404 (no 403) para no revelar que existe.
public static class DiscDetailEndpoints
{
    private const int SameArtistLimit = 12;

    public static RouteGroupBuilder MapDiscDetailEndpoints(this RouteGroupBuilder group)
    {
        group.MapGet("/{id:int}/tracklist", GetTracklist).ProducesProblem(StatusCodes.Status503ServiceUnavailable);
        group.MapGet("/{id:int}/related", GetRelated);
        group.MapGet("/{id:int}/neighbors", GetNeighbors).ProducesValidationProblem();
        return group;
    }

    // GET /api/discs/{id}/tracklist
    // Lista de pistas del release de Discogs del disco. La respuesta de Discogs es la misma para todos los
    // usuarios, así que se cachea en memoria (IMemoryCache) por releaseId durante 12 h: no toca la base de datos.
    private static async Task<Results<Ok<DiscTracklistResponse>, NotFound, ProblemHttpResult>> GetTracklist(
        int id, ClaimsPrincipal user, AppDbContext db, DiscogsClient discogs, IMemoryCache cache,
        ILogger<DiscogsClient> logger, CancellationToken ct)
    {
        var userId = user.GetUserId();
        var releaseId = await db.Discs.AsNoTracking()
            .Where(d => d.Id == id && d.UserId == userId)
            .Select(d => new { d.DiscogsReleaseId })
            .FirstOrDefaultAsync(ct);
        if (releaseId is null) return TypedResults.NotFound();

        if (releaseId.DiscogsReleaseId is not { } rid)
            return TypedResults.Ok(new DiscTracklistResponse(false, [], null));

        var cacheKey = $"discogs:tracklist:{rid}";
        if (cache.TryGetValue(cacheKey, out DiscTracklistResponse? cached) && cached is not null)
            return TypedResults.Ok(cached);

        DiscTracklistResponse result;
        try
        {
            var release = await discogs.GetReleaseAsync(rid, ct);
            result = MapTracklist(release);
        }
        catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
        {
            // Discogs no conoce el release: no hay lista de pistas (no es un error del servidor).
            result = new DiscTracklistResponse(false, [], null);
        }
        catch (Exception ex) when (DiscogsErrors.IsHandled(ex, ct))
        {
            // No configurado, caído, límite de peticiones, credenciales rechazadas...: 503 sin detalles
            // internos; el motivo real solo va al log.
            logger.LogError("No se pudo obtener la lista de pistas de Discogs: {Type} {Status}",
                ex.GetType().Name, (ex as HttpRequestException)?.StatusCode is { } s ? (int)s : null);
            return TypedResults.Problem(
                title: "Lista de pistas no disponible",
                detail: "No se pudo consultar Discogs en este momento. Inténtalo de nuevo más tarde.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }

        // Solo se cachean respuestas correctas (los errores salen antes por el catch).
        cache.Set(cacheKey, result, TimeSpan.FromHours(12));
        return TypedResults.Ok(result);
    }

    private static DiscTracklistResponse MapTracklist(DiscogsReleaseResponse release)
    {
        var tracks = new List<TrackItem>();
        foreach (var t in release.Tracklist ?? [])
        {
            if (t.Type == "index")
            {
                // "index": una pista con sub-pistas (p. ej. una obra en movimientos): se aplanan.
                foreach (var sub in t.SubTracks ?? [])
                    AddTrack(tracks, sub);
            }
            else if (t.Type is null or "track")
            {
                AddTrack(tracks, t);
            }
            // "heading" (encabezado de cara o de sección) se ignora.
        }

        return new DiscTracklistResponse(true, MatchVideos(tracks, release.Videos), SumDurations(tracks));
    }

    // --- Emparejamiento canción <-> vídeo ---
    // Discogs enlaza vídeos al release, no a cada canción: solo trae una lista de vídeos con título
    // (p. ej. "Miles Davis - So What (Official Video)"). Para decidir qué vídeo es de qué canción se
    // comparan títulos normalizados: el vídeo se asigna a la canción cuyo título normalizado aparece
    // dentro del título normalizado del vídeo. Reglas contra falsos positivos:
    //  - la canción necesita ≥ 3 caracteres normalizados (si no, "I", "Go"... encajarían con todo);
    //  - la coincidencia es por palabras completas ("love" no encaja en "gloves");
    //  - cada vídeo se usa una sola vez: si varias canciones encajan, gana la de título más largo
    //    (la más específica; "Sugar" no se lleva el vídeo de "Sugar Sugar");
    //  - solo se aceptan vídeos de youtube.com / youtu.be, y se devuelven como watch?v=ID.
    private static List<TrackItem> MatchVideos(List<TrackItem> tracks, List<DiscogsVideo>? videos)
    {
        var candidates = new List<(string Url, string Title)>();
        foreach (var v in videos ?? [])
        {
            if (TryGetYouTubeUrl(v.Uri) is { } url && !string.IsNullOrWhiteSpace(v.Title))
                candidates.Add((url, $" {NormalizeTitle(v.Title)} "));
        }
        if (candidates.Count == 0) return tracks;

        var used = new HashSet<int>();
        var result = tracks.ToList();
        // Las canciones de título más largo eligen primero.
        var order = Enumerable.Range(0, tracks.Count)
            .Select(i => (Index: i, Norm: NormalizeTitle(tracks[i].Title)))
            .Where(t => t.Norm.Length >= 3)
            .OrderByDescending(t => t.Norm.Length)
            .ThenBy(t => t.Index);

        foreach (var (index, norm) in order)
        {
            var needle = $" {norm} ";
            for (var v = 0; v < candidates.Count; v++)
            {
                if (used.Contains(v) || !candidates[v].Title.Contains(needle, StringComparison.Ordinal)) continue;
                used.Add(v);
                result[index] = tracks[index] with { VideoUrl = candidates[v].Url };
                break;
            }
        }
        return result;
    }

    // Minúsculas, sin acentos (FormD separa la letra de su tilde y se descartan las marcas), sin el
    // contenido entre paréntesis o corchetes ("(Remastered)", "[Official Video]"), sin signos de
    // puntuación y con los espacios colapsados.
    internal static string NormalizeTitle(string text)
    {
        var sb = new StringBuilder(text.Length);
        var depth = 0;
        foreach (var ch in text.Normalize(NormalizationForm.FormD).ToLowerInvariant())
        {
            if (ch is '(' or '[') { depth++; sb.Append(' '); continue; }
            if (ch is ')' or ']') { if (depth > 0) depth--; sb.Append(' '); continue; }
            if (depth > 0) continue;
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark) continue;
            sb.Append(char.IsLetterOrDigit(ch) ? ch : ' ');
        }
        return string.Join(' ', sb.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }

    // Valida el host con Uri (no con Contains) y devuelve la URL canónica, o null si no es YouTube.
    private static string? TryGetYouTubeUrl(string? uri)
    {
        if (!Uri.TryCreate(uri, UriKind.Absolute, out var u) || u.Scheme is not ("http" or "https")) return null;
        var host = u.Host.ToLowerInvariant();
        string? id = null;
        if (host is "youtube.com" or "www.youtube.com" or "m.youtube.com")
        {
            var query = System.Web.HttpUtility.ParseQueryString(u.Query);
            id = query["v"];
        }
        else if (host is "youtu.be")
        {
            id = u.AbsolutePath.Trim('/');
        }
        // Un id de YouTube son 11 caracteres [A-Za-z0-9_-]; se exige para no reenviar basura.
        if (id is null || id.Length != 11 || !id.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_')) return null;
        return $"https://www.youtube.com/watch?v={id}";
    }

    private static void AddTrack(List<TrackItem> tracks, DiscogsTrack t)
    {
        if (string.IsNullOrWhiteSpace(t.Title)) return;
        tracks.Add(new TrackItem(NullIfBlank(t.Position), t.Title.Trim(), NullIfBlank(t.Duration)));
    }

    private static string? NullIfBlank(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

    // Suma las duraciones "m:ss" (o "h:mm:ss"). Si alguna pista no tiene duración válida, null:
    // un total parcial sería engañoso.
    private static string? SumDurations(List<TrackItem> tracks)
    {
        if (tracks.Count == 0) return null;
        var total = 0;
        foreach (var t in tracks)
        {
            if (!TryParseDuration(t.Duration, out var seconds)) return null;
            total += seconds;
        }

        var h = total / 3600;
        var m = total % 3600 / 60;
        var s = total % 60;
        return h > 0
            ? string.Create(CultureInfo.InvariantCulture, $"{h}:{m:00}:{s:00}")
            : string.Create(CultureInfo.InvariantCulture, $"{m}:{s:00}");
    }

    private static bool TryParseDuration(string? text, out int seconds)
    {
        seconds = 0;
        if (string.IsNullOrWhiteSpace(text)) return false;
        var parts = text.Trim().Split(':');
        if (parts.Length is < 2 or > 3) return false;
        var values = new int[parts.Length];
        for (var i = 0; i < parts.Length; i++)
        {
            if (!int.TryParse(parts[i], NumberStyles.None, CultureInfo.InvariantCulture, out values[i])) return false;
        }
        seconds = parts.Length == 2
            ? values[0] * 60 + values[1]
            : values[0] * 3600 + values[1] * 60 + values[2];
        return true;
    }

    // GET /api/discs/{id}/related
    private static async Task<Results<Ok<DiscRelatedResponse>, NotFound>> GetRelated(
        int id, ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        var userId = user.GetUserId();
        var disc = await db.Discs.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id && d.UserId == userId, ct);
        if (disc is null) return TypedResults.NotFound();

        // Mismo usuario y mismo estado (colección o deseos).
        var sameStatus = db.Discs.AsNoTracking().Where(d => d.UserId == userId && d.Status == disc.Status);

        // Artista sin distinguir mayúsculas: se compara en minúsculas (se traduce a lower() en SQL).
        var artist = disc.Artist.Trim().ToLower();
        var sameArtistAll = sameStatus.Where(d => d.Artist.Trim().ToLower() == artist);

        var artistCount = await sameArtistAll.CountAsync(ct);
        var firstYear = await sameArtistAll.MinAsync(d => d.Year, ct);
        var lastYear = await sameArtistAll.MaxAsync(d => d.Year, ct);

        var sameArtist = await sameArtistAll
            .Where(d => d.Id != id)
            // "== null" da false/true: ordenar por él primero deja los años nulos al final.
            .OrderBy(d => d.Year == null).ThenBy(d => d.Year).ThenBy(d => d.Title).ThenBy(d => d.Id)
            .Take(SameArtistLimit)
            .Select(d => DiscResponse.FromEntity(d))
            .ToListAsync(ct);

        // Posición por fecha de alta (CreatedAt, luego Id): cuántos discos hay "antes o igual" que este.
        var created = disc.CreatedAt;
        var position = await sameStatus.CountAsync(
            d => d.CreatedAt < created || (d.CreatedAt == created && d.Id <= id), ct);
        var total = await sameStatus.CountAsync(ct);

        var since = disc.PurchaseDate ?? DateOnly.FromDateTime(disc.CreatedAt);
        return TypedResults.Ok(new DiscRelatedResponse(
            artistCount, sameArtist, firstYear, lastYear, since, position, total));
    }

    // GET /api/discs/{id}/neighbors?search=&format=&condition=&genre=&sort=
    // Disco anterior y siguiente dentro del listado filtrado y ordenado (para los botones "← →" de la ficha).
    private static async Task<Results<Ok<DiscNeighborsResponse>, NotFound, ValidationProblem>> GetNeighbors(
        int id, [AsParameters] DiscNeighborsQuery q, ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        var userId = user.GetUserId();
        var status = await db.Discs.AsNoTracking()
            .Where(d => d.Id == id && d.UserId == userId)
            .Select(d => (DiscStatus?)d.Status)
            .FirstOrDefaultAsync(ct);
        if (status is null) return TypedResults.NotFound();

        // Mismo filtrado y ordenación que GET /api/discs (código compartido), con el estado del propio disco.
        var listQuery = new DiscListQuery(q.Search, q.Format, q.Condition, q.Genre, null, q.Sort);
        var (query, errors, _) = DiscEndpoints.BuildListQuery(listQuery, userId, db, status);
        if (query is null) return TypedResults.ValidationProblem(errors);

        // Solo se cargan los ids ordenados (enteros) y se busca el disco en memoria. Para una colección
        // personal (cientos o pocos miles de discos) es barato y evita escribir SQL con funciones de
        // ventana (ROW_NUMBER/LAG/LEAD) que habría que mantener en paralelo al orden del listado.
        var ids = await query.Select(d => d.Id).ToListAsync(ct);
        var index = ids.IndexOf(id);
        if (index < 0)
            return TypedResults.Ok(new DiscNeighborsResponse(null, null, 0, ids.Count));

        return TypedResults.Ok(new DiscNeighborsResponse(
            index > 0 ? ids[index - 1] : null,
            index < ids.Count - 1 ? ids[index + 1] : null,
            index + 1,
            ids.Count));
    }
}
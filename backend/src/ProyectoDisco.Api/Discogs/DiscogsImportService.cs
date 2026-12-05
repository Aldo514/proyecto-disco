using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discogs;

// Servicio de importación: lee la colección o la lista de deseos (wantlist) de Discogs, la compara con la
// BD y (opcionalmente) la guarda.
public class DiscogsImportService(
    DiscogsClient client, DiscogsAccountService accounts, IMemoryCache cache, AppDbContext db)
{
    // Resultado de comparar la colección de Discogs con la BD.
    // Promotions: pares (disco Wanted existente, disco leído de Discogs) que se resuelven pasando el
    // deseo a Owned en vez de crear un disco nuevo.
    private sealed record Analysis(
        string Username, int Total, int AlreadyImported, int Duplicates, List<Disc> ToImport,
        List<(Disc Wanted, Disc FromDiscogs)> Promotions);

    // Resultado de comparar la wantlist de Discogs con la BD.
    private sealed record WantlistAnalysis(
        string Username, int Total, int AlreadyPresent, int Duplicates, List<Disc> ToImport);

    // =====================================================================
    // Colección (discos Owned)
    // =====================================================================

    public async Task<ImportPreviewResponse> PreviewAsync(string userId, CancellationToken ct)
    {
        var a = await AnalyzeAsync(userId, ct);
        var sample = a.ToImport.Take(5)
            .Select(d => new ImportSampleItem(d.Title, d.Artist, d.Year, d.Format.ToString()))
            .ToList();
        return new ImportPreviewResponse(
            a.Username, a.Total, a.AlreadyImported, a.Duplicates, a.ToImport.Count, sample, a.Promotions.Count);
    }

    public async Task<ImportResultResponse> ImportAsync(string userId, CancellationToken ct)
    {
        var a = await AnalyzeAsync(userId, ct);

        // Los deseos que ya están en tu colección de Discogs se pasan a Owned (son entidades con
        // seguimiento: EF detecta los cambios y genera los UPDATE en el mismo SaveChanges).
        foreach (var (wanted, fromDiscogs) in a.Promotions)
        {
            wanted.Status = DiscStatus.Owned;
            wanted.Priority = null;
            wanted.DiscogsReleaseId = fromDiscogs.DiscogsReleaseId;
            wanted.DiscogsInstanceId = fromDiscogs.DiscogsInstanceId;
            // El precio y la fecha de compra no se conocen (Discogs no los da): se dejan como estaban.
        }

        if (a.ToImport.Count > 0 || a.Promotions.Count > 0)
        {
            // SaveChanges ejecuta todos los INSERT/UPDATE dentro de UNA transacción implícita:
            // o se guardan todos o ninguno. El índice único protege además frente a duplicados.
            db.Discs.AddRange(a.ToImport);
            await db.SaveChangesAsync(ct);
        }

        return new ImportResultResponse(a.ToImport.Count, a.AlreadyImported, a.Duplicates, a.Total, a.Promotions.Count);
    }

    // Se usan las credenciales OAuth del usuario (cuenta vinculada); si no la hay, 409 (DiscogsNotConnectedException).
    // Además, la comparación con la BD y el dueño de lo importado son por usuario.
    private async Task<Analysis> AnalyzeAsync(string userId, CancellationToken ct)
    {
        var credentials = await accounts.GetCredentialsAsync(userId, ct);
        var username = credentials.Username;
        var items = await GetCollectionAsync(userId, credentials, ct);

        // Todas las consultas se limitan a los discos del usuario: no se mezclan colecciones.
        var existingInstanceIds = (await db.Discs.AsNoTracking()
            .Where(d => d.UserId == userId && d.DiscogsInstanceId != null)
            .Select(d => d.DiscogsInstanceId!.Value)
            .ToListAsync(ct)).ToHashSet();

        // Discos creados a mano (sin vínculo) que YA están en la colección: sirven para detectar posibles
        // duplicados por título+artista. Los deseos (Wanted) quedan fuera a propósito: si Discogs dice que
        // ya tienes ese disco, el deseo se cumplió y se promociona (ver más abajo).
        var manual = (await db.Discs.AsNoTracking()
            .Where(d => d.UserId == userId && d.DiscogsInstanceId == null && d.Status == DiscStatus.Owned)
            .Select(d => new { d.Title, d.Artist })
            .ToListAsync(ct))
            .Select(d => Key(d.Title, d.Artist))
            .ToHashSet();

        // Deseos del usuario, CON seguimiento (sin AsNoTracking) porque se modificarán al importar.
        var wanted = await db.Discs
            .Where(d => d.UserId == userId && d.Status == DiscStatus.Wanted)
            .ToListAsync(ct);

        int already = 0, duplicates = 0;
        var toImport = new List<Disc>();
        var promotions = new List<(Disc, Disc)>();
        foreach (var disc in items)
        {
            if (existingInstanceIds.Contains(disc.DiscogsInstanceId!.Value)) { already++; continue; }

            // ¿Hay un deseo que ya se ha cumplido? Primero por release de Discogs, luego por título+artista.
            // Se consume (Remove) para que un mismo deseo no se asocie a dos ejemplares.
            var key = Key(disc.Title, disc.Artist);
            var match = wanted.FirstOrDefault(w => w.DiscogsReleaseId != null && w.DiscogsReleaseId == disc.DiscogsReleaseId)
                        ?? wanted.FirstOrDefault(w => Key(w.Title, w.Artist) == key);
            if (match is not null)
            {
                wanted.Remove(match);
                promotions.Add((match, disc));
            }
            else if (manual.Contains(key)) duplicates++;
            else
            {
                // Decisión: si la propia colección de Discogs trae dos ítems con el mismo título+artista
                // pero distinto instance_id, se importan AMBOS. Son dos copias físicas legítimas (Discogs
                // permite tener varios ejemplares del mismo disco, y por eso el índice único es sobre
                // DiscogsInstanceId y no sobre título+artista). Los "posibles duplicados" solo se
                // detectan frente a discos creados a mano, que sí podrían ser el mismo disco.
                disc.UserId = userId;
                toImport.Add(disc); // Status = Owned por defecto
            }
        }
        return new Analysis(username, items.Count, already, duplicates, toImport, promotions);
    }

    // =====================================================================
    // Lista de deseos (discos Wanted)
    // =====================================================================

    public async Task<WantlistPreviewResponse> WantlistPreviewAsync(string userId, CancellationToken ct)
    {
        var a = await AnalyzeWantlistAsync(userId, ct);
        var sample = a.ToImport.Take(5)
            .Select(d => new ImportSampleItem(d.Title, d.Artist, d.Year, d.Format.ToString()))
            .ToList();
        return new WantlistPreviewResponse(a.Username, a.Total, a.AlreadyPresent, a.Duplicates, a.ToImport.Count, sample);
    }

    public async Task<WantlistImportResultResponse> WantlistImportAsync(string userId, CancellationToken ct)
    {
        var a = await AnalyzeWantlistAsync(userId, ct);
        if (a.ToImport.Count > 0)
        {
            db.Discs.AddRange(a.ToImport);
            await db.SaveChangesAsync(ct);
        }
        return new WantlistImportResultResponse(a.ToImport.Count, a.AlreadyPresent, a.Duplicates, a.Total);
    }

    private async Task<WantlistAnalysis> AnalyzeWantlistAsync(string userId, CancellationToken ct)
    {
        var credentials = await accounts.GetCredentialsAsync(userId, ct);
        var items = await GetWantlistAsync(userId, credentials, ct);

        // Para la wantlist se compara con TODOS los discos del usuario (Owned y Wanted): un deseo no
        // tiene sentido si ya tienes el disco, y tampoco hay que duplicar un deseo ya importado.
        var existing = await db.Discs.AsNoTracking()
            .Where(d => d.UserId == userId)
            .Select(d => new { d.DiscogsReleaseId, d.Title, d.Artist })
            .ToListAsync(ct);
        var releaseIds = existing.Where(d => d.DiscogsReleaseId != null)
            .Select(d => d.DiscogsReleaseId!.Value).ToHashSet();
        var keys = existing.Select(d => Key(d.Title, d.Artist)).ToHashSet();

        int already = 0, duplicates = 0;
        var toImport = new List<Disc>();
        foreach (var disc in items)
        {
            if (releaseIds.Contains(disc.DiscogsReleaseId!.Value)) already++;
            else if (keys.Contains(Key(disc.Title, disc.Artist))) duplicates++;
            else
            {
                disc.UserId = userId;
                toImport.Add(disc);
                // También dentro de la propia wantlist: no se crean dos deseos iguales.
                releaseIds.Add(disc.DiscogsReleaseId!.Value);
                keys.Add(Key(disc.Title, disc.Artist));
            }
        }
        return new WantlistAnalysis(credentials.Username, items.Count, already, duplicates, toImport);
    }

    private static string Key(string title, string artist) =>
        title.Trim().ToLowerInvariant() + "\u0001" + artist.Trim().ToLowerInvariant();

    // Lee todas las páginas y cachea 10 min para que vista previa e importación no repitan las peticiones.
    // Se devuelven copias nuevas de Disc en cada llamada: las entidades cacheadas se añadirían al
    // DbContext, y no queremos compartir objetos con seguimiento entre peticiones.
    private async Task<List<Disc>> GetCollectionAsync(string userId, DiscogsUserCredentials credentials, CancellationToken ct)
    {
        // La clave incluye el userId y el usuario de Discogs: la caché no se comparte entre usuarios.
        var cacheKey = $"discogs:collection:{userId}:{credentials.Username.ToLowerInvariant()}";
        if (!cache.TryGetValue(cacheKey, out List<DiscogsCollectionRelease>? releases) || releases is null)
        {
            releases = [];
            var page = 1;
            int pages;
            do
            {
                var body = await client.GetCollectionPageAsync(credentials, page, ct);
                releases.AddRange(body.Releases ?? []);
                pages = body.Pagination?.Pages ?? 1;
                page++;
            } while (page <= pages);

            cache.Set(cacheKey, releases, TimeSpan.FromMinutes(10));
        }

        return releases
            .Where(r => r.BasicInformation is not null)
            .Select(r =>
            {
                var d = MapBasic(r.BasicInformation!, r.Id, r.DateAdded);
                d.DiscogsInstanceId = r.InstanceId;
                // Discogs no informa del estado (nuevo/usado) del ejemplar: asumimos Used.
                d.Condition = DiscCondition.Used;
                return d;
            })
            .ToList();
    }

    // Igual que la colección, pero con otra clave de caché (distinta de la de la colección) y otro endpoint.
    private async Task<List<Disc>> GetWantlistAsync(string userId, DiscogsUserCredentials credentials, CancellationToken ct)
    {
        var cacheKey = $"discogs:wantlist:{userId}:{credentials.Username.ToLowerInvariant()}";
        if (!cache.TryGetValue(cacheKey, out List<DiscogsWant>? wants) || wants is null)
        {
            wants = [];
            var page = 1;
            int pages;
            do
            {
                var body = await client.GetWantsPageAsync(credentials, page, ct);
                wants.AddRange(body.Wants ?? []);
                pages = body.Pagination?.Pages ?? 1;
                page++;
            } while (page <= pages);

            cache.Set(cacheKey, wants, TimeSpan.FromMinutes(10));
        }

        return wants
            .Where(w => w.BasicInformation is not null)
            .Select(w =>
            {
                var d = MapBasic(w.BasicInformation!, w.Id, w.DateAdded);
                // Un deseo no tiene ejemplar (DiscogsInstanceId null), ni precio ni fecha de compra.
                d.Status = DiscStatus.Wanted;
                d.Priority = WishPriority.Medium;
                // Aún no existe el ejemplar físico: "New" es la condición por defecto del modelo.
                d.Condition = DiscCondition.New;
                return d;
            })
            .ToList();
    }

    // Mapeo común de basic_information (idéntico en colección y wantlist) a un Disc.
    private static Disc MapBasic(DiscogsBasicInformation info, int releaseId, DateTimeOffset? dateAdded) => new()
    {
        DiscogsReleaseId = releaseId,
        Title = DiscogsMapping.Truncate(info.Title?.Trim(), 200) ?? "",
        Artist = DiscogsMapping.Truncate(JoinArtists(info.Artists), 200) ?? "",
        Year = info.Year is > 0 ? info.Year : null,
        Format = MapFormat(info.Formats?.FirstOrDefault()?.Name),
        Genre = DiscogsMapping.Truncate(info.Genres?.FirstOrDefault(), 100),
        Label = DiscogsMapping.Truncate(
            info.Labels?.FirstOrDefault()?.Name is { } l ? DiscogsMapping.CleanName(l) : null, 200),
        CoverUrl = DiscogsMapping.Truncate(DiscogsMapping.CleanCover(info.CoverImage), 500),
        Notes = null,
        // UtcDateTime: Npgsql exige DateTime con Kind=Utc para columnas timestamptz.
        CreatedAt = dateAdded?.UtcDateTime ?? DateTime.UtcNow
    };

    // Artistas con su "join" ("," / "&" / "feat."...): "A, B", "A & B".
    private static string JoinArtists(List<DiscogsArtist>? artists)
    {
        if (artists is null || artists.Count == 0) return "";
        var sb = new System.Text.StringBuilder();
        for (var i = 0; i < artists.Count; i++)
        {
            sb.Append(DiscogsMapping.CleanName(artists[i].Name));
            var join = artists[i].Join?.Trim();
            if (i < artists.Count - 1)
                sb.Append(string.IsNullOrEmpty(join) ? " " : join == "," ? ", " : $" {join} ");
        }
        return sb.ToString().Trim();
    }

    private static DiscFormat MapFormat(string? name) => DiscogsMapping.MapKnownFormat(name) ?? DiscFormat.Other;
}

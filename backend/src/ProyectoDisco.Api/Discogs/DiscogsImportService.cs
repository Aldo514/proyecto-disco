using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discogs;

// Servicio de importación: lee la colección de Discogs, la compara con la BD y (opcionalmente) la guarda.
public class DiscogsImportService(
    DiscogsClient client, DiscogsAccountService accounts, IMemoryCache cache, AppDbContext db)
{
    // Resultado de comparar Discogs con la BD.
    private sealed record Analysis(
        string Username, int Total, int AlreadyImported, int Duplicates, List<Disc> ToImport);

    public async Task<ImportPreviewResponse> PreviewAsync(string userId, CancellationToken ct)
    {
        var a = await AnalyzeAsync(userId, ct);
        var sample = a.ToImport.Take(5)
            .Select(d => new ImportSampleItem(d.Title, d.Artist, d.Year, d.Format.ToString()))
            .ToList();
        return new ImportPreviewResponse(a.Username, a.Total, a.AlreadyImported, a.Duplicates, a.ToImport.Count, sample);
    }

    public async Task<ImportResultResponse> ImportAsync(string userId, CancellationToken ct)
    {
        var a = await AnalyzeAsync(userId, ct);

        if (a.ToImport.Count > 0)
        {
            // SaveChanges ejecuta todos los INSERT dentro de UNA transacción implícita:
            // o se guardan todos o ninguno. El índice único protege además frente a duplicados.
            db.Discs.AddRange(a.ToImport);
            await db.SaveChangesAsync(ct);
        }

        return new ImportResultResponse(a.ToImport.Count, a.AlreadyImported, a.Duplicates, a.Total);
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

        // Discos creados a mano (sin vínculo): sirven para detectar posibles duplicados por título+artista.
        var manual = (await db.Discs.AsNoTracking()
            .Where(d => d.UserId == userId && d.DiscogsInstanceId == null)
            .Select(d => new { d.Title, d.Artist })
            .ToListAsync(ct))
            .Select(d => Key(d.Title, d.Artist))
            .ToHashSet();

        int already = 0, duplicates = 0;
        var toImport = new List<Disc>();
        foreach (var disc in items)
        {
            if (existingInstanceIds.Contains(disc.DiscogsInstanceId!.Value)) already++;
            else if (manual.Contains(Key(disc.Title, disc.Artist))) duplicates++;
            else
            {
                // Decisión: si la propia colección de Discogs trae dos ítems con el mismo título+artista
                // pero distinto instance_id, se importan AMBOS. Son dos copias físicas legítimas (Discogs
                // permite tener varios ejemplares del mismo disco, y por eso el índice único es sobre
                // DiscogsInstanceId y no sobre título+artista). Los "posibles duplicados" solo se
                // detectan frente a discos creados a mano, que sí podrían ser el mismo disco.
                disc.UserId = userId;
                toImport.Add(disc);
            }
        }
        return new Analysis(username, items.Count, already, duplicates, toImport);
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

        return releases.Where(r => r.BasicInformation is not null).Select(Map).ToList();
    }

    private static Disc Map(DiscogsCollectionRelease r)
    {
        var info = r.BasicInformation!;
        return new Disc
        {
            DiscogsInstanceId = r.InstanceId,
            DiscogsReleaseId = r.Id,
            Title = DiscogsMapping.Truncate(info.Title?.Trim(), 200) ?? "",
            Artist = DiscogsMapping.Truncate(JoinArtists(info.Artists), 200) ?? "",
            Year = info.Year is > 0 ? info.Year : null,
            Format = MapFormat(info.Formats?.FirstOrDefault()?.Name),
            Genre = DiscogsMapping.Truncate(info.Genres?.FirstOrDefault(), 100),
            Label = DiscogsMapping.Truncate(
                info.Labels?.FirstOrDefault()?.Name is { } l ? DiscogsMapping.CleanName(l) : null, 200),
            CoverUrl = DiscogsMapping.Truncate(DiscogsMapping.CleanCover(info.CoverImage), 500),
            // Discogs no informa del estado (nuevo/usado) del ejemplar: asumimos Used.
            Condition = DiscCondition.Used,
            Notes = null,
            // UtcDateTime: Npgsql exige DateTime con Kind=Utc para columnas timestamptz.
            CreatedAt = r.DateAdded?.UtcDateTime ?? DateTime.UtcNow
        };
    }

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

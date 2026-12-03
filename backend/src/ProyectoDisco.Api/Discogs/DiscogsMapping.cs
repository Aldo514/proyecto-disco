using System.Text.RegularExpressions;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discogs;

// Utilidades de limpieza compartidas por el autocompletar y la importación.
public static partial class DiscogsMapping
{
    // Discogs distingue homónimos añadiendo un número: "Nirvana (2)". Lo quitamos.
    // [GeneratedRegex] compila la expresión regular en tiempo de compilación (más rápido).
    [GeneratedRegex(@"\s\(\d+\)$")]
    private static partial Regex DisambiguationSuffix();

    public static string CleanName(string? name) => DisambiguationSuffix().Replace(name ?? "", "").Trim();

    // Discogs usa "spacer.gif" como imagen vacía cuando no hay portada.
    public static string? CleanCover(string? url) =>
        string.IsNullOrWhiteSpace(url) || url.Contains("spacer.gif", StringComparison.OrdinalIgnoreCase)
            ? null : url;

    // Para el autocompletar: formato desconocido -> null (no se rellena nada).
    public static DiscFormat? MapKnownFormat(string? name) => name?.Trim().ToLowerInvariant() switch
    {
        "vinyl" => DiscFormat.Vinyl,
        "cd" => DiscFormat.CD,
        "cassette" => DiscFormat.Cassette,
        "file" => DiscFormat.Digital,
        _ => null
    };

    // Recorta a la longitud máxima de la columna para que un dato largo no rompa el guardado.
    public static string? Truncate(string? value, int max) =>
        value is null ? null : value.Length <= max ? value : value[..max];
}

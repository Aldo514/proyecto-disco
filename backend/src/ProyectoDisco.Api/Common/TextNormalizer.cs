using System.Globalization;
using System.Text;

namespace ProyectoDisco.Api.Common;

// Normalización de texto compartida: sirve para comparar títulos y artistas escritos de forma
// distinta (acentos, mayúsculas, sufijos como "Nirvana (2)" de Discogs, etc.).
public static class TextNormalizer
{
    // Minúsculas, sin acentos (FormD separa la letra de su tilde y se descartan las marcas), sin el
    // contenido entre paréntesis o corchetes ("(Remastered)", "[Official Video]", "(2)"), sin signos de
    // puntuación y con los espacios colapsados.
    public static string NormalizeTitle(string text)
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
}

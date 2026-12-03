namespace ProyectoDisco.Api.Discogs;

// Patrón "Options": una clase tipada enlazada con la sección "Discogs" de la configuración.
// Token y Username NO están en appsettings.json: viven en los user-secrets
// (dotnet user-secrets set "Discogs:Token" "..."). Nunca se deben escribir en archivos ni en logs.
public class DiscogsOptions
{
    public const string SectionName = "Discogs";

    public string? Token { get; set; }
    public string? Username { get; set; }

    // Discogs exige un User-Agent que identifique la aplicación (sin datos personales).
    public string UserAgent { get; set; } = "ProyectoDisco/0.1";
}

// Excepción propia: se lanza cuando falta el token o el usuario. Los endpoints la convierten en un 503.
public class DiscogsNotConfiguredException() : Exception(
    "Discogs no está configurado. Guarda Discogs:Token y Discogs:Username con dotnet user-secrets.");

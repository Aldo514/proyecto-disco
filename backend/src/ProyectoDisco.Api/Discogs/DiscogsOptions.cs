namespace ProyectoDisco.Api.Discogs;

// Patrón "Options": una clase tipada enlazada con la sección "Discogs" de la configuración.
// ConsumerKey y ConsumerSecret son las credenciales de NUESTRA APLICACIÓN registrada en Discogs
// (Settings > Developers > Create an application). NO están en appsettings.json: viven en los
// user-secrets (dotnet user-secrets set "Discogs:ConsumerKey" "..."). Nunca se escriben en archivos ni logs.
// Las credenciales de cada USUARIO (OAuth) se guardan cifradas en la BD (tabla DiscogsAccounts).
public class DiscogsOptions
{
    public const string SectionName = "Discogs";

    public string? ConsumerKey { get; set; }
    public string? ConsumerSecret { get; set; }

    // Discogs exige un User-Agent que identifique la aplicación (sin datos personales).
    public string UserAgent { get; set; } = "ProyectoDisco/0.1";

    public bool HasAppCredentials =>
        !string.IsNullOrWhiteSpace(ConsumerKey) && !string.IsNullOrWhiteSpace(ConsumerSecret);
}

// Se lanza cuando faltan las credenciales de la app. Los endpoints la convierten en un 503.
public class DiscogsNotConfiguredException() : Exception(
    "Discogs no está configurado. Guarda Discogs:ConsumerKey y Discogs:ConsumerSecret con dotnet user-secrets.");

// El usuario no ha vinculado su cuenta de Discogs. Se convierte en un 409.
public class DiscogsNotConnectedException() : Exception(
    "Conecta tu cuenta de Discogs desde tu perfil para importar tu colección.");

// Discogs rechazó (401) las credenciales OAuth del usuario: lo habitual es que haya revocado el acceso.
public class DiscogsReconnectRequiredException() : Exception(
    "Discogs ha rechazado tu conexión (puede que hayas revocado el acceso). Vuelve a conectar tu cuenta de Discogs desde tu perfil.");

// Fallo en el flujo OAuth (callback inválido, caducado, denegado...). Code es un código corto
// seguro para ir en la URL de redirección al frontend.
public class DiscogsOAuthException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}

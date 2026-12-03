namespace ProyectoDisco.Api.Models;

// Cuenta de Discogs que un usuario ha vinculado mediante OAuth 1.0a. Como mucho una por usuario:
// por eso la clave primaria es el propio UserId (relación 1:0..1 con AppUser).
public class DiscogsAccount
{
    public required string UserId { get; set; }
    public AppUser? User { get; set; }

    // Nombre de usuario en Discogs (se obtiene de /oauth/identity tras vincular).
    public required string DiscogsUsername { get; set; }

    // El access token y su secreto son equivalentes a una contraseña de acceso a la cuenta de Discogs
    // del usuario: se guardan CIFRADOS con Data Protection (nunca en claro). Ver DiscogsAccountService.
    public required string AccessTokenProtected { get; set; }
    public required string AccessTokenSecretProtected { get; set; }

    public DateTime ConnectedAt { get; set; }
}

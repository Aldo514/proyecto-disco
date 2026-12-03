using Microsoft.AspNetCore.Identity;

namespace ProyectoDisco.Api.Models;

// Usuario de la aplicación. IdentityUser ya trae Id (string/GUID), Email, PasswordHash, lockout, etc.
// Lo heredamos en una clase propia para poder añadirle campos en el futuro (p. ej. el token de
// Discogs de cada usuario) sin tener que cambiar el resto del código.
public class AppUser : IdentityUser
{
}

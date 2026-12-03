using System.Security.Claims;

namespace ProyectoDisco.Api.Auth;

public static class ClaimsPrincipalExtensions
{
    // El ClaimsPrincipal (HttpContext.User) representa al usuario autenticado por la cookie.
    // Identity guarda el Id del usuario en el claim NameIdentifier. En Minimal APIs basta con pedir
    // un parámetro "ClaimsPrincipal user" en el handler para recibirlo.
    // Se lanza excepción si falta porque los endpoints que lo usan exigen RequireAuthorization().
    public static string GetUserId(this ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? throw new InvalidOperationException("El usuario autenticado no tiene claim NameIdentifier.");
}

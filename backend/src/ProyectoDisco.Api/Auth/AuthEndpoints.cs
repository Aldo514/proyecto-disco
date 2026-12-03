using System.Security.Claims;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Auth;

// Respuesta de GET /api/auth/me. El estado de la cuenta de Discogs se consulta aparte (GET /api/discogs/connection).
public record MeResponse(string Email);

public static class AuthEndpoints
{
    // Rutas POST a las que se aplica el límite de intentos (las sensibles a fuerza bruta / abuso).
    private static readonly string[] RateLimitedPaths =
        ["/api/auth/register", "/api/auth/login", "/api/auth/forgotPassword", "/api/auth/resetPassword"];

    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth").WithTags("Auth");

        // MapIdentityApi añade de golpe los endpoints estándar de Identity: register, login
        // (con ?useCookies=true se crea la cookie de sesión), refresh, confirmEmail, forgotPassword,
        // resetPassword y manage/* (info, 2fa). No hay que escribirlos a mano.
        group.MapIdentityApi<AppUser>();

        // Convención de grupo: se ejecuta para cada endpoint del grupo al construirlo y conoce ya su ruta
        // final. Añadimos el límite de intentos ("auth") solo a las 4 rutas sensibles, no a me/logout.
        // (Es lo mismo que hace .RequireRateLimiting("auth"), pero filtrando por ruta.)
        // (Add es una implementación explícita de IEndpointConventionBuilder: por eso el cast.)
        ((IEndpointConventionBuilder)group).Add(builder =>
        {
            if (builder is RouteEndpointBuilder { RoutePattern.RawText: { } path }
                && RateLimitedPaths.Contains(path, StringComparer.OrdinalIgnoreCase))
            {
                builder.Metadata.Add(new EnableRateLimitingAttribute("auth"));
            }
        });

        // Endpoint filter = middleware a nivel de endpoint. Este se ejecuta en TODOS los endpoints del
        // grupo; solo actúa tras un POST /register correcto: si el usuario registrado es el propietario
        // (Owner:Email), reclama los discos huérfanos.
        group.AddEndpointFilter(async (context, next) =>
        {
            var result = await next(context);

            var http = context.HttpContext;
            if (HttpMethods.IsPost(http.Request.Method)
                && http.Request.Path.Equals("/api/auth/register", StringComparison.OrdinalIgnoreCase))
            {
                // Results<Ok, ValidationProblem> envuelve el resultado real: lo "desenvolvemos".
                var inner = result is INestedHttpResult nested ? nested.Result : result;
                if (inner is IStatusCodeHttpResult { StatusCode: StatusCodes.Status200OK })
                {
                    // TEMPORAL (hasta la fase 4, cuando haya emails reales): damos el email por
                    // confirmado al registrarse. Motivo: POST /forgotPassword de Identity solo "envía"
                    // el enlace a usuarios con email confirmado, y sin confirmación nadie podría
                    // recuperar su contraseña. Con emails reales se quitará esto y se exigirá confirmar.
                    if (context.Arguments.OfType<Microsoft.AspNetCore.Identity.Data.RegisterRequest>().FirstOrDefault() is { } req)
                    {
                        var users = http.RequestServices.GetRequiredService<UserManager<AppUser>>();
                        if (await users.FindByEmailAsync(req.Email) is { EmailConfirmed: false } newUser)
                        {
                            newUser.EmailConfirmed = true;
                            await users.UpdateAsync(newUser);
                        }
                    }

                    await http.RequestServices.GetRequiredService<OrphanDiscsClaimer>()
                        .ClaimAsync(http.RequestAborted);
                }
            }
            return result;
        });

        group.MapPost("/logout", Logout)
            .RequireAuthorization();
        group.MapGet("/me", Me)
            .RequireAuthorization();

        return app;
    }

    // POST /api/auth/logout: borra la cookie de sesión.
    // SignInManager es el servicio de Identity para iniciar/cerrar sesión.
    private static async Task<NoContent> Logout(SignInManager<AppUser> signInManager)
    {
        await signInManager.SignOutAsync();
        return TypedResults.NoContent();
    }

    // GET /api/auth/me: quién soy (el frontend lo usa para saber si hay sesión).
    // Buscamos al usuario por el Id del claim, así no dependemos de que el claim Email esté en la cookie.
    private static async Task<Results<Ok<MeResponse>, UnauthorizedHttpResult>> Me(
        ClaimsPrincipal user, AppDbContext db)
    {
        var id = user.GetUserId();
        var email = await db.Users.AsNoTracking()
            .Where(u => u.Id == id)
            .Select(u => u.Email)
            .FirstOrDefaultAsync();

        // Cookie válida pero usuario borrado: tratamos la sesión como no válida.
        return email is null
            ? TypedResults.Unauthorized()
            : TypedResults.Ok(new MeResponse(email));
    }
}

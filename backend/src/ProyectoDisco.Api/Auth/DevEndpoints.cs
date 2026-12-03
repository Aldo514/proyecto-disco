using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Data;

namespace ProyectoDisco.Api.Auth;

// Endpoints SOLO para desarrollo (Program.cs los registra únicamente si app.Environment.IsDevelopment()).
public static class DevEndpoints
{
    public static IEndpointRouteBuilder MapDevEndpoints(this IEndpointRouteBuilder app)
    {
        // DELETE /api/dev/test-users: limpia los usuarios de prueba (email terminado en "@example.com").
        // Sus discos se borran solos por la cascada de la clave foránea Discs.UserId -> AspNetUsers.
        // Sirve para no dejar basura tras probar el registro. No existe fuera de Development.
        app.MapDelete("/api/dev/test-users", async (AppDbContext db) =>
        {
            var deleted = await db.Users
                .Where(u => u.Email != null && u.Email.EndsWith("@example.com"))
                .ExecuteDeleteAsync();
            return TypedResults.Ok(new { deletedUsers = deleted });
        }).WithTags("Dev");

        return app;
    }
}

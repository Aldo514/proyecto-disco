using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Data;

namespace ProyectoDisco.Api.Auth;

// Los discos creados antes de existir las cuentas tienen UserId NULL ("huérfanos") y no los ve nadie.
// Este servicio se los asigna al propietario: el usuario cuyo email coincide con la configuración
// "Owner:Email" (se guarda en user-secrets, no en el repositorio):
//   dotnet user-secrets set "Owner:Email" "tu-email" --project src/ProyectoDisco.Api
// Si la clave está vacía o no hay ningún usuario con ese email, no hace nada.
// Se ejecuta al arrancar la API y justo después de un registro correcto.
public class OrphanDiscsClaimer(AppDbContext db, IConfiguration configuration, ILogger<OrphanDiscsClaimer> logger)
{
    public async Task<int> ClaimAsync(CancellationToken ct = default)
    {
        var email = configuration["Owner:Email"];
        if (string.IsNullOrWhiteSpace(email)) return 0;

        // Identity guarda el email normalizado en mayúsculas (NormalizedEmail), que está indexado.
        var normalized = email.Trim().ToUpperInvariant();
        var ownerId = await db.Users
            .Where(u => u.NormalizedEmail == normalized)
            .Select(u => u.Id)
            .FirstOrDefaultAsync(ct);
        if (ownerId is null) return 0;

        try
        {
            // ExecuteUpdateAsync: UPDATE directo en la BD sin cargar los discos en memoria.
            var claimed = await db.Discs
                .Where(d => d.UserId == null)
                .ExecuteUpdateAsync(s => s.SetProperty(d => d.UserId, ownerId), ct);

            if (claimed > 0)
                logger.LogWarning("Se han asignado {Count} discos sin propietario al usuario {Email}.", claimed, email);
            return claimed;
        }
        catch (DbUpdateException ex)
        {
            // Posible choque con el índice único (UserId, DiscogsInstanceId) si el dueño ya importó
            // esos mismos ejemplares desde Discogs. No debe tumbar el arranque ni el registro.
            logger.LogError(ex, "No se pudieron asignar los discos sin propietario.");
            return 0;
        }
    }
}

// Ejecuta el OrphanDiscsClaimer una vez al arrancar la API. IHostedService = tarea que el host
// inicia con la aplicación. Los servicios "scoped" (como el DbContext) no se pueden inyectar en un
// singleton, por eso se crea un scope manualmente.
// NO aplica migraciones: si la BD aún no las tiene, se registra el aviso y la API arranca igualmente.
public class OrphanDiscsStartupService(IServiceScopeFactory scopeFactory, ILogger<OrphanDiscsStartupService> logger)
    : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            await scope.ServiceProvider.GetRequiredService<OrphanDiscsClaimer>().ClaimAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "No se pudo comprobar los discos sin propietario al arrancar (¿migraciones pendientes?).");
        }
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}

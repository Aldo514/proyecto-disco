using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using ProyectoDisco.Api.Data;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Discogs;

// Guarda, lee y borra la cuenta de Discogs vinculada de cada usuario.
// Los tokens se cifran con Data Protection (las claves están en la BD, ver Program.cs). El "propósito"
// aísla el cifrado: un texto protegido con este propósito no se puede descifrar con otro distinto.
public class DiscogsAccountService(AppDbContext db, IDataProtectionProvider dataProtection)
{
    private readonly IDataProtector _protector = dataProtection.CreateProtector("ProyectoDisco.Discogs.OAuth");

    public Task<DiscogsAccount?> FindAsync(string userId, CancellationToken ct) =>
        db.DiscogsAccounts.AsNoTracking().FirstOrDefaultAsync(a => a.UserId == userId, ct);

    // Credenciales descifradas para firmar peticiones; DiscogsNotConnectedException si no hay cuenta.
    public async Task<DiscogsUserCredentials> GetCredentialsAsync(string userId, CancellationToken ct)
    {
        var account = await FindAsync(userId, ct) ?? throw new DiscogsNotConnectedException();
        try
        {
            return new DiscogsUserCredentials(
                account.DiscogsUsername,
                _protector.Unprotect(account.AccessTokenProtected),
                _protector.Unprotect(account.AccessTokenSecretProtected));
        }
        catch (System.Security.Cryptography.CryptographicException)
        {
            // Claves de cifrado perdidas o datos corruptos: el usuario debe volver a vincular.
            throw new DiscogsReconnectRequiredException();
        }
    }

    // Crea o reemplaza (upsert) la cuenta vinculada.
    public async Task SaveAsync(string userId, string username, string accessToken, string accessTokenSecret,
        CancellationToken ct)
    {
        var account = await db.DiscogsAccounts.FirstOrDefaultAsync(a => a.UserId == userId, ct);
        if (account is null)
        {
            account = new DiscogsAccount
            {
                UserId = userId,
                DiscogsUsername = username,
                AccessTokenProtected = "",
                AccessTokenSecretProtected = ""
            };
            db.DiscogsAccounts.Add(account);
        }
        account.DiscogsUsername = username;
        account.AccessTokenProtected = _protector.Protect(accessToken);
        account.AccessTokenSecretProtected = _protector.Protect(accessTokenSecret);
        account.ConnectedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
    }

    // true si había cuenta vinculada.
    public async Task<bool> DeleteAsync(string userId, CancellationToken ct) =>
        await db.DiscogsAccounts.Where(a => a.UserId == userId).ExecuteDeleteAsync(ct) > 0;
}

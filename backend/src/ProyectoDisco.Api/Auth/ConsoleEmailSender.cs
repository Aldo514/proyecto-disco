using System.Net;
using Microsoft.AspNetCore.Identity;
using ProyectoDisco.Api.Models;

namespace ProyectoDisco.Api.Auth;

// Identity necesita un IEmailSender<AppUser> para los correos de "confirma tu email" y "olvidé mi
// contraseña". Aún no enviamos correos reales (se hará en la fase 4 con un servicio de email), así que
// esta implementación solo ESCRIBE EL ENLACE EN EL LOG (nivel Warning para que se vea en la consola).
// En producción se sustituirá por una clase que llame a un proveedor real (SMTP, SendGrid, Resend...);
// bastará con cambiar el registro en Program.cs, el resto del código no cambia.
public class ConsoleEmailSender(ILogger<ConsoleEmailSender> logger, IConfiguration configuration)
    : IEmailSender<AppUser>
{
    public Task SendConfirmationLinkAsync(AppUser user, string email, string confirmationLink)
    {
        logger.LogWarning("[EMAIL simulado] Confirmación de {Email}: {Link}", email, confirmationLink);
        return Task.CompletedTask;
    }

    // Se llama a este método si Identity ya ha construido el enlace completo (no es nuestro caso:
    // el endpoint /forgotPassword usa el método del código; lo implementamos por completitud).
    public Task SendPasswordResetLinkAsync(AppUser user, string email, string resetLink)
    {
        logger.LogWarning("[EMAIL simulado] Restablecer contraseña de {Email}: {Link}", email, resetLink);
        return Task.CompletedTask;
    }

    // MapIdentityApi llama a este método desde POST /forgotPassword con el CÓDIGO (ya codificado en
    // Base64Url). El enlace lo montamos nosotros apuntando a la página del frontend.
    public Task SendPasswordResetCodeAsync(AppUser user, string email, string resetCode)
    {
        var frontendUrl = (configuration["App:FrontendUrl"] ?? "http://localhost:5173").TrimEnd('/');
        var link = $"{frontendUrl}/reset-password?email={WebUtility.UrlEncode(email)}&code={WebUtility.UrlEncode(resetCode)}";
        logger.LogWarning("[EMAIL simulado] Restablecer contraseña de {Email}: {Link}", email, link);
        return Task.CompletedTask;
    }
}

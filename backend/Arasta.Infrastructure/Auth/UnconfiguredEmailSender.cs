using Arasta.Application.Auth;

namespace Arasta.Infrastructure.Auth;

/// <summary>
/// Explicit placeholder for SMTP integration. Never reports an email as sent when SMTP is unconfigured.
/// </summary>
public sealed class UnconfiguredEmailSender : IEmailSender
{
    public bool IsConfigured => false;

    public Task<EmailDispatchResult> SendEmailVerificationAsync(
        string email,
        string verificationToken,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(new EmailDispatchResult(
            Dispatched: false,
            Status: "smtp_not_configured",
            Detail: "SMTP sağlayıcısı henüz yapılandırılmadığı için doğrulama e-postası gönderilmedi."));
    }

    public Task<EmailDispatchResult> SendPasswordResetAsync(
        string email,
        string resetToken,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(new EmailDispatchResult(
            Dispatched: false,
            Status: "smtp_not_configured",
            Detail: "SMTP sağlayıcısı henüz yapılandırılmadığı için parola sıfırlama e-postası gönderilmedi."));
    }
}

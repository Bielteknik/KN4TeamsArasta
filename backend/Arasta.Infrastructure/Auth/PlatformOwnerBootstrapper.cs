using Arasta.Application.Audit;
using Arasta.Domain.Audit;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Arasta.Infrastructure.Auth;

public static class PlatformOwnerBootstrapper
{
    public sealed record BootstrapResult(bool Created, string Status, Guid? UserId = null);

    /// <summary>
    /// Idempotently creates the initial Platform Owner account using environment/configuration values.
    /// Never stores or falls back to hardcoded credentials.
    /// </summary>
    public static async Task<BootstrapResult> EnsurePlatformOwnerAsync(
        IServiceProvider services,
        CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var auditLog = scope.ServiceProvider.GetRequiredService<IAuditLogService>();

        var existingOwner = await userManager.Users
            .IgnoreQueryFilters()
            .FirstOrDefaultAsync(
                u => u.UserType == UserType.Admin && u.AdminRoleId == AdminRoleIds.PlatformOwner,
                cancellationToken);

        if (existingOwner is not null)
        {
            return new BootstrapResult(false, "already_exists", existingOwner.Id);
        }

        var email = config["Bootstrap:PlatformOwner:Email"]
            ?? Environment.GetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_EMAIL");
        var password = config["Bootstrap:PlatformOwner:Password"]
            ?? Environment.GetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_PASSWORD");
        var fullName = config["Bootstrap:PlatformOwner:FullName"]
            ?? Environment.GetEnvironmentVariable("ARASTA_BOOTSTRAP_OWNER_NAME")
            ?? "Platform Sahibi";

        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            return new BootstrapResult(false, "credentials_not_provided");
        }

        var normalizedEmail = email.Trim().ToLowerInvariant();
        var owner = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = normalizedEmail,
            Email = normalizedEmail,
            FullName = fullName.Trim(),
            UserType = UserType.Admin,
            AdminRoleId = AdminRoleIds.PlatformOwner,
            Department = "Yönetim",
            AccountStatus = AccountStatus.Active,
            IsActive = true,
            EmailConfirmed = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        var result = await userManager.CreateAsync(owner, password);
        if (!result.Succeeded)
        {
            var errors = string.Join("; ", result.Errors.Select(e => e.Description));
            throw new InvalidOperationException($"Platform Owner bootstrap failed: {errors}");
        }

        await auditLog.WriteAsync(
            AuditLogEntry.Create(
                owner.Id,
                owner.FullName,
                AdminRoleIds.PlatformOwner,
                "bootstrap_platform_owner",
                AdminModuleIds.YetkiYonetimi,
                "ApplicationUser",
                owner.Id.ToString(),
                "İlk gerçek Platform Owner hesabı güvenli bootstrap ile oluşturuldu",
                null,
                $"{{\"email\":\"{owner.Email}\",\"roleId\":\"{AdminRoleIds.PlatformOwner}\"}}",
                $"boot-{Guid.NewGuid():N}"[..13],
                AuditResult.Success,
                AuditSeverity.Critical),
            cancellationToken);

        return new BootstrapResult(true, "created", owner.Id);
    }
}

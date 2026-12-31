using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Auth;
using Arasta.Domain.Audit;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Auth;
using Arasta.Infrastructure.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using System.Security.Claims;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public sealed class AuthController(
    UserManager<ApplicationUser> userManager,
    ArastaDbContext dbContext,
    ITokenService tokenService,
    IEmailSender emailSender,
    IAuditLogService auditLogService,
    IOptions<JwtOptions> jwtOptions,
    IConfiguration configuration,
    IWebHostEnvironment environment) : ControllerBase
{
    private const string RefreshCookieName = "arasta_refresh_token";

    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.Password) ||
            string.IsNullOrWhiteSpace(request.FullName))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Eksik kayıt bilgisi", "E-posta, parola ve ad soyad alanları zorunludur.", "validation-error");
        }

        if (!Arasta.Domain.Account.AccountRules.IsValidTurkishPhone(request.Phone))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz telefon numarası", "Kayıt için geçerli bir cep telefonu numarası (ör. 05XX XXX XX XX) zorunludur.", "validation-error");
        }

        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var existing = await userManager.FindByEmailAsync(normalizedEmail);
        if (existing is not null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Kayıt oluşturulamadı", "Bu e-posta adresi ile kayıtlı bir hesap zaten mevcut.", "business-rule-violation");
        }

        var user = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = normalizedEmail,
            Email = normalizedEmail,
            FullName = request.FullName.Trim(),
            PhoneNumber = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim(),
            UserType = UserType.Customer,
            AccountStatus = AccountStatus.Active,
            IsActive = true,
            EmailConfirmed = false,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        var createResult = await userManager.CreateAsync(user, request.Password);
        if (!createResult.Succeeded)
        {
            var errors = string.Join(" ", createResult.Errors.Select(e => e.Description));
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Parola veya kullanıcı doğrulaması başarısız", errors, "validation-error");
        }

        var verificationToken = await userManager.GenerateEmailConfirmationTokenAsync(user);
        var dispatch = await emailSender.SendEmailVerificationAsync(user.Email!, verificationToken, cancellationToken);

        await WriteAuditAsync(
            user.Id, user.FullName, null, "register", "identity", "User", user.Id.ToString(),
            null, null, $"{{\"email\":\"{AuditSnapshotSanitizer.MaskEmail(user.Email)}\",\"emailDeliveryStatus\":\"{dispatch.Status}\"}}",
            AuditResult.Success, AuditSeverity.Info, cancellationToken);

        return StatusCode(StatusCodes.Status201Created, new
        {
            user = MapUser(user),
            emailDeliveryStatus = dispatch.Status,
            emailDeliveryDetail = dispatch.Detail
        });
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Eksik giriş bilgisi", "E-posta ve parola zorunludur.", "validation-error");
        }

        var email = request.Email.Trim().ToLowerInvariant();
        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            await WriteAuditAsync(
                null, email, null, "login", "identity", "Session", null,
                "Kullanıcı bulunamadı", null, null, AuditResult.Rejected, AuditSeverity.Warning, cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Giriş başarısız", "E-posta veya parola hatalı.", "unauthorized");
        }

        if (!user.IsActive || user.AccountStatus == AccountStatus.Suspended)
        {
            await WriteAuditAsync(
                user.Id, user.FullName, user.AdminRoleId, "login", "identity", "Session", user.Id.ToString(),
                "Askıya alınmış veya pasif hesap", null, null, AuditResult.Rejected, AuditSeverity.Warning, cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Hesap erişime kapalı", "Hesabınız pasif veya askıya alınmış durumda.", "forbidden");
        }

        if (await userManager.IsLockedOutAsync(user))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Hesap geçici olarak kilitli", "Çok fazla hatalı giriş denemesi nedeniyle hesap kilitlendi.", "forbidden");
        }

        var validPassword = await userManager.CheckPasswordAsync(user, request.Password);
        if (!validPassword)
        {
            await userManager.AccessFailedAsync(user);
            await WriteAuditAsync(
                user.Id, user.FullName, user.AdminRoleId, "login", "identity", "Session", user.Id.ToString(),
                "Hatalı parola", null, null, AuditResult.Rejected, AuditSeverity.Warning, cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Giriş başarısız", "E-posta veya parola hatalı.", "unauthorized");
        }

        await userManager.ResetAccessFailedCountAsync(user);
        user.LastLoginAtUtc = DateTimeOffset.UtcNow;
        user.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await userManager.UpdateAsync(user);

        var dto = MapUser(user);
        var (accessToken, expiresAtUtc) = tokenService.GenerateAccessToken(dto);
        var rawRefreshToken = await IssueRefreshTokenAsync(user, cancellationToken);

        await WriteAuditAsync(
            user.Id, user.FullName, user.AdminRoleId, "login", "identity", "Session", user.Id.ToString(),
            null, null, $"{{\"userType\":\"{user.UserType}\"}}", AuditResult.Success, AuditSeverity.Info, cancellationToken);

        return Ok(new AuthTokenResponse(accessToken, expiresAtUtc, dto, rawRefreshToken));
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest? request, CancellationToken cancellationToken)
    {
        var usesCookie = string.IsNullOrWhiteSpace(request?.RefreshToken) &&
                         Request.Cookies.ContainsKey(RefreshCookieName);
        if (usesCookie && !IsCsrfSafeRequest())
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "CSRF doğrulaması başarısız",
                "Çerez tabanlı oturum yenileme isteği geçerli bir Origin veya X-Requested-With başlığı içermelidir.",
                "forbidden");
        }

        var rawToken = !string.IsNullOrWhiteSpace(request?.RefreshToken)
            ? request.RefreshToken
            : Request.Cookies[RefreshCookieName];

        if (string.IsNullOrWhiteSpace(rawToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Oturum yenilenemedi", "Refresh token bulunamadı.", "unauthorized");
        }

        var tokenHash = tokenService.HashToken(rawToken);
        var stored = await dbContext.RefreshTokens
            .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, cancellationToken);

        if (stored is null || !stored.IsActive)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Geçersiz veya süresi dolmuş oturum", "Refresh token geçersiz veya iptal edilmiş.", "unauthorized");
        }

        var user = await userManager.FindByIdAsync(stored.UserId.ToString());
        if (user is null || !user.IsActive || user.AccountStatus == AccountStatus.Suspended)
        {
            stored.Revoke("User inactive or suspended");
            await dbContext.SaveChangesAsync(cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Hesap erişime kapalı", "Kullanıcı aktif değil veya askıya alınmış.", "forbidden");
        }

        var dto = MapUser(user);
        var (accessToken, expiresAtUtc) = tokenService.GenerateAccessToken(dto);

        var newRawRefresh = tokenService.GenerateRefreshToken();
        var newHash = tokenService.HashToken(newRawRefresh);
        stored.Revoke("Rotated", newHash);

        var refreshLifetime = user.UserType == UserType.Admin
            ? TimeSpan.FromHours(jwtOptions.Value.AdminRefreshTokenHours > 0 ? jwtOptions.Value.AdminRefreshTokenHours : 8)
            : TimeSpan.FromDays(jwtOptions.Value.RefreshTokenDays > 0 ? jwtOptions.Value.RefreshTokenDays : 7);

        var nextToken = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            TokenHash = newHash,
            IssuedAtUtc = DateTimeOffset.UtcNow,
            ExpiresAtUtc = DateTimeOffset.UtcNow.Add(refreshLifetime)
        };

        dbContext.RefreshTokens.Add(nextToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        SetRefreshCookie(newRawRefresh, nextToken.ExpiresAtUtc);

        return Ok(new AuthTokenResponse(accessToken, expiresAtUtc, dto, newRawRefresh));
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout([FromBody] LogoutRequest? request, CancellationToken cancellationToken)
    {
        var usesCookie = string.IsNullOrWhiteSpace(request?.RefreshToken) &&
                         Request.Cookies.ContainsKey(RefreshCookieName);
        if (usesCookie && !IsCsrfSafeRequest())
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "CSRF doğrulaması başarısız",
                "Çerez tabanlı çıkış isteği geçerli bir Origin veya X-Requested-With başlığı içermelidir.",
                "forbidden");
        }

        var rawToken = !string.IsNullOrWhiteSpace(request?.RefreshToken)
            ? request.RefreshToken
            : Request.Cookies[RefreshCookieName];

        if (!string.IsNullOrWhiteSpace(rawToken))
        {
            var tokenHash = tokenService.HashToken(rawToken);
            var stored = await dbContext.RefreshTokens
                .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, cancellationToken);
            if (stored is not null && stored.IsActive)
            {
                stored.Revoke("User logout");
                await dbContext.SaveChangesAsync(cancellationToken);
            }
        }

        Response.Cookies.Delete(RefreshCookieName);
        return Ok(new { loggedOut = true });
    }

    [HttpPost("verify-email")]
    [AllowAnonymous]
    public async Task<IActionResult> VerifyEmail([FromBody] VerifyEmailRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Token))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Eksik doğrulama bilgisi", "E-posta ve doğrulama kodu zorunludur.", "validation-error");
        }

        var user = await userManager.FindByEmailAsync(request.Email.Trim().ToLowerInvariant());
        if (user is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kullanıcı bulunamadı", "Belirtilen e-posta adresiyle eşleşen kullanıcı yok.", "not-found");
        }

        var result = await userManager.ConfirmEmailAsync(user, request.Token);
        if (!result.Succeeded)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "E-posta doğrulanamadı", "Doğrulama kodu geçersiz veya süresi dolmuş.", "validation-error");
        }

        user.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await userManager.UpdateAsync(user);

        await WriteAuditAsync(
            user.Id, user.FullName, user.AdminRoleId, "verify_email", "identity", "User", user.Id.ToString(),
            null, "{\"emailVerified\":false}", "{\"emailVerified\":true}", AuditResult.Success, AuditSeverity.Info, cancellationToken);

        return Ok(new EmailActionResponse(true, "E-posta adresi doğrulandı.", "verified"));
    }

    [HttpPost("forgot-password")]
    [AllowAnonymous]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Email))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "E-posta zorunlu", "Parola sıfırlama için e-posta adresi gereklidir.", "validation-error");
        }

        var user = await userManager.FindByEmailAsync(request.Email.Trim().ToLowerInvariant());
        if (user is null)
        {
            return Ok(new EmailActionResponse(
                true,
                "Eğer hesap mevcutsa parola sıfırlama süreci başlatıldı.",
                emailSender.IsConfigured ? "queued" : "smtp_not_configured"));
        }

        var resetToken = await userManager.GeneratePasswordResetTokenAsync(user);
        var dispatch = await emailSender.SendPasswordResetAsync(user.Email!, resetToken, cancellationToken);

        return Ok(new EmailActionResponse(
            dispatch.Dispatched,
            dispatch.Dispatched
                ? "Parola sıfırlama e-postası gönderildi."
                : dispatch.Detail,
            dispatch.Status));
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.Token) ||
            string.IsNullOrWhiteSpace(request.NewPassword))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Eksik bilgi", "E-posta, sıfırlama kodu ve yeni parola zorunludur.", "validation-error");
        }

        var user = await userManager.FindByEmailAsync(request.Email.Trim().ToLowerInvariant());
        if (user is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Parola sıfırlanamadı", "Geçersiz parola sıfırlama talebi.", "validation-error");
        }

        var result = await userManager.ResetPasswordAsync(user, request.Token, request.NewPassword);
        if (!result.Succeeded)
        {
            var errors = string.Join(" ", result.Errors.Select(e => e.Description));
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Parola sıfırlanamadı", errors, "validation-error");
        }

        // Revoke all active refresh tokens on password reset
        var activeTokens = await dbContext.RefreshTokens
            .Where(rt => rt.UserId == user.Id && rt.RevokedAtUtc == null)
            .ToListAsync(cancellationToken);

        foreach (var token in activeTokens)
        {
            token.Revoke("Password reset");
        }

        user.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await dbContext.SaveChangesAsync(cancellationToken);

        await WriteAuditAsync(
            user.Id, user.FullName, user.AdminRoleId, "reset_password", "identity", "User", user.Id.ToString(),
            null, null, "{\"passwordReset\":true}", AuditResult.Success, AuditSeverity.Warning, cancellationToken);

        return Ok(new { succeeded = true, message = "Parolanız güncellendi." });
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> Me(CancellationToken cancellationToken)
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(userIdClaim, out var userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Geçersiz oturum", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");
        }

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null || !user.IsActive || user.AccountStatus == AccountStatus.Suspended)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Geçersiz veya pasif kullanıcı", "Kullanıcı bulunamadı veya erişime kapalı.", "unauthorized");
        }

        return Ok(MapUser(user));
    }

    private async Task<string> IssueRefreshTokenAsync(ApplicationUser user, CancellationToken cancellationToken)
    {
        var raw = tokenService.GenerateRefreshToken();
        var hash = tokenService.HashToken(raw);
        var lifetime = user.UserType == UserType.Admin
            ? TimeSpan.FromHours(jwtOptions.Value.AdminRefreshTokenHours > 0 ? jwtOptions.Value.AdminRefreshTokenHours : 8)
            : TimeSpan.FromDays(jwtOptions.Value.RefreshTokenDays > 0 ? jwtOptions.Value.RefreshTokenDays : 7);

        var entity = new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = user.Id,
            TokenHash = hash,
            IssuedAtUtc = DateTimeOffset.UtcNow,
            ExpiresAtUtc = DateTimeOffset.UtcNow.Add(lifetime)
        };

        dbContext.RefreshTokens.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        SetRefreshCookie(raw, entity.ExpiresAtUtc);
        return raw;
    }

    private void SetRefreshCookie(string rawToken, DateTimeOffset expiresAtUtc)
    {
        Response.Cookies.Append(RefreshCookieName, rawToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = Request.IsHttps || environment.IsProduction(),
            SameSite = SameSiteMode.Lax,
            Expires = expiresAtUtc,
            Path = "/api/v1/auth"
        });
    }

    private bool IsCsrfSafeRequest()
    {
        var allowedOrigins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
            ?? ["http://localhost:3000"];

        var origin = Request.Headers.Origin.FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(origin))
        {
            return allowedOrigins.Any(o => string.Equals(o, origin, StringComparison.OrdinalIgnoreCase));
        }

        // Non-browser or same-origin fetch clients must send the custom anti-CSRF header
        return Request.Headers.ContainsKey("X-Requested-With");
    }

    private static AuthenticatedUserDto MapUser(ApplicationUser u) => new(
        u.Id,
        u.Email ?? string.Empty,
        u.FullName,
        u.PhoneNumber,
        u.UserType.ToString(),
        u.AdminRoleId,
        u.Department,
        u.EmailConfirmed,
        u.SmsEnabled,
        u.AccountStatus.ToString(),
        u.IsActive);

    private Task WriteAuditAsync(
        Guid? actorUserId,
        string actor,
        string? actorRoleId,
        string action,
        string module,
        string entity,
        string? entityId,
        string? reason,
        string? beforeSnapshot,
        string? afterSnapshot,
        AuditResult result,
        AuditSeverity severity,
        CancellationToken cancellationToken)
    {
        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        var entry = AuditLogEntry.Create(
            actorUserId, actor, actorRoleId, action, module, entity, entityId,
            reason, beforeSnapshot, afterSnapshot, correlationId, result, severity);
        return auditLogService.WriteAsync(entry, cancellationToken);
    }
}

namespace Arasta.Application.Auth;

public sealed record RegisterRequest(
    string Email,
    string Password,
    string FullName,
    string? Phone = null);

public sealed record LoginRequest(
    string Email,
    string Password);

public sealed record RefreshRequest(
    string? RefreshToken = null);

public sealed record LogoutRequest(
    string? RefreshToken = null);

public sealed record VerifyEmailRequest(
    string Email,
    string Token);

public sealed record ForgotPasswordRequest(
    string Email);

public sealed record ResetPasswordRequest(
    string Email,
    string Token,
    string NewPassword);

public sealed record AuthenticatedUserDto(
    Guid Id,
    string Email,
    string FullName,
    string? Phone,
    string UserType,
    string? AdminRoleId,
    string? Department,
    bool EmailVerified,
    bool SmsEnabled,
    string AccountStatus,
    bool IsActive);

public sealed record AuthTokenResponse(
    string AccessToken,
    DateTimeOffset ExpiresAtUtc,
    AuthenticatedUserDto User,
    string? RefreshToken = null);

public sealed record EmailActionResponse(
    bool Succeeded,
    string Message,
    string EmailDeliveryStatus);

public interface IEmailSender
{
    bool IsConfigured { get; }
    Task<EmailDispatchResult> SendEmailVerificationAsync(string email, string verificationToken, CancellationToken cancellationToken = default);
    Task<EmailDispatchResult> SendPasswordResetAsync(string email, string resetToken, CancellationToken cancellationToken = default);
}

public sealed record EmailDispatchResult(bool Dispatched, string Status, string Detail);

public interface ITokenService
{
    (string AccessToken, DateTimeOffset ExpiresAtUtc) GenerateAccessToken(AuthenticatedUserDto user);
    string GenerateRefreshToken();
    string HashToken(string rawToken);
}

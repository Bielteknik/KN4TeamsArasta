namespace Arasta.Infrastructure.Auth;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "https://api.arasta.org.tr";
    public string Audience { get; set; } = "https://arasta.org.tr";
    public string SigningKey { get; set; } = string.Empty;
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 7;
    public int AdminRefreshTokenHours { get; set; } = 8;
}

using System.Text.Json;
using System.Text.RegularExpressions;

namespace Arasta.Domain.Audit;

public static partial class AuditSnapshotSanitizer
{
    private static readonly HashSet<string> RedactedKeys = new(StringComparer.OrdinalIgnoreCase)
    {
        "password",
        "passwordHash",
        "accessToken",
        "refreshToken",
        "token",
        "secret",
        "signingKey",
        "iban",
        "tckn",
        "cvv",
        "cardNumber"
    };

    public static string MaskEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email)) return string.Empty;
        var atIndex = email.IndexOf('@');
        if (atIndex <= 1) return "***";
        var local = email[..atIndex];
        var domain = email[atIndex..];
        return $"{local[0]}***{domain}";
    }

    public static string MaskPhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone)) return string.Empty;
        var digits = phone.Trim();
        if (digits.Length <= 4) return "****";
        return $"{digits[..Math.Min(4, digits.Length - 2)]}***{digits[^2..]}";
    }

    public static string? SanitizeJson(string? rawJson)
    {
        if (string.IsNullOrWhiteSpace(rawJson)) return rawJson;

        try
        {
            using var doc = JsonDocument.Parse(rawJson);
            if (doc.RootElement.ValueKind != JsonValueKind.Object)
                return rawJson;

            var sanitized = new Dictionary<string, object?>();
            foreach (var prop in doc.RootElement.EnumerateObject())
            {
                if (RedactedKeys.Contains(prop.Name))
                {
                    sanitized[prop.Name] = "[REDACTED]";
                }
                else if (prop.Name.Contains("email", StringComparison.OrdinalIgnoreCase) &&
                         prop.Value.ValueKind == JsonValueKind.String)
                {
                    sanitized[prop.Name] = MaskEmail(prop.Value.GetString());
                }
                else if (prop.Name.Contains("phone", StringComparison.OrdinalIgnoreCase) &&
                         prop.Value.ValueKind == JsonValueKind.String)
                {
                    sanitized[prop.Name] = MaskPhone(prop.Value.GetString());
                }
                else
                {
                    sanitized[prop.Name] = prop.Value.Clone();
                }
            }

            return JsonSerializer.Serialize(sanitized);
        }
        catch (JsonException)
        {
            return EmailRegex().Replace(rawJson, m => MaskEmail(m.Value));
        }
    }

    [GeneratedRegex(@"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}", RegexOptions.Compiled)]
    private static partial Regex EmailRegex();
}

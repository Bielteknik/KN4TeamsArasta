using System.Text.Json;
using System.Text.RegularExpressions;

namespace Arasta.Domain.Cms;

public enum CmsContentType
{
    HomeContent = 0,
    PageContent = 1,
    Story = 2,
    Editorial = 3,
    Workshop = 4,
    Announcement = 5,
    Campaign = 6,
    CollectionShowcase = 7
}

public enum CmsContentStatus
{
    Draft = 0,
    InReview = 1,
    Approved = 2,
    Published = 3,
    Scheduled = 4,
    Archived = 5,
    Rejected = 6
}

public enum CmsSectionType
{
    Hero = 0,
    FeaturedCollections = 1,
    FeaturedProducts = 2,
    BrandStory = 3,
    WorkshopHighlights = 4,
    EditorialContent = 5,
    Custom = 6
}

public static class CmsContentTransitions
{
    private static readonly IReadOnlyDictionary<CmsContentStatus, CmsContentStatus[]> Allowed =
        new Dictionary<CmsContentStatus, CmsContentStatus[]>
        {
            [CmsContentStatus.Draft] = [CmsContentStatus.InReview, CmsContentStatus.Archived],
            [CmsContentStatus.InReview] = [CmsContentStatus.Approved, CmsContentStatus.Rejected, CmsContentStatus.Draft, CmsContentStatus.Archived],
            [CmsContentStatus.Approved] = [CmsContentStatus.Published, CmsContentStatus.Scheduled, CmsContentStatus.InReview, CmsContentStatus.Archived],
            [CmsContentStatus.Scheduled] = [CmsContentStatus.Published, CmsContentStatus.Draft, CmsContentStatus.Archived],
            [CmsContentStatus.Published] = [CmsContentStatus.Archived, CmsContentStatus.Draft],
            [CmsContentStatus.Rejected] = [CmsContentStatus.Draft, CmsContentStatus.InReview, CmsContentStatus.Archived],
            [CmsContentStatus.Archived] = [CmsContentStatus.Draft]
        };

    public static bool CanTransition(CmsContentStatus from, CmsContentStatus to)
        => Allowed.TryGetValue(from, out var targets) && targets.Contains(to);
}

public static partial class CmsContentValidator
{
    [GeneratedRegex(@"<\s*(script|iframe|object|embed|svg|style)\b|</\s*(script|iframe|object|embed|svg|style)\s*>|javascript\s*:|vbscript\s*:|data\s*:\s*text/html|\bon[a-z]+\s*=",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex UnsafeMarkupRegex();

    public static bool ContainsUnsafeMarkup(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return false;
        }

        return UnsafeMarkupRegex().IsMatch(value);
    }

    public static (bool IsValid, string? ErrorMessage) ValidateJsonObject(string? json, string fieldName)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return (false, $"{fieldName} alanı boş olamaz; geçerli bir JSON nesnesi sağlanmalıdır.");
        }

        if (ContainsUnsafeMarkup(json))
        {
            return (false, $"{fieldName} alanında güvenlik politikasına aykırı HTML veya script ifadesi tespit edildi.");
        }

        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Object)
            {
                return (false, $"{fieldName} alanı JSON nesnesi (object) olmalıdır.");
            }

            return ValidateJsonElementStrings(doc.RootElement, fieldName);
        }
        catch (JsonException)
        {
            return (false, $"{fieldName} alanı geçerli bir JSON formatında değil.");
        }
    }

    public static (bool IsValid, string? ErrorMessage) ValidateJsonArray(string? json, string fieldName)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return (true, null);
        }

        if (ContainsUnsafeMarkup(json))
        {
            return (false, $"{fieldName} alanında güvenlik politikasına aykırı HTML veya script ifadesi tespit edildi.");
        }

        try
        {
            using var doc = JsonDocument.Parse(json);
            if (doc.RootElement.ValueKind != JsonValueKind.Array)
            {
                return (false, $"{fieldName} alanı JSON dizisi (array) olmalıdır.");
            }

            return ValidateJsonElementStrings(doc.RootElement, fieldName);
        }
        catch (JsonException)
        {
            return (false, $"{fieldName} alanı geçerli bir JSON dizisi değil.");
        }
    }

    public static (bool IsValid, string? ErrorMessage) ValidateTextField(string? value, string fieldName)
    {
        if (ContainsUnsafeMarkup(value))
        {
            return (false, $"{fieldName} alanında izin verilmeyen HTML veya script içeriği tespit edildi.");
        }

        return (true, null);
    }

    private static (bool IsValid, string? ErrorMessage) ValidateJsonElementStrings(JsonElement element, string fieldName)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.String:
                var str = element.GetString();
                if (ContainsUnsafeMarkup(str))
                {
                    return (false, $"{fieldName} JSON içeriğinde izin verilmeyen HTML veya script ifadesi tespit edildi.");
                }
                break;

            case JsonValueKind.Object:
                foreach (var prop in element.EnumerateObject())
                {
                    var result = ValidateJsonElementStrings(prop.Value, fieldName);
                    if (!result.IsValid) return result;
                }
                break;

            case JsonValueKind.Array:
                foreach (var item in element.EnumerateArray())
                {
                    var result = ValidateJsonElementStrings(item, fieldName);
                    if (!result.IsValid) return result;
                }
                break;
        }

        return (true, null);
    }
}

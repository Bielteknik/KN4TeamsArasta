using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Arasta.Domain.Search;

public static partial class SearchTextNormalizer
{
    public const int MinQueryLength = 2;
    public const int MaxQueryLength = 120;
    public const int MaxPageSize = 50;

    private static readonly HashSet<string> StopWords = new(StringComparer.Ordinal)
    {
        "ve", "ile", "icin", "el", "yapimi", "tasarim"
    };

    [GeneratedRegex(@"\s+", RegexOptions.CultureInvariant)]
    private static partial Regex MultiSpaceRegex();

    [GeneratedRegex(@"[^a-z0-9\s]", RegexOptions.CultureInvariant)]
    private static partial Regex NonAlnumRegex();

    public static string NormalizeTurkish(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return string.Empty;
        }

        // Map Turkish-specific characters before NFD decomposition so I/İ/ı/i unify cleanly.
        var preMapped = value.Trim()
            .Replace('İ', 'i')
            .Replace('I', 'i')
            .Replace('ı', 'i')
            .Replace('Ğ', 'g')
            .Replace('ğ', 'g')
            .Replace('Ü', 'u')
            .Replace('ü', 'u')
            .Replace('Ş', 's')
            .Replace('ş', 's')
            .Replace('Ö', 'o')
            .Replace('ö', 'o')
            .Replace('Ç', 'c')
            .Replace('ç', 'c')
            .ToLowerInvariant();

        var decomposed = preMapped.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);
        foreach (var ch in decomposed)
        {
            var cat = CharUnicodeInfo.GetUnicodeCategory(ch);
            if (cat != UnicodeCategory.NonSpacingMark)
            {
                sb.Append(ch);
            }
        }

        var stripped = NonAlnumRegex().Replace(sb.ToString(), " ");
        return MultiSpaceRegex().Replace(stripped, " ").Trim();
    }

    public static IReadOnlyList<string> Tokenize(string? normalizedValue)
    {
        if (string.IsNullOrWhiteSpace(normalizedValue))
        {
            return [];
        }

        return normalizedValue.Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
    }

    public static string StemTurkishToken(string token)
    {
        if (string.IsNullOrEmpty(token) || token.Length <= 4)
        {
            return token;
        }

        if (token.EndsWith("leri", StringComparison.Ordinal) || token.EndsWith("lari", StringComparison.Ordinal))
        {
            return token[..^4];
        }

        if (token.EndsWith("ler", StringComparison.Ordinal) || token.EndsWith("lar", StringComparison.Ordinal))
        {
            return token[..^3];
        }

        if (token.EndsWith("masi", StringComparison.Ordinal) || token.EndsWith("mesi", StringComparison.Ordinal))
        {
            return token[..^2];
        }

        if (token.EndsWith("ligi", StringComparison.Ordinal) || token.EndsWith("lugi", StringComparison.Ordinal))
        {
            return token[..^4];
        }

        return token;
    }

    public static (bool IsValid, string? ErrorMessage) ValidateQueryParameters(
        string? query,
        int page,
        int pageSize,
        bool allowEmptyQuery = false)
    {
        if (page < 1)
        {
            return (false, "Sayfa numarası en az 1 olmalıdır.");
        }

        if (pageSize < 1 || pageSize > MaxPageSize)
        {
            return (false, $"Sayfa boyutu 1 ile {MaxPageSize} arasında olmalıdır.");
        }

        var trimmed = query?.Trim() ?? string.Empty;
        if (trimmed.Length == 0)
        {
            return allowEmptyQuery
                ? (true, null)
                : (false, $"Arama sorgusu en az {MinQueryLength} karakter olmalıdır.");
        }

        if (trimmed.Length < MinQueryLength)
        {
            return (false, $"Arama sorgusu en az {MinQueryLength} karakter olmalıdır.");
        }

        if (trimmed.Length > MaxQueryLength)
        {
            return (false, $"Arama sorgusu en fazla {MaxQueryLength} karakter olabilir.");
        }

        return (true, null);
    }

    public static double ScoreMatch(
        string normalizedQuery,
        IReadOnlyList<string> queryTokens,
        IEnumerable<(string? Text, double Weight)> fields)
    {
        if (string.IsNullOrEmpty(normalizedQuery) || queryTokens.Count == 0)
        {
            return 0;
        }

        var normalizedFields = fields
            .Select(f => (Norm: NormalizeTurkish(f.Text), f.Weight))
            .Where(f => !string.IsNullOrEmpty(f.Norm))
            .ToList();

        if (normalizedFields.Count == 0)
        {
            return 0;
        }

        double score = 0;
        foreach (var (norm, weight) in normalizedFields)
        {
            if (norm == normalizedQuery)
            {
                score += weight * 5.0;
            }
            else if (norm.StartsWith(normalizedQuery, StringComparison.Ordinal))
            {
                score += weight * 3.5;
            }
            else if (norm.Contains(normalizedQuery, StringComparison.Ordinal))
            {
                score += weight * 2.5;
            }
        }

        if (score > 0)
        {
            return score;
        }

        var combined = string.Join(' ', normalizedFields.Select(f => f.Norm));
        var combinedTokens = Tokenize(combined);
        var meaningfulTokens = queryTokens.Where(t => !StopWords.Contains(t)).ToList();
        var checkTokens = meaningfulTokens.Count > 0 ? meaningfulTokens : queryTokens;

        var matchedAllExactOrStem = checkTokens.All(token =>
        {
            var stemmed = StemTurkishToken(token);
            return combined.Contains(token, StringComparison.Ordinal) ||
                   (stemmed.Length >= 4 && combined.Contains(stemmed, StringComparison.Ordinal));
        });

        if (matchedAllExactOrStem)
        {
            foreach (var token in checkTokens)
            {
                var stemmed = StemTurkishToken(token);
                foreach (var (norm, weight) in normalizedFields)
                {
                    if (norm.Contains(token, StringComparison.Ordinal) ||
                        (stemmed.Length >= 4 && norm.Contains(stemmed, StringComparison.Ordinal)))
                    {
                        score += weight;
                    }
                }
            }

            foreach (var token in queryTokens)
            {
                if (StopWords.Contains(token) && combined.Contains(token, StringComparison.Ordinal))
                {
                    score += 0.5;
                }
            }

            return score;
        }

        // Typo tolerance via bounded Levenshtein distance on tokens >= 4 chars
        double fuzzyScore = 0;
        var fuzzyMatchedCount = 0;
        foreach (var qToken in checkTokens)
        {
            if (qToken.Length < 4)
            {
                continue;
            }

            var maxDist = qToken.Length >= 7 ? 2 : 1;
            var bestFieldWeight = 0.0;
            foreach (var (norm, weight) in normalizedFields)
            {
                var fTokens = Tokenize(norm);
                foreach (var fToken in fTokens)
                {
                    if (Math.Abs(fToken.Length - qToken.Length) > maxDist)
                    {
                        continue;
                    }

                    if (LevenshteinDistance(qToken, fToken) <= maxDist)
                    {
                        bestFieldWeight = Math.Max(bestFieldWeight, weight * 0.65);
                    }
                }
            }

            if (bestFieldWeight > 0)
            {
                fuzzyMatchedCount++;
                fuzzyScore += bestFieldWeight;
            }
        }

        return fuzzyMatchedCount == checkTokens.Count ? fuzzyScore : 0;
    }

    public static int LevenshteinDistance(string a, string b)
    {
        if (string.Equals(a, b, StringComparison.Ordinal)) return 0;
        if (a.Length == 0) return b.Length;
        if (b.Length == 0) return a.Length;

        var costs = new int[b.Length + 1];
        for (var j = 0; j <= b.Length; j++) costs[j] = j;

        for (var i = 1; i <= a.Length; i++)
        {
            var prev = i - 1;
            costs[0] = i;
            for (var j = 1; j <= b.Length; j++)
            {
                var current = costs[j];
                var subCost = a[i - 1] == b[j - 1] ? 0 : 1;
                costs[j] = Math.Min(Math.Min(costs[j] + 1, costs[j - 1] + 1), prev + subCost);
                prev = current;
            }
        }

        return costs[b.Length];
    }
}

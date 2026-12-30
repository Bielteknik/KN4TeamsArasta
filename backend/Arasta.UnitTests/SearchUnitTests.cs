using Arasta.Domain.Search;

namespace Arasta.UnitTests;

public sealed class SearchUnitTests
{
    [Fact]
    public void NormalizeTurkish_Unifies_I_Dotless_And_Dotted_And_Diacritics()
    {
        var a = SearchTextNormalizer.NormalizeTurkish("İĞNE OYASI");
        var b = SearchTextNormalizer.NormalizeTurkish("igne oyasi");
        var c = SearchTextNormalizer.NormalizeTurkish("İGNE OYASI");

        Assert.Equal("igne oyasi", a);
        Assert.Equal(a, b);
        Assert.Equal(a, c);
    }

    [Fact]
    public void ScoreMatch_Ranks_Exact_Above_Prefix_Above_Contains_Above_Fuzzy()
    {
        var qNorm = SearchTextNormalizer.NormalizeTurkish("seramik");
        var tokens = SearchTextNormalizer.Tokenize(qNorm);

        var exact = SearchTextNormalizer.ScoreMatch(qNorm, tokens, [("Seramik", 5.0)]);
        var prefix = SearchTextNormalizer.ScoreMatch(qNorm, tokens, [("Seramik Vazo", 5.0)]);
        var contains = SearchTextNormalizer.ScoreMatch(qNorm, tokens, [("El Yapımı Seramik Kase", 5.0)]);
        var fuzzy = SearchTextNormalizer.ScoreMatch(qNorm, tokens, [("Seramk Kase", 5.0)]);

        Assert.True(exact > prefix);
        Assert.True(prefix > contains);
        Assert.True(contains > fuzzy);
        Assert.True(fuzzy > 0);
    }

    [Fact]
    public void ScoreMatch_Supports_Turkish_Suffixes_And_MultiToken()
    {
        var qNorm = SearchTextNormalizer.NormalizeTurkish("hediyeler seramik");
        var tokens = SearchTextNormalizer.Tokenize(qNorm);

        var score = SearchTextNormalizer.ScoreMatch(qNorm, tokens,
        [
            ("Özel Seramik Hediye Seti", 5.0)
        ]);

        Assert.True(score > 0);
    }

    [Fact]
    public void ValidateQueryParameters_Enforces_Length_And_Pagination_Bounds()
    {
        Assert.False(SearchTextNormalizer.ValidateQueryParameters("a", 1, 20).IsValid);
        Assert.False(SearchTextNormalizer.ValidateQueryParameters(new string('x', 121), 1, 20).IsValid);
        Assert.False(SearchTextNormalizer.ValidateQueryParameters("seramik", 0, 20).IsValid);
        Assert.False(SearchTextNormalizer.ValidateQueryParameters("seramik", 1, 51).IsValid);
        Assert.True(SearchTextNormalizer.ValidateQueryParameters("seramik", 1, 20).IsValid);
        Assert.True(SearchTextNormalizer.ValidateQueryParameters("", 1, 20, allowEmptyQuery: true).IsValid);
    }
}

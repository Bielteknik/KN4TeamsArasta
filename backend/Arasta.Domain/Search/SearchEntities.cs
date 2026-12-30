namespace Arasta.Domain.Search;

public enum SearchContentType
{
    All = 0,
    Product = 1,
    Store = 2,
    Collection = 3,
    Story = 4,
    Editorial = 5,
    Workshop = 6,
    Campaign = 7
}

public enum SearchSortOption
{
    Relevance = 0,
    Newest = 1,
    PriceAsc = 2,
    PriceDesc = 3
}

public sealed class SearchHistoryRecord
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; init; }
    public string QueryText { get; set; } = string.Empty;
    public string NormalizedQuery { get; set; } = string.Empty;
    public string Scope { get; set; } = "all";
    public int ResultCount { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset LastSearchedAtUtc { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class SearchQueryStat
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string NormalizedQuery { get; set; } = string.Empty;
    public string DisplayQuery { get; set; } = string.Empty;
    public long SearchCount { get; set; } = 1;
    public int LastResultCount { get; set; }
    public DateTimeOffset LastSearchedAtUtc { get; set; } = DateTimeOffset.UtcNow;
}

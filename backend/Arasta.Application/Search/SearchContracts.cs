using Arasta.Domain.Search;

namespace Arasta.Application.Search;

public sealed record UnifiedSearchRequest(
    string? Query,
    SearchContentType ContentType = SearchContentType.All,
    string? CategorySlug = null,
    string? StoreFilter = null,
    long? MinPriceKurus = null,
    long? MaxPriceKurus = null,
    SearchSortOption Sort = SearchSortOption.Relevance,
    int Page = 1,
    int PageSize = 20);

public sealed record UnifiedSearchResultItemDto(
    string Id,
    string ContentType,
    string Title,
    string Subtitle,
    string Summary,
    string Slug,
    string ImageUrl,
    string? CategorySlug,
    string? CategoryName,
    string? StoreId,
    string? StoreName,
    long? PriceKurus,
    long? DiscountedPriceKurus,
    string? Currency,
    string? Badge,
    DateTimeOffset? PublishedAtUtc,
    double RelevanceScore);

public sealed record UnifiedSearchResponseDto(
    string Query,
    string NormalizedQuery,
    IReadOnlyList<UnifiedSearchResultItemDto> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages,
    IReadOnlyDictionary<string, int> CountsByType);

public sealed record SearchSuggestionDto(
    string Text,
    string Type,
    string? Slug);

public sealed record SearchSuggestionsResponseDto(
    string Query,
    IReadOnlyList<SearchSuggestionDto> Suggestions,
    IReadOnlyList<string> PopularSearches);

public sealed record SearchHistoryItemDto(
    Guid Id,
    string QueryText,
    string Scope,
    int ResultCount,
    DateTimeOffset LastSearchedAtUtc);

public sealed record SaveSearchHistoryRequest(
    string QueryText,
    string? Scope = "all",
    int ResultCount = 0);

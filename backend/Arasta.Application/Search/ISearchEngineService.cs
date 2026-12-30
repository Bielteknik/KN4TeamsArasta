namespace Arasta.Application.Search;

public interface ISearchEngineService
{
    Task<UnifiedSearchResponseDto> SearchAsync(
        UnifiedSearchRequest request,
        CancellationToken cancellationToken = default);

    Task<SearchSuggestionsResponseDto> GetSuggestionsAsync(
        string? query,
        int limit = 8,
        CancellationToken cancellationToken = default);
}

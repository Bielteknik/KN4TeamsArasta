using Arasta.Application.Search;
using Arasta.Domain.Common;
using Arasta.Domain.Search;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/public/search")]
[AllowAnonymous]
[EnableRateLimiting("search")]
public sealed class PublicSearchController(ISearchEngineService searchEngine) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Search(
        [FromQuery(Name = "q")] string? query = null,
        [FromQuery] string? contentType = null,
        [FromQuery] string? category = null,
        [FromQuery] string? store = null,
        [FromQuery] long? minPriceKurus = null,
        [FromQuery] long? maxPriceKurus = null,
        [FromQuery] string? sort = "relevance",
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var parsedType = ParseContentType(contentType);
        if (parsedType is null)
        {
            return BadRequest(new
            {
                type = "https://api.arasta.org.tr/problems/validation",
                title = "Geçersiz içerik türü",
                status = 400,
                detail = "Desteklenmeyen contentType parametresi.",
                code = ApiErrorCodes.ValidationError
            });
        }

        if (minPriceKurus.HasValue && minPriceKurus.Value < 0 ||
            maxPriceKurus.HasValue && maxPriceKurus.Value < 0 ||
            (minPriceKurus.HasValue && maxPriceKurus.HasValue && minPriceKurus.Value > maxPriceKurus.Value))
        {
            return BadRequest(new
            {
                type = "https://api.arasta.org.tr/problems/validation",
                title = "Geçersiz fiyat aralığı",
                status = 400,
                detail = "Fiyat aralığı sıfırdan küçük olamaz ve alt sınır üst sınırı aşamaz.",
                code = ApiErrorCodes.ValidationError
            });
        }

        var hasDiscoveryFilter = parsedType.Value != SearchContentType.All ||
                                 !string.IsNullOrWhiteSpace(category) ||
                                 !string.IsNullOrWhiteSpace(store) ||
                                 minPriceKurus.HasValue ||
                                 maxPriceKurus.HasValue;

        var (isValid, errorMessage) = SearchTextNormalizer.ValidateQueryParameters(
            query,
            page,
            pageSize,
            allowEmptyQuery: hasDiscoveryFilter);

        if (!isValid)
        {
            return BadRequest(new
            {
                type = "https://api.arasta.org.tr/problems/validation",
                title = "Geçersiz arama parametreleri",
                status = 400,
                detail = errorMessage,
                code = ApiErrorCodes.ValidationError
            });
        }

        var parsedSort = ParseSort(sort);
        var result = await searchEngine.SearchAsync(
            new UnifiedSearchRequest(
                query,
                parsedType.Value,
                category,
                store,
                minPriceKurus,
                maxPriceKurus,
                parsedSort,
                page,
                pageSize),
            cancellationToken);

        return Ok(result);
    }

    [HttpGet("suggestions")]
    public async Task<IActionResult> Suggestions(
        [FromQuery(Name = "q")] string? query = null,
        [FromQuery] int limit = 8,
        CancellationToken cancellationToken = default)
    {
        if (!string.IsNullOrWhiteSpace(query) && query.Trim().Length > SearchTextNormalizer.MaxQueryLength)
        {
            return BadRequest(new
            {
                type = "https://api.arasta.org.tr/problems/validation",
                title = "Geçersiz arama sorgusu",
                status = 400,
                detail = $"Arama sorgusu en fazla {SearchTextNormalizer.MaxQueryLength} karakter olabilir.",
                code = ApiErrorCodes.ValidationError
            });
        }

        var result = await searchEngine.GetSuggestionsAsync(query, limit, cancellationToken);
        return Ok(result);
    }

    private static SearchContentType? ParseContentType(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return SearchContentType.All;
        }

        return value.Trim().ToLowerInvariant() switch
        {
            "all" => SearchContentType.All,
            "product" or "products" => SearchContentType.Product,
            "store" or "stores" or "artisan" or "artisans" => SearchContentType.Store,
            "collection" or "collections" => SearchContentType.Collection,
            "story" or "stories" => SearchContentType.Story,
            "editorial" or "editorials" => SearchContentType.Editorial,
            "workshop" or "workshops" => SearchContentType.Workshop,
            "campaign" or "campaigns" => SearchContentType.Campaign,
            _ => null
        };
    }

    private static SearchSortOption ParseSort(string? value) =>
        value?.Trim().ToLowerInvariant() switch
        {
            "newest" => SearchSortOption.Newest,
            "price_asc" or "price-asc" => SearchSortOption.PriceAsc,
            "price_desc" or "price-desc" => SearchSortOption.PriceDesc,
            _ => SearchSortOption.Relevance
        };
}

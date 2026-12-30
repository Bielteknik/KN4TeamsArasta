using Arasta.Application.Search;
using Arasta.Domain.Catalog;
using Arasta.Domain.Cms;
using Arasta.Domain.Search;
using Arasta.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Infrastructure.Search;

public sealed class PostgresSearchEngineService(ArastaDbContext dbContext) : ISearchEngineService
{
    private static readonly string[] DefaultPopularTerms =
    [
        "İğne oyası",
        "El yapımı seramik",
        "Amigurumi",
        "Ahşap tasarım",
        "Kanaviçe",
        "El dokuması tekstil"
    ];

    public async Task<UnifiedSearchResponseDto> SearchAsync(
        UnifiedSearchRequest request,
        CancellationToken cancellationToken = default)
    {
        var rawQuery = request.Query?.Trim() ?? string.Empty;
        var normalizedQuery = SearchTextNormalizer.NormalizeTurkish(rawQuery);
        var queryTokens = SearchTextNormalizer.Tokenize(normalizedQuery);
        var hasQuery = queryTokens.Count > 0;

        var categorySlug = request.CategorySlug?.Trim();
        var storeFilter = request.StoreFilter?.Trim();
        var hasStoreGuid = Guid.TryParse(storeFilter, out var storeGuid);

        var candidates = new List<UnifiedSearchResultItemDto>();

        // 1. Products (only published, approved/published store, active vendor, non-closed store, saleable stock)
        if (request.ContentType is SearchContentType.All or SearchContentType.Product)
        {
            var prodQuery = dbContext.Products.AsNoTracking()
                .Where(p =>
                    p.DeletedAtUtc == null &&
                    p.IsPublished &&
                    p.ModerationStatus == ModerationStatus.Published &&
                    p.Store.IsPublished &&
                    (p.Store.ModerationStatus == ModerationStatus.Approved || p.Store.ModerationStatus == ModerationStatus.Published) &&
                    !p.Store.Vendor.IsSuspended &&
                    p.Store.OperatingStatus != StoreOperatingStatus.Closed &&
                    (p.StockPolicy != StockPolicy.TrackInventory ||
                     p.Stocks.Any(s => s.QuantityOnHand - s.ReservedQuantity > 0)));

            if (!string.IsNullOrWhiteSpace(categorySlug))
            {
                prodQuery = prodQuery.Where(p =>
                    p.Category.Slug == categorySlug ||
                    (p.Category.ParentCategory != null && p.Category.ParentCategory.Slug == categorySlug));
            }

            if (!string.IsNullOrWhiteSpace(storeFilter))
            {
                prodQuery = hasStoreGuid
                    ? prodQuery.Where(p => p.StoreId == storeGuid)
                    : prodQuery.Where(p => p.Store.Slug == storeFilter);
            }

            if (request.MinPriceKurus.HasValue)
            {
                var minP = request.MinPriceKurus.Value;
                prodQuery = prodQuery.Where(p => (p.DiscountedPriceKurus ?? p.PriceKurus) >= minP);
            }

            if (request.MaxPriceKurus.HasValue)
            {
                var maxP = request.MaxPriceKurus.Value;
                prodQuery = prodQuery.Where(p => (p.DiscountedPriceKurus ?? p.PriceKurus) <= maxP);
            }

            var products = await prodQuery
                .Select(p => new
                {
                    p.Id,
                    p.Title,
                    p.ShortDescription,
                    p.SubCraft,
                    p.Material,
                    p.Slug,
                    p.PriceKurus,
                    p.DiscountedPriceKurus,
                    p.Currency,
                    p.CreatedAtUtc,
                    CategorySlug = p.Category.Slug,
                    CategoryName = p.Category.Name,
                    p.StoreId,
                    StoreName = p.Store.StoreName,
                    ImageUrl = p.Images.OrderByDescending(i => i.IsPrimary).ThenBy(i => i.DisplayOrder).Select(i => i.Url).FirstOrDefault() ?? string.Empty
                })
                .ToListAsync(cancellationToken);

            foreach (var p in products)
            {
                var score = hasQuery
                    ? SearchTextNormalizer.ScoreMatch(normalizedQuery, queryTokens,
                    [
                        (p.Title, 5.0),
                        (p.SubCraft, 3.0),
                        (p.CategoryName, 2.5),
                        (p.StoreName, 2.0),
                        (p.Material, 1.8),
                        (p.ShortDescription, 1.2)
                    ])
                    : 1.0;

                if (score <= 0)
                {
                    continue;
                }

                candidates.Add(new UnifiedSearchResultItemDto(
                    p.Id.ToString(),
                    "product",
                    p.Title,
                    p.StoreName,
                    p.ShortDescription,
                    p.Slug,
                    p.ImageUrl,
                    p.CategorySlug,
                    p.CategoryName,
                    p.StoreId.ToString(),
                    p.StoreName,
                    p.PriceKurus,
                    p.DiscountedPriceKurus,
                    p.Currency,
                    p.SubCraft,
                    p.CreatedAtUtc,
                    score));
            }
        }

        // 2. Stores (only published, approved/published, active vendor, non-closed)
        if (request.ContentType is SearchContentType.All or SearchContentType.Store &&
            !request.MinPriceKurus.HasValue &&
            !request.MaxPriceKurus.HasValue)
        {
            var storeQuery = dbContext.Stores.AsNoTracking()
                .Where(s =>
                    s.IsPublished &&
                    (s.ModerationStatus == ModerationStatus.Approved || s.ModerationStatus == ModerationStatus.Published) &&
                    !s.Vendor.IsSuspended &&
                    s.OperatingStatus != StoreOperatingStatus.Closed);

            if (!string.IsNullOrWhiteSpace(categorySlug))
            {
                storeQuery = storeQuery.Where(s =>
                    s.PrimaryCategory.Slug == categorySlug ||
                    (s.PrimaryCategory.ParentCategory != null && s.PrimaryCategory.ParentCategory.Slug == categorySlug));
            }

            if (!string.IsNullOrWhiteSpace(storeFilter))
            {
                storeQuery = hasStoreGuid
                    ? storeQuery.Where(s => s.Id == storeGuid)
                    : storeQuery.Where(s => s.Slug == storeFilter);
            }

            var stores = await storeQuery
                .Select(s => new
                {
                    s.Id,
                    s.StoreName,
                    s.ArtisanName,
                    s.Specialty,
                    s.ShortDescription,
                    s.City,
                    s.Slug,
                    s.LogoUrl,
                    s.CoverImageUrl,
                    s.CreatedAtUtc,
                    CategorySlug = s.PrimaryCategory.Slug,
                    CategoryName = s.PrimaryCategory.Name
                })
                .ToListAsync(cancellationToken);

            foreach (var s in stores)
            {
                var score = hasQuery
                    ? SearchTextNormalizer.ScoreMatch(normalizedQuery, queryTokens,
                    [
                        (s.StoreName, 5.0),
                        (s.ArtisanName, 4.0),
                        (s.Specialty, 3.0),
                        (s.CategoryName, 2.0),
                        (s.City, 1.5),
                        (s.ShortDescription, 1.2)
                    ])
                    : 1.0;

                if (score <= 0)
                {
                    continue;
                }

                candidates.Add(new UnifiedSearchResultItemDto(
                    s.Id.ToString(),
                    "store",
                    s.StoreName,
                    $"{s.ArtisanName} · {s.City}",
                    s.ShortDescription,
                    s.Slug,
                    string.IsNullOrWhiteSpace(s.CoverImageUrl) ? s.LogoUrl : s.CoverImageUrl,
                    s.CategorySlug,
                    s.CategoryName,
                    s.Id.ToString(),
                    s.StoreName,
                    null,
                    null,
                    null,
                    s.Specialty,
                    s.CreatedAtUtc,
                    score));
            }
        }

        // 3. Collections (active & published, non-deleted)
        if (request.ContentType is SearchContentType.All or SearchContentType.Collection &&
            !request.MinPriceKurus.HasValue &&
            !request.MaxPriceKurus.HasValue)
        {
            var colQuery = dbContext.Collections.AsNoTracking()
                .Where(c => c.DeletedAtUtc == null && c.IsActive && c.IsPublished);

            if (!string.IsNullOrWhiteSpace(storeFilter))
            {
                colQuery = hasStoreGuid
                    ? colQuery.Where(c => c.StoreId == storeGuid)
                    : colQuery.Where(c => c.Store != null && c.Store.Slug == storeFilter);
            }

            var collections = await colQuery
                .Select(c => new
                {
                    c.Id,
                    c.Title,
                    c.Subtitle,
                    c.CuratorNote,
                    c.Season,
                    c.Slug,
                    c.CoverImageUrl,
                    c.CreatedAtUtc,
                    c.StoreId,
                    StoreName = c.Store != null ? c.Store.StoreName : null
                })
                .ToListAsync(cancellationToken);

            foreach (var c in collections)
            {
                var score = hasQuery
                    ? SearchTextNormalizer.ScoreMatch(normalizedQuery, queryTokens,
                    [
                        (c.Title, 5.0),
                        (c.Subtitle, 3.0),
                        (c.CuratorNote, 1.5),
                        (c.Season, 1.5),
                        (c.StoreName, 1.5)
                    ])
                    : 1.0;

                if (score <= 0)
                {
                    continue;
                }

                candidates.Add(new UnifiedSearchResultItemDto(
                    c.Id.ToString(),
                    "collection",
                    c.Title,
                    c.StoreName ?? "ARASTA Kürasyonu",
                    c.Subtitle,
                    c.Slug,
                    c.CoverImageUrl,
                    null,
                    null,
                    c.StoreId?.ToString(),
                    c.StoreName,
                    null,
                    null,
                    null,
                    c.Season,
                    c.CreatedAtUtc,
                    score));
            }
        }

        // 4. Published CMS Content (Story, Editorial, Workshop, Campaign)
        var requestedCmsTypes = GetRequestedCmsTypes(request.ContentType);
        if (requestedCmsTypes.Count > 0 &&
            !request.MinPriceKurus.HasValue &&
            !request.MaxPriceKurus.HasValue &&
            string.IsNullOrWhiteSpace(storeFilter))
        {
            var cmsQuery = from item in dbContext.ContentItems.AsNoTracking()
                           join rev in dbContext.ContentRevisions.AsNoTracking()
                               on item.PublishedRevisionId equals rev.Id
                           where item.Status == CmsContentStatus.Published
                                 && item.PublishedRevisionId != null
                                 && requestedCmsTypes.Contains(item.ContentType)
                           select new
                           {
                               item.Id,
                               item.ContentType,
                               item.Slug,
                               item.Category,
                               item.PublishedAtUtc,
                               rev.Title,
                               rev.Summary
                           };

            if (!string.IsNullOrWhiteSpace(categorySlug))
            {
                cmsQuery = cmsQuery.Where(x => x.Category == categorySlug);
            }

            var cmsRows = await cmsQuery.ToListAsync(cancellationToken);
            foreach (var row in cmsRows)
            {
                var score = hasQuery
                    ? SearchTextNormalizer.ScoreMatch(normalizedQuery, queryTokens,
                    [
                        (row.Title, 5.0),
                        (row.Summary, 2.5),
                        (row.Category, 1.5)
                    ])
                    : 1.0;

                if (score <= 0)
                {
                    continue;
                }

                var mappedType = row.ContentType switch
                {
                    CmsContentType.Story => "story",
                    CmsContentType.Editorial => "editorial",
                    CmsContentType.Workshop => "workshop",
                    CmsContentType.Campaign => "campaign",
                    _ => "editorial"
                };

                candidates.Add(new UnifiedSearchResultItemDto(
                    row.Id.ToString(),
                    mappedType,
                    row.Title,
                    row.Category ?? mappedType,
                    row.Summary,
                    row.Slug,
                    string.Empty,
                    row.Category,
                    row.Category,
                    null,
                    null,
                    null,
                    null,
                    null,
                    mappedType,
                    row.PublishedAtUtc,
                    score));
            }
        }

        // Counts by type before pagination
        var countsByType = candidates
            .GroupBy(x => x.ContentType, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.Count(), StringComparer.OrdinalIgnoreCase);

        // Sort
        IEnumerable<UnifiedSearchResultItemDto> ordered = request.Sort switch
        {
            SearchSortOption.Newest => candidates
                .OrderByDescending(x => x.PublishedAtUtc ?? DateTimeOffset.MinValue)
                .ThenByDescending(x => x.RelevanceScore),
            SearchSortOption.PriceAsc => candidates
                .OrderBy(x => x.DiscountedPriceKurus ?? x.PriceKurus ?? long.MaxValue)
                .ThenByDescending(x => x.RelevanceScore),
            SearchSortOption.PriceDesc => candidates
                .OrderByDescending(x => x.DiscountedPriceKurus ?? x.PriceKurus ?? long.MinValue)
                .ThenByDescending(x => x.RelevanceScore),
            _ => candidates
                .OrderByDescending(x => x.RelevanceScore)
                .ThenByDescending(x => x.PublishedAtUtc ?? DateTimeOffset.MinValue)
        };

        var totalCount = candidates.Count;
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)request.PageSize);
        var pagedItems = ordered
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .ToList();

        // Record anonymized query aggregate (no PII, only when valid query >= 2 chars)
        if (hasQuery && rawQuery.Length >= SearchTextNormalizer.MinQueryLength)
        {
            await UpsertQueryStatAsync(normalizedQuery, rawQuery, totalCount, cancellationToken);
        }

        return new UnifiedSearchResponseDto(
            rawQuery,
            normalizedQuery,
            pagedItems,
            request.Page,
            request.PageSize,
            totalCount,
            totalPages,
            countsByType);
    }

    public async Task<SearchSuggestionsResponseDto> GetSuggestionsAsync(
        string? query,
        int limit = 8,
        CancellationToken cancellationToken = default)
    {
        var cappedLimit = Math.Clamp(limit, 1, 20);
        var raw = query?.Trim() ?? string.Empty;
        var norm = SearchTextNormalizer.NormalizeTurkish(raw);
        var tokens = SearchTextNormalizer.Tokenize(norm);

        var suggestions = new List<SearchSuggestionDto>();

        if (tokens.Count > 0)
        {
            var prodTitles = await dbContext.Products.AsNoTracking()
                .Where(p =>
                    p.DeletedAtUtc == null &&
                    p.IsPublished &&
                    p.ModerationStatus == ModerationStatus.Published &&
                    p.Store.IsPublished &&
                    !p.Store.Vendor.IsSuspended &&
                    p.Store.OperatingStatus != StoreOperatingStatus.Closed)
                .Select(p => new { p.Title, p.Slug })
                .Take(250)
                .ToListAsync(cancellationToken);

            foreach (var p in prodTitles)
            {
                if (SearchTextNormalizer.ScoreMatch(norm, tokens, [(p.Title, 1.0)]) > 0)
                {
                    suggestions.Add(new SearchSuggestionDto(p.Title, "product", p.Slug));
                    if (suggestions.Count >= cappedLimit) break;
                }
            }

            if (suggestions.Count < cappedLimit)
            {
                var catRows = await dbContext.Categories.AsNoTracking()
                    .Where(c => c.IsActive && !c.IsArchived)
                    .Select(c => new { c.Name, c.Slug })
                    .ToListAsync(cancellationToken);

                foreach (var c in catRows)
                {
                    if (SearchTextNormalizer.ScoreMatch(norm, tokens, [(c.Name, 1.0)]) > 0)
                    {
                        suggestions.Add(new SearchSuggestionDto(c.Name, "category", c.Slug));
                        if (suggestions.Count >= cappedLimit) break;
                    }
                }
            }

            if (suggestions.Count < cappedLimit)
            {
                var storeRows = await dbContext.Stores.AsNoTracking()
                    .Where(s =>
                        s.IsPublished &&
                        (s.ModerationStatus == ModerationStatus.Approved || s.ModerationStatus == ModerationStatus.Published) &&
                        !s.Vendor.IsSuspended &&
                        s.OperatingStatus != StoreOperatingStatus.Closed)
                    .Select(s => new { s.StoreName, s.Slug })
                    .Take(150)
                    .ToListAsync(cancellationToken);

                foreach (var s in storeRows)
                {
                    if (SearchTextNormalizer.ScoreMatch(norm, tokens, [(s.StoreName, 1.0)]) > 0)
                    {
                        suggestions.Add(new SearchSuggestionDto(s.StoreName, "store", s.Slug));
                        if (suggestions.Count >= cappedLimit) break;
                    }
                }
            }
        }

        var topStats = await dbContext.SearchQueryStats.AsNoTracking()
            .Where(s => s.LastResultCount > 0)
            .OrderByDescending(s => s.SearchCount)
            .ThenByDescending(s => s.LastSearchedAtUtc)
            .Select(s => s.DisplayQuery)
            .Take(6)
            .ToListAsync(cancellationToken);

        IReadOnlyList<string> popular = topStats.Count > 0
            ? topStats
            : DefaultPopularTerms;

        return new SearchSuggestionsResponseDto(raw, suggestions, popular);
    }

    private async Task UpsertQueryStatAsync(
        string normalizedQuery,
        string displayQuery,
        int resultCount,
        CancellationToken cancellationToken)
    {
        try
        {
            var existing = await dbContext.SearchQueryStats
                .FirstOrDefaultAsync(x => x.NormalizedQuery == normalizedQuery, cancellationToken);

            if (existing is null)
            {
                dbContext.SearchQueryStats.Add(new SearchQueryStat
                {
                    NormalizedQuery = normalizedQuery,
                    DisplayQuery = displayQuery.Length > 120 ? displayQuery[..120] : displayQuery,
                    SearchCount = 1,
                    LastResultCount = resultCount,
                    LastSearchedAtUtc = DateTimeOffset.UtcNow
                });
            }
            else
            {
                existing.SearchCount++;
                existing.LastResultCount = resultCount;
                existing.LastSearchedAtUtc = DateTimeOffset.UtcNow;
            }

            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Ignore benign concurrent stat upsert race on public search
        }
    }

    private static List<CmsContentType> GetRequestedCmsTypes(SearchContentType contentType) =>
        contentType switch
        {
            SearchContentType.All =>
            [
                CmsContentType.Story,
                CmsContentType.Editorial,
                CmsContentType.Workshop,
                CmsContentType.Campaign
            ],
            SearchContentType.Story => [CmsContentType.Story],
            SearchContentType.Editorial => [CmsContentType.Editorial],
            SearchContentType.Workshop => [CmsContentType.Workshop],
            SearchContentType.Campaign => [CmsContentType.Campaign],
            _ => []
        };
}

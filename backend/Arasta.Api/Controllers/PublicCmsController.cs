using Arasta.Api.Common;
using Arasta.Application.Cms;
using Arasta.Domain.Cms;
using Arasta.Domain.Common;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/public/cms")]
[AllowAnonymous]
public sealed class PublicCmsController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet("content")]
    public async Task<IActionResult> ListPublishedContent(
        [FromQuery] CmsContentType? contentType = null,
        [FromQuery] string? category = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize, search);
        var query = from item in dbContext.ContentItems.AsNoTracking()
                    join rev in dbContext.ContentRevisions.AsNoTracking()
                        on item.PublishedRevisionId equals rev.Id
                    where item.Status == CmsContentStatus.Published && item.PublishedRevisionId != null
                    select new { item, rev };

        if (contentType.HasValue)
        {
            query = query.Where(x => x.item.ContentType == contentType.Value);
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            var cat = category.Trim();
            query = query.Where(x => x.item.Category == cat);
        }

        if (!string.IsNullOrWhiteSpace(paged.Search))
        {
            var term = paged.Search.Trim().ToLowerInvariant();
            query = query.Where(x =>
                x.rev.Title.ToLower().Contains(term) ||
                x.item.Slug.ToLower().Contains(term) ||
                x.rev.Summary.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderByDescending(x => x.item.PublishedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var dtos = rows.Select(x => new PublicContentItemDto(
            x.item.Id,
            x.item.ContentType.ToString(),
            x.rev.Title,
            x.item.Slug,
            x.rev.Summary,
            x.rev.Content,
            x.rev.CoverImageId,
            x.item.Category,
            x.item.TagsJson,
            x.rev.MetadataJson,
            x.item.PublishedAtUtc)).ToList();

        var totalPages = (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        return Ok(new PagedResponse<PublicContentItemDto>(
            dtos,
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("content/{slugOrId}")]
    public async Task<IActionResult> GetPublishedContent(string slugOrId, CancellationToken cancellationToken)
    {
        var isGuid = Guid.TryParse(slugOrId, out var id);
        var row = await (
            from item in dbContext.ContentItems.AsNoTracking()
            join rev in dbContext.ContentRevisions.AsNoTracking()
                on item.PublishedRevisionId equals rev.Id
            where item.Status == CmsContentStatus.Published
                  && item.PublishedRevisionId != null
                  && (isGuid ? item.Id == id : item.Slug == slugOrId)
            select new { item, rev }
        ).FirstOrDefaultAsync(cancellationToken);

        if (row is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "İçerik bulunamadı", $"'{slugOrId}' yayında olan bir içerik değil veya bulunamadı.", "not-found");
        }

        return Ok(new PublicContentItemDto(
            row.item.Id,
            row.item.ContentType.ToString(),
            row.rev.Title,
            row.item.Slug,
            row.rev.Summary,
            row.rev.Content,
            row.rev.CoverImageId,
            row.item.Category,
            row.item.TagsJson,
            row.rev.MetadataJson,
            row.item.PublishedAtUtc));
    }

    [HttpGet("pages")]
    public async Task<IActionResult> ListPublishedPages(CancellationToken cancellationToken)
    {
        var pages = await dbContext.ContentPages
            .AsNoTracking()
            .Include(p => p.Sections)
            .Where(p => p.Status == CmsContentStatus.Published)
            .OrderByDescending(p => p.PublishedAtUtc)
            .ToListAsync(cancellationToken);

        return Ok(pages.Select(MapPublicPage).ToList());
    }

    [HttpGet("pages/{slugOrId}")]
    public async Task<IActionResult> GetPublishedPage(string slugOrId, CancellationToken cancellationToken)
    {
        var isGuid = Guid.TryParse(slugOrId, out var id);
        var page = await dbContext.ContentPages
            .AsNoTracking()
            .Include(p => p.Sections)
            .FirstOrDefaultAsync(p =>
                p.Status == CmsContentStatus.Published &&
                (isGuid ? p.Id == id : p.Slug == slugOrId),
                cancellationToken);

        if (page is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sayfa bulunamadı", $"'{slugOrId}' yayında olan bir sayfa değil veya bulunamadı.", "not-found");
        }

        return Ok(MapPublicPage(page));
    }

    private static PublicContentPageDto MapPublicPage(ContentPage p) => new(
        p.Id,
        p.Slug,
        p.Title,
        p.Description,
        p.PublishedAtUtc,
        p.Sections
            .Where(s => s.IsActive)
            .OrderBy(s => s.SortOrder)
            .ThenBy(s => s.Title)
            .Select(s => new PublicContentSectionDto(
                s.Id,
                s.SectionType.ToString(),
                s.Title,
                s.SortOrder,
                s.SettingsJson,
                s.ContentDataJson))
            .ToList());
}

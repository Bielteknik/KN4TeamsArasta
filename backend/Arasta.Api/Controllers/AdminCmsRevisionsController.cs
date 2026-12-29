using Arasta.Api.Common;
using Arasta.Application.Cms;
using Arasta.Domain.Common;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/admin/cms/revisions")]
[Authorize(Policy = "Arasta.Permission.icerik.view")]
public sealed class AdminCmsRevisionsController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(
        [FromQuery] Guid? contentItemId = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.ContentRevisions.AsNoTracking().AsQueryable();

        if (contentItemId.HasValue)
        {
            query = query.Where(r => r.ContentItemId == contentItemId.Value);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(r => r.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var totalPages = (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        return Ok(new PagedResponse<ContentRevisionDto>(
            items.Select(CmsControllerHelper.ToRevisionDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("{revisionId:guid}")]
    public async Task<IActionResult> GetById(Guid revisionId, CancellationToken cancellationToken)
    {
        var revision = await dbContext.ContentRevisions
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == revisionId, cancellationToken);

        if (revision is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Revizyon bulunamadı", $"'{revisionId}' kimliğine sahip revizyon bulunamadı.", "not-found");
        }

        return Ok(CmsControllerHelper.ToRevisionDto(revision));
    }
}

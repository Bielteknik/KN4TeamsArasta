using System.Text.Json;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Cms;
using Arasta.Domain.Audit;
using Arasta.Domain.Catalog;
using Arasta.Domain.Cms;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/admin/cms/pages")]
[Authorize]
public sealed class AdminCmsPagesController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "Arasta.Permission.icerik.view")]
    public async Task<IActionResult> List(
        [FromQuery] CmsContentStatus? status = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize, search);
        var query = dbContext.ContentPages
            .AsNoTracking()
            .Include(p => p.Sections)
            .AsQueryable();

        if (status.HasValue)
        {
            query = query.Where(p => p.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(paged.Search))
        {
            var term = paged.Search.Trim().ToLowerInvariant();
            query = query.Where(p => p.Title.ToLower().Contains(term) || p.Slug.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(p => p.UpdatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var totalPages = (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        return Ok(new PagedResponse<ContentPageDto>(
            items.Select(CmsControllerHelper.ToPageDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("{slugOrId}")]
    [Authorize(Policy = "Arasta.Permission.icerik.view")]
    public async Task<IActionResult> GetBySlugOrId(string slugOrId, CancellationToken cancellationToken)
    {
        var isGuid = Guid.TryParse(slugOrId, out var id);
        var page = await dbContext.ContentPages
            .AsNoTracking()
            .Include(p => p.Sections)
            .FirstOrDefaultAsync(p => isGuid ? p.Id == id : p.Slug == slugOrId, cancellationToken);

        if (page is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sayfa bulunamadı", $"'{slugOrId}' sayfası bulunamadı.", "not-found");
        }

        return Ok(CmsControllerHelper.ToPageDto(page));
    }

    [HttpPost]
    [Authorize(Policy = "Arasta.Permission.icerik.create")]
    public async Task<IActionResult> Create(
        [FromBody] CreateContentPageRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Başlık zorunlu", "Sayfa başlığı boş olamaz.", "validation-error");
        }

        var titleCheck = CmsContentValidator.ValidateTextField(request.Title, "Title");
        var descCheck = CmsContentValidator.ValidateTextField(request.Description, "Description");
        if (!titleCheck.IsValid || !descCheck.IsValid)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz sayfa verisi", titleCheck.ErrorMessage ?? descCheck.ErrorMessage!, "validation-error");
        }

        var slug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? request.Title : request.Slug);
        if (string.IsNullOrWhiteSpace(slug))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz slug", "Geçerli bir sayfa slug'ı oluşturulamadı.", "validation-error");
        }

        if (await dbContext.ContentPages.AnyAsync(p => p.Slug == slug, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Slug kullanımda", $"'{slug}' slug değerine sahip bir sayfa zaten var.", "business-rule-violation");
        }

        var sectionsError = ValidateSections(request.Sections);
        if (sectionsError is not null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz bölüm verisi", sectionsError, "validation-error");
        }

        var (actorId, actorName, actorRole) = CmsControllerHelper.GetActor(User);
        var now = DateTimeOffset.UtcNow;

        var page = new ContentPage
        {
            Id = Guid.NewGuid(),
            Slug = slug,
            Title = request.Title.Trim(),
            Description = request.Description?.Trim() ?? string.Empty,
            Status = CmsContentStatus.Draft,
            ContentItemId = request.ContentItemId,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            CreatedBy = actorId,
            UpdatedBy = actorId
        };

        if (request.Sections is { Count: > 0 })
        {
            foreach (var s in request.Sections)
            {
                page.Sections.Add(new ContentSection
                {
                    Id = Guid.NewGuid(),
                    PageId = page.Id,
                    SectionType = s.SectionType,
                    Title = s.Title.Trim(),
                    SortOrder = s.SortOrder,
                    IsActive = s.IsActive,
                    SettingsJson = s.SettingsJson.Trim(),
                    ContentDataJson = s.ContentDataJson.Trim(),
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                });
            }
        }

        dbContext.ContentPages.Add(page);

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Create, AdminModuleIds.Icerik,
                "ContentPage", page.Id.ToString(),
                $"CMS sayfası oluşturuldu: {page.Slug}",
                null,
                JsonSerializer.Serialize(new { page.Id, page.Slug, sectionCount = page.Sections.Count }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetBySlugOrId), new { slugOrId = page.Id }, CmsControllerHelper.ToPageDto(page));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.icerik.edit")]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdateContentPageRequest request,
        CancellationToken cancellationToken)
    {
        var page = await dbContext.ContentPages
            .Include(p => p.Sections)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (page is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sayfa bulunamadı", $"'{id}' kimliğine sahip sayfa bulunamadı.", "not-found");
        }

        if (request.RowVersion.HasValue && request.RowVersion.Value != page.RowVersion)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması", "Sayfa başka bir kullanıcı tarafından güncellenmiş.", "concurrency-conflict");
        }

        if (string.IsNullOrWhiteSpace(request.Title))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Başlık zorunlu", "Sayfa başlığı boş olamaz.", "validation-error");
        }

        var titleCheck = CmsContentValidator.ValidateTextField(request.Title, "Title");
        var descCheck = CmsContentValidator.ValidateTextField(request.Description, "Description");
        if (!titleCheck.IsValid || !descCheck.IsValid)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz sayfa verisi", titleCheck.ErrorMessage ?? descCheck.ErrorMessage!, "validation-error");
        }

        var slug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? request.Title : request.Slug);
        if (string.IsNullOrWhiteSpace(slug))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz slug", "Geçerli bir sayfa slug'ı oluşturulamadı.", "validation-error");
        }

        if (await dbContext.ContentPages.AnyAsync(p => p.Slug == slug && p.Id != id, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Slug kullanımda", $"'{slug}' slug değerine sahip bir sayfa zaten var.", "business-rule-violation");
        }

        var (actorId, actorName, actorRole) = CmsControllerHelper.GetActor(User);
        page.Title = request.Title.Trim();
        page.Slug = slug;
        page.Description = request.Description?.Trim() ?? string.Empty;
        page.ContentItemId = request.ContentItemId;
        page.UpdatedAtUtc = DateTimeOffset.UtcNow;
        page.UpdatedBy = actorId;

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Edit, AdminModuleIds.Icerik,
                "ContentPage", page.Id.ToString(),
                $"CMS sayfası güncellendi: {page.Slug}",
                null,
                JsonSerializer.Serialize(new { page.Id, page.Slug, page.Title }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(CmsControllerHelper.ToPageDto(page));
    }

    [HttpPut("{id:guid}/sections")]
    [Authorize(Policy = "Arasta.Permission.icerik.edit")]
    public async Task<IActionResult> ReplaceSections(
        Guid id,
        [FromBody] ReplacePageSectionsRequest request,
        CancellationToken cancellationToken)
    {
        var page = await dbContext.ContentPages
            .Include(p => p.Sections)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (page is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sayfa bulunamadı", $"'{id}' kimliğine sahip sayfa bulunamadı.", "not-found");
        }

        var sectionsError = ValidateSections(request.Sections);
        if (sectionsError is not null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz bölüm verisi", sectionsError, "validation-error");
        }

        var (actorId, actorName, actorRole) = CmsControllerHelper.GetActor(User);
        var now = DateTimeOffset.UtcNow;

        dbContext.ContentSections.RemoveRange(page.Sections);
        page.Sections.Clear();

        foreach (var s in request.Sections)
        {
            var section = new ContentSection
            {
                Id = Guid.NewGuid(),
                PageId = page.Id,
                SectionType = s.SectionType,
                Title = s.Title.Trim(),
                SortOrder = s.SortOrder,
                IsActive = s.IsActive,
                SettingsJson = s.SettingsJson.Trim(),
                ContentDataJson = s.ContentDataJson.Trim(),
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };
            dbContext.ContentSections.Add(section);
            page.Sections.Add(section);
        }

        page.UpdatedAtUtc = now;
        page.UpdatedBy = actorId;

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Edit, AdminModuleIds.Icerik,
                "ContentPage", page.Id.ToString(),
                $"CMS sayfa bölümleri güncellendi ({page.Sections.Count} bölüm)",
                null,
                JsonSerializer.Serialize(new { page.Slug, sectionCount = page.Sections.Count }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(CmsControllerHelper.ToPageDto(page));
    }

    [HttpPost("{id:guid}/transition")]
    public async Task<IActionResult> Transition(
        Guid id,
        [FromBody] TransitionContentStatusRequest request,
        CancellationToken cancellationToken)
    {
        var (actorId, actorName, actorRole) = CmsControllerHelper.GetActor(User);
        var requiredAction = CmsControllerHelper.GetRequiredActionForTransition(request.NextStatus);
        if (!RbacMatrix.HasPermission(actorRole, AdminModuleIds.Icerik, requiredAction))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Yetki yetersiz", $"'{request.NextStatus}' durumuna geçiş için '{requiredAction}' yetkisi gereklidir.", "forbidden");
        }

        var page = await dbContext.ContentPages
            .Include(p => p.Sections)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (page is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sayfa bulunamadı", $"'{id}' kimliğine sahip sayfa bulunamadı.", "not-found");
        }

        if (!CmsContentTransitions.CanTransition(page.Status, request.NextStatus))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz durum geçişi", $"'{page.Status}' durumundan '{request.NextStatus}' durumuna geçilemez.", "business-rule-violation");
        }

        var now = DateTimeOffset.UtcNow;
        if (request.NextStatus == CmsContentStatus.Scheduled &&
            (!request.ScheduledAtUtc.HasValue || request.ScheduledAtUtc.Value <= now))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz zamanlama tarihi", "Zamanlanmış yayınlama için gelecekte bir UTC tarih verilmelidir.", "validation-error");
        }

        var prevStatus = page.Status;
        page.Status = request.NextStatus;
        page.UpdatedAtUtc = now;
        page.UpdatedBy = actorId;

        if (request.NextStatus == CmsContentStatus.Published)
        {
            page.PublishedAtUtc = now;
            page.ScheduledAtUtc = null;
        }
        else if (request.NextStatus == CmsContentStatus.Scheduled)
        {
            page.ScheduledAtUtc = request.ScheduledAtUtc;
        }

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                requiredAction, AdminModuleIds.Icerik,
                "ContentPage", page.Id.ToString(),
                $"CMS sayfa durum geçişi: {prevStatus} -> {request.NextStatus}",
                JsonSerializer.Serialize(new { status = prevStatus.ToString() }),
                JsonSerializer.Serialize(new { status = request.NextStatus.ToString(), reason = request.Reason }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(CmsControllerHelper.ToPageDto(page));
    }

    private static string? ValidateSections(IReadOnlyList<UpsertContentSectionRequest>? sections)
    {
        if (sections is null) return null;

        foreach (var s in sections)
        {
            if (string.IsNullOrWhiteSpace(s.Title))
                return "Bölüm başlığı boş olamaz.";
            if (s.SortOrder < 0)
                return "Bölüm sıra numarası negatif olamaz.";

            var titleCheck = CmsContentValidator.ValidateTextField(s.Title, "Section.Title");
            if (!titleCheck.IsValid) return titleCheck.ErrorMessage;

            var settingsCheck = CmsContentValidator.ValidateJsonObject(s.SettingsJson, "Section.SettingsJson");
            if (!settingsCheck.IsValid) return settingsCheck.ErrorMessage;

            var dataCheck = CmsContentValidator.ValidateJsonObject(s.ContentDataJson, "Section.ContentDataJson");
            if (!dataCheck.IsValid) return dataCheck.ErrorMessage;
        }

        return null;
    }
}

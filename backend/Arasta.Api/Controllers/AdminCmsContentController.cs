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
[Route("api/v1/admin/cms/content")]
[Authorize]
public sealed class AdminCmsContentController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "Arasta.Permission.icerik.view")]
    public async Task<IActionResult> List(
        [FromQuery] CmsContentType? contentType = null,
        [FromQuery] CmsContentStatus? status = null,
        [FromQuery] string? category = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize, search);
        var query = dbContext.ContentItems.AsNoTracking().AsQueryable();

        if (contentType.HasValue)
        {
            query = query.Where(c => c.ContentType == contentType.Value);
        }

        if (status.HasValue)
        {
            query = query.Where(c => c.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            var cat = category.Trim();
            query = query.Where(c => c.Category == cat);
        }

        if (!string.IsNullOrWhiteSpace(paged.Search))
        {
            var term = paged.Search.Trim().ToLowerInvariant();
            query = query.Where(c =>
                c.Title.ToLower().Contains(term) ||
                c.Slug.ToLower().Contains(term) ||
                c.Summary.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(c => c.UpdatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var totalPages = (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        return Ok(new PagedResponse<ContentItemSummaryDto>(
            items.Select(CmsControllerHelper.ToSummaryDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.icerik.view")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var item = await dbContext.ContentItems
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

        if (item is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "İçerik bulunamadı", $"'{id}' kimliğine sahip içerik bulunamadı.", "not-found");
        }

        return Ok(CmsControllerHelper.ToDetailDto(item));
    }

    [HttpPost]
    [Authorize(Policy = "Arasta.Permission.icerik.create")]
    public async Task<IActionResult> Create(
        [FromBody] CreateContentItemRequest request,
        CancellationToken cancellationToken)
    {
        var validationError = ValidateContentFields(
            request.Title, request.Summary, request.Content, request.TagsJson, request.MetadataJson);
        if (validationError is not null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz içerik verisi", validationError, "validation-error");
        }

        var slug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? request.Title : request.Slug);
        if (string.IsNullOrWhiteSpace(slug))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz slug", "Geçerli bir slug oluşturulamadı.", "validation-error");
        }

        if (await dbContext.ContentItems.AnyAsync(c => c.Slug == slug, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Slug kullanımda", $"'{slug}' slug değeri başka bir içerikte kullanılıyor.", "business-rule-violation");
        }

        var (actorId, actorName, actorRole) = CmsControllerHelper.GetActor(User);
        var now = DateTimeOffset.UtcNow;

        var item = new ContentItem
        {
            Id = Guid.NewGuid(),
            ContentType = request.ContentType,
            Title = request.Title.Trim(),
            Slug = slug,
            Summary = request.Summary?.Trim() ?? string.Empty,
            Content = request.Content.Trim(),
            Status = CmsContentStatus.Draft,
            CoverImageId = request.CoverImageId?.Trim(),
            Category = request.Category?.Trim(),
            TagsJson = string.IsNullOrWhiteSpace(request.TagsJson) ? "[]" : request.TagsJson.Trim(),
            MetadataJson = string.IsNullOrWhiteSpace(request.MetadataJson) ? "{}" : request.MetadataJson.Trim(),
            CurrentRevisionNumber = 1,
            PublishedRevisionId = null,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            CreatedBy = actorId,
            UpdatedBy = actorId
        };

        var revision = new ContentRevision
        {
            Id = Guid.NewGuid(),
            ContentItemId = item.Id,
            RevisionNumber = 1,
            Title = item.Title,
            Summary = item.Summary,
            Content = item.Content,
            CoverImageId = item.CoverImageId,
            MetadataJson = item.MetadataJson,
            StatusAtRevision = item.Status,
            ChangeNote = string.IsNullOrWhiteSpace(request.ChangeNote) ? "İlk taslak oluşturuldu." : request.ChangeNote.Trim(),
            CreatedAtUtc = now,
            CreatedBy = actorId,
            CreatedByName = actorName
        };

        dbContext.ContentItems.Add(item);
        dbContext.ContentRevisions.Add(revision);

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Create, AdminModuleIds.Icerik,
                "ContentItem", item.Id.ToString(),
                $"CMS içeriği oluşturuldu: {item.Slug}",
                null,
                JsonSerializer.Serialize(new { item.Id, item.Slug, ContentType = item.ContentType.ToString(), Status = item.Status.ToString() }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = item.Id }, CmsControllerHelper.ToDetailDto(item));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.icerik.edit")]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] UpdateContentItemRequest request,
        CancellationToken cancellationToken)
    {
        var item = await dbContext.ContentItems
            .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

        if (item is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "İçerik bulunamadı", $"'{id}' kimliğine sahip içerik bulunamadı.", "not-found");
        }

        if (request.RowVersion.HasValue && request.RowVersion.Value != item.RowVersion)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması", "İçerik başka bir kullanıcı tarafından güncellenmiş. Lütfen yeniden yükleyin.", "concurrency-conflict");
        }

        var validationError = ValidateContentFields(
            request.Title, request.Summary, request.Content, request.TagsJson, request.MetadataJson);
        if (validationError is not null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz içerik verisi", validationError, "validation-error");
        }

        var slug = SlugHelper.Normalize(string.IsNullOrWhiteSpace(request.Slug) ? request.Title : request.Slug);
        if (string.IsNullOrWhiteSpace(slug))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz slug", "Geçerli bir slug oluşturulamadı.", "validation-error");
        }

        if (await dbContext.ContentItems.AnyAsync(c => c.Slug == slug && c.Id != id, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Slug kullanımda", $"'{slug}' slug değeri başka bir içerikte kullanılıyor.", "business-rule-violation");
        }

        var (actorId, actorName, actorRole) = CmsControllerHelper.GetActor(User);
        var now = DateTimeOffset.UtcNow;
        var beforeSnapshot = JsonSerializer.Serialize(new
        {
            item.Title,
            item.Slug,
            Status = item.Status.ToString(),
            item.CurrentRevisionNumber
        });

        item.Title = request.Title.Trim();
        item.Slug = slug;
        item.Summary = request.Summary?.Trim() ?? string.Empty;
        item.Content = request.Content.Trim();
        item.CoverImageId = request.CoverImageId?.Trim();
        item.Category = request.Category?.Trim();
        item.TagsJson = string.IsNullOrWhiteSpace(request.TagsJson) ? "[]" : request.TagsJson.Trim();
        item.MetadataJson = string.IsNullOrWhiteSpace(request.MetadataJson) ? "{}" : request.MetadataJson.Trim();
        item.CurrentRevisionNumber += 1;
        item.UpdatedAtUtc = now;
        item.UpdatedBy = actorId;
        // Note: PublishedRevisionId is intentionally preserved so live published content
        // stays isolated from unapproved draft/revision edits until re-published.

        var revision = new ContentRevision
        {
            Id = Guid.NewGuid(),
            ContentItemId = item.Id,
            RevisionNumber = item.CurrentRevisionNumber,
            Title = item.Title,
            Summary = item.Summary,
            Content = item.Content,
            CoverImageId = item.CoverImageId,
            MetadataJson = item.MetadataJson,
            StatusAtRevision = item.Status,
            ChangeNote = string.IsNullOrWhiteSpace(request.ChangeNote) ? $"Revizyon #{item.CurrentRevisionNumber} kaydedildi." : request.ChangeNote.Trim(),
            CreatedAtUtc = now,
            CreatedBy = actorId,
            CreatedByName = actorName
        };

        dbContext.ContentRevisions.Add(revision);

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Edit, AdminModuleIds.Icerik,
                "ContentItem", item.Id.ToString(),
                $"CMS içeriği güncellendi (Rev #{item.CurrentRevisionNumber})",
                beforeSnapshot,
                JsonSerializer.Serialize(new { item.Title, item.Slug, Status = item.Status.ToString(), item.CurrentRevisionNumber }),
                correlationId, AuditResult.Success, AuditSeverity.Info),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(CmsControllerHelper.ToDetailDto(item));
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

        var item = await dbContext.ContentItems
            .Include(c => c.Revisions)
            .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

        if (item is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "İçerik bulunamadı", $"'{id}' kimliğine sahip içerik bulunamadı.", "not-found");
        }

        if (!CmsContentTransitions.CanTransition(item.Status, request.NextStatus))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz durum geçişi", $"'{item.Status}' durumundan '{request.NextStatus}' durumuna geçilemez.", "business-rule-violation");
        }

        var now = DateTimeOffset.UtcNow;
        if (request.NextStatus == CmsContentStatus.Scheduled)
        {
            if (!request.ScheduledAtUtc.HasValue || request.ScheduledAtUtc.Value <= now)
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 400, ApiErrorCodes.ValidationError,
                    "Geçersiz zamanlama tarihi", "Zamanlanmış yayınlama için gelecekte bir UTC tarih verilmelidir.", "validation-error");
            }
        }

        var prevStatus = item.Status;
        item.Status = request.NextStatus;
        item.UpdatedAtUtc = now;
        item.UpdatedBy = actorId;

        var latestRevision = item.Revisions
            .OrderByDescending(r => r.RevisionNumber)
            .FirstOrDefault();

        if (request.NextStatus == CmsContentStatus.Published)
        {
            item.PublishedAtUtc = now;
            item.ScheduledAtUtc = null;
            if (latestRevision is not null)
            {
                item.PublishedRevisionId = latestRevision.Id;
                dbContext.ContentPublications.Add(new ContentPublication
                {
                    Id = Guid.NewGuid(),
                    ContentItemId = item.Id,
                    RevisionId = latestRevision.Id,
                    Action = "Published",
                    PublishedAtUtc = now,
                    ActorUserId = actorId,
                    ActorName = actorName,
                    Note = request.Reason?.Trim() ?? "İçerik yayınlandı.",
                    CreatedAtUtc = now
                });
            }
        }
        else if (request.NextStatus == CmsContentStatus.Scheduled)
        {
            item.ScheduledAtUtc = request.ScheduledAtUtc;
            if (latestRevision is not null)
            {
                dbContext.ContentPublications.Add(new ContentPublication
                {
                    Id = Guid.NewGuid(),
                    ContentItemId = item.Id,
                    RevisionId = latestRevision.Id,
                    Action = "Scheduled",
                    ScheduledAtUtc = request.ScheduledAtUtc,
                    ActorUserId = actorId,
                    ActorName = actorName,
                    Note = request.Reason?.Trim() ?? "İçerik yayınlanmak üzere zamanlandı.",
                    CreatedAtUtc = now
                });
            }
        }
        else if (request.NextStatus == CmsContentStatus.Archived)
        {
            item.PublishedRevisionId = null;
            if (latestRevision is not null)
            {
                dbContext.ContentPublications.Add(new ContentPublication
                {
                    Id = Guid.NewGuid(),
                    ContentItemId = item.Id,
                    RevisionId = latestRevision.Id,
                    Action = "Archived",
                    ActorUserId = actorId,
                    ActorName = actorName,
                    Note = request.Reason?.Trim() ?? "İçerik arşivlendi.",
                    CreatedAtUtc = now
                });
            }
        }

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        var severity = request.NextStatus is CmsContentStatus.Published or CmsContentStatus.Archived
            ? AuditSeverity.Warning
            : AuditSeverity.Info;

        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                requiredAction, AdminModuleIds.Icerik,
                "ContentItem", item.Id.ToString(),
                $"CMS durum geçişi: {prevStatus} -> {request.NextStatus}",
                JsonSerializer.Serialize(new { status = prevStatus.ToString() }),
                JsonSerializer.Serialize(new { status = request.NextStatus.ToString(), reason = request.Reason }),
                correlationId, AuditResult.Success, severity),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(CmsControllerHelper.ToDetailDto(item));
    }

    [HttpPost("{id:guid}/rollback")]
    [Authorize(Policy = "Arasta.Permission.icerik.edit")]
    public async Task<IActionResult> Rollback(
        Guid id,
        [FromBody] RollbackContentRevisionRequest request,
        CancellationToken cancellationToken)
    {
        var item = await dbContext.ContentItems
            .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

        if (item is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "İçerik bulunamadı", $"'{id}' kimliğine sahip içerik bulunamadı.", "not-found");
        }

        var targetRevision = await dbContext.ContentRevisions
            .FirstOrDefaultAsync(r => r.Id == request.RevisionId && r.ContentItemId == id, cancellationToken);

        if (targetRevision is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Revizyon bulunamadı", $"'{request.RevisionId}' kimliğine sahip revizyon bu içeriğe ait değil.", "not-found");
        }

        var (actorId, actorName, actorRole) = CmsControllerHelper.GetActor(User);
        var now = DateTimeOffset.UtcNow;

        item.Title = targetRevision.Title;
        item.Summary = targetRevision.Summary;
        item.Content = targetRevision.Content;
        item.CoverImageId = targetRevision.CoverImageId;
        item.MetadataJson = targetRevision.MetadataJson;
        item.Status = CmsContentStatus.Draft;
        item.CurrentRevisionNumber += 1;
        item.UpdatedAtUtc = now;
        item.UpdatedBy = actorId;

        var newRevision = new ContentRevision
        {
            Id = Guid.NewGuid(),
            ContentItemId = item.Id,
            RevisionNumber = item.CurrentRevisionNumber,
            Title = item.Title,
            Summary = item.Summary,
            Content = item.Content,
            CoverImageId = item.CoverImageId,
            MetadataJson = item.MetadataJson,
            StatusAtRevision = item.Status,
            ChangeNote = string.IsNullOrWhiteSpace(request.Reason)
                ? $"Revizyon #{targetRevision.RevisionNumber} sürümüne geri dönüldü."
                : request.Reason.Trim(),
            CreatedAtUtc = now,
            CreatedBy = actorId,
            CreatedByName = actorName
        };

        dbContext.ContentRevisions.Add(newRevision);

        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole,
                AdminPermissionActions.Edit, AdminModuleIds.Icerik,
                "ContentItem", item.Id.ToString(),
                $"Revizyon #{targetRevision.RevisionNumber} geri yüklendi (Yeni Rev #{item.CurrentRevisionNumber})",
                null,
                JsonSerializer.Serialize(new { restoredFromRevisionId = targetRevision.Id, restoredRevisionNumber = targetRevision.RevisionNumber, newRevisionNumber = item.CurrentRevisionNumber }),
                correlationId, AuditResult.Success, AuditSeverity.Warning),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(CmsControllerHelper.ToDetailDto(item));
    }

    [HttpGet("{id:guid}/revisions")]
    [Authorize(Policy = "Arasta.Permission.icerik.view")]
    public async Task<IActionResult> GetRevisions(Guid id, CancellationToken cancellationToken)
    {
        var exists = await dbContext.ContentItems.AnyAsync(c => c.Id == id, cancellationToken);
        if (!exists)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "İçerik bulunamadı", $"'{id}' kimliğine sahip içerik bulunamadı.", "not-found");
        }

        var revisions = await dbContext.ContentRevisions
            .AsNoTracking()
            .Where(r => r.ContentItemId == id)
            .OrderByDescending(r => r.RevisionNumber)
            .ToListAsync(cancellationToken);

        return Ok(revisions.Select(CmsControllerHelper.ToRevisionDto).ToList());
    }

    private static string? ValidateContentFields(
        string? title,
        string? summary,
        string? content,
        string? tagsJson,
        string? metadataJson)
    {
        if (string.IsNullOrWhiteSpace(title))
            return "Başlık boş olamaz.";
        if (string.IsNullOrWhiteSpace(content))
            return "İçerik gövdesi boş olamaz.";

        var titleCheck = CmsContentValidator.ValidateTextField(title, "Title");
        if (!titleCheck.IsValid) return titleCheck.ErrorMessage;

        var summaryCheck = CmsContentValidator.ValidateTextField(summary, "Summary");
        if (!summaryCheck.IsValid) return summaryCheck.ErrorMessage;

        var contentCheck = CmsContentValidator.ValidateTextField(content, "Content");
        if (!contentCheck.IsValid) return contentCheck.ErrorMessage;

        var tagsCheck = CmsContentValidator.ValidateJsonArray(tagsJson, "TagsJson");
        if (!tagsCheck.IsValid) return tagsCheck.ErrorMessage;

        if (!string.IsNullOrWhiteSpace(metadataJson))
        {
            var metaCheck = CmsContentValidator.ValidateJsonObject(metadataJson, "MetadataJson");
            if (!metaCheck.IsValid) return metaCheck.ErrorMessage;
        }

        return null;
    }
}

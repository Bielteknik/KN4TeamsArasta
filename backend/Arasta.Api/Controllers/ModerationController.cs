using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Catalog;
using Arasta.Domain.Account;
using Arasta.Domain.Audit;
using Arasta.Domain.Catalog;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/admin/moderation")]
[Authorize]
public sealed class ModerationController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet("products")]
    [Authorize(Policy = "Arasta.Permission.urunler.view")]
    public async Task<IActionResult> GetProductsQueue(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? status = null,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.Products.AsNoTracking()
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .Include(p => p.Category)
            .Include(p => p.Images)
            .Include(p => p.Variants)
            .Include(p => p.Stocks)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<ModerationStatus>(status, true, out var parsed))
        {
            query = query.Where(p => p.ModerationStatus == parsed);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);

        var items = await query
            .OrderByDescending(p => p.UpdatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<ProductDto>(
            items.Select(ProductsController.MapDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpPost("products/{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.urunler.edit")]
    public async Task<IActionResult> ModerateProduct(
        Guid id,
        [FromBody] ModerationActionRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetReviewer(out var reviewerId, out var reviewerName, out var roleId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Yönetici kimliği doğrulanamadı.", "unauthorized");
        }

        if (!TryResolveAction(request.Action, out var requiredPermission, out var nextStatus, out var publishFlag))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz moderasyon aksiyonu", "Aksiyon approve, reject, suspend veya archive olmalıdır.", "validation-error");
        }

        if (!RbacMatrix.HasPermission(roleId, AdminModuleIds.Urunler, requiredPermission))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Yetki yetersiz", $"Bu işlem için '{requiredPermission}' izni gereklidir.", "forbidden");
        }

        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < 8)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Gerekçe zorunlu", "Moderasyon kararı için en az 8 karakterlik gerekçe zorunludur.", "validation-error");
        }

        var product = await dbContext.Products
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (product is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Ürün bulunamadı", "Modere edilecek ürün bulunamadı.", "not-found");
        }

        if (product.Store.Vendor.UserId == reviewerId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Kendi ürününü onaylama yasağı", "Üretici kendi ürününü onaylayamaz veya reddedemez.", "forbidden");
        }

        if (!ModerationTransitions.CanTransition(product.ModerationStatus, nextStatus))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz durum geçişi",
                $"'{product.ModerationStatus}' durumundan '{nextStatus}' durumuna geçiş yapılamaz.",
                "business-rule-violation");
        }

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        var prevStatus = product.ModerationStatus;

        product.ModerationStatus = nextStatus;
        product.IsPublished = publishFlag;
        product.RejectionReason = nextStatus == ModerationStatus.Rejected ? request.Reason.Trim() : null;
        product.ReviewedByUserId = reviewerId;
        product.ReviewedAtUtc = DateTimeOffset.UtcNow;
        product.UpdatedAtUtc = DateTimeOffset.UtcNow;

        var record = new ProductModerationRecord
        {
            Id = Guid.NewGuid(),
            ProductId = product.Id,
            PreviousStatus = prevStatus,
            NewStatus = nextStatus,
            Reason = request.Reason.Trim(),
            ReviewerUserId = reviewerId,
            ReviewerName = reviewerName,
            CorrelationId = corrId,
            OccurredAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.ProductModerations.Add(record);
        dbContext.UserNotifications.Add(new UserNotification
        {
            Id = Guid.NewGuid(),
            UserId = product.Store.Vendor.UserId,
            Category = "sistem",
            CategoryLabel = "Ürün Moderasyonu",
            Title = $"Ürün moderasyon sonucu: {nextStatus}",
            Message = $"“{product.Title}” ürününüzün durumu {nextStatus} olarak güncellendi. Not: {request.Reason.Trim()}",
            TargetKind = "vendor",
            TargetValue = "products",
            EmailDispatchStatus = "in_app_only",
            CreatedAtUtc = DateTimeOffset.UtcNow
        });
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                reviewerId, reviewerName, roleId, requiredPermission, AdminModuleIds.Urunler,
                "Product", product.Id.ToString(), request.Reason.Trim(),
                $"{{\"status\":\"{prevStatus}\"}}",
                $"{{\"status\":\"{nextStatus}\",\"isPublished\":{publishFlag.ToString().ToLowerInvariant()}}}",
                corrId, AuditResult.Success,
                nextStatus == ModerationStatus.Rejected ? AuditSeverity.Warning : AuditSeverity.Info),
            cancellationToken);

        return Ok(new ModerationRecordDto(
            record.Id, record.ProductId, record.PreviousStatus.ToString(), record.NewStatus.ToString(),
            record.Reason, record.ReviewerUserId, record.ReviewerName, record.CorrelationId, record.OccurredAtUtc));
    }

    [HttpGet("stores")]
    [Authorize(Policy = "Arasta.Permission.ureticiler.view")]
    public async Task<IActionResult> GetStoresQueue(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? status = null,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.Stores.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<ModerationStatus>(status, true, out var parsed))
        {
            query = query.Where(s => s.ModerationStatus == parsed);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);

        var items = await query
            .OrderByDescending(s => s.UpdatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<StoreDto>(
            items.Select(StoresController.MapDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpPost("stores/{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.ureticiler.edit")]
    public async Task<IActionResult> ModerateStore(
        Guid id,
        [FromBody] ModerationActionRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetReviewer(out var reviewerId, out var reviewerName, out var roleId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Yetkisiz", "Yönetici kimliği doğrulanamadı.", "unauthorized");
        }

        if (!TryResolveAction(request.Action, out var requiredPermission, out var nextStatus, out var publishFlag))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz moderasyon aksiyonu", "Aksiyon approve, reject, suspend veya archive olmalıdır.", "validation-error");
        }

        if (!RbacMatrix.HasPermission(roleId, AdminModuleIds.Ureticiler, requiredPermission))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Yetki yetersiz", $"Bu işlem için '{requiredPermission}' izni gereklidir.", "forbidden");
        }

        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < 8)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Gerekçe zorunlu", "Moderasyon kararı için en az 8 karakterlik gerekçe zorunludur.", "validation-error");
        }

        var store = await dbContext.Stores
            .Include(s => s.Vendor)
            .FirstOrDefaultAsync(s => s.Id == id, cancellationToken);

        if (store is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mağaza bulunamadı", "Modere edilecek mağaza bulunamadı.", "not-found");
        }

        if (store.Vendor.UserId == reviewerId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Kendi mağazasını onaylama yasağı", "Üretici kendi mağazasını onaylayamaz.", "forbidden");
        }

        if (!ModerationTransitions.CanTransition(store.ModerationStatus, nextStatus))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz durum geçişi",
                $"'{store.ModerationStatus}' durumundan '{nextStatus}' durumuna geçiş yapılamaz.",
                "business-rule-violation");
        }

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        var prevStatus = store.ModerationStatus;

        store.ModerationStatus = nextStatus;
        store.IsPublished = publishFlag;
        store.RejectionReason = nextStatus == ModerationStatus.Rejected ? request.Reason.Trim() : null;
        store.ReviewedByUserId = reviewerId;
        store.ReviewedAtUtc = DateTimeOffset.UtcNow;
        store.UpdatedAtUtc = DateTimeOffset.UtcNow;

        if (nextStatus == ModerationStatus.Suspended)
        {
            store.Vendor.IsSuspended = true;
            store.Vendor.SuspensionReason = request.Reason.Trim();
        }
        else if (nextStatus is ModerationStatus.Approved or ModerationStatus.Published)
        {
            store.Vendor.IsVerified = true;
            store.Vendor.IsSuspended = false;
            store.Vendor.SuspensionReason = null;
        }

        var record = new StoreModerationRecord
        {
            Id = Guid.NewGuid(),
            StoreId = store.Id,
            PreviousStatus = prevStatus,
            NewStatus = nextStatus,
            Reason = request.Reason.Trim(),
            ReviewerUserId = reviewerId,
            ReviewerName = reviewerName,
            CorrelationId = corrId,
            OccurredAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.StoreModerations.Add(record);
        dbContext.UserNotifications.Add(new UserNotification
        {
            Id = Guid.NewGuid(),
            UserId = store.Vendor.UserId,
            Category = "sistem",
            CategoryLabel = "Mağaza Moderasyonu",
            Title = $"Mağaza moderasyon sonucu: {nextStatus}",
            Message = $"“{store.StoreName}” mağazanızın durumu {nextStatus} olarak güncellendi. Not: {request.Reason.Trim()}",
            TargetKind = "vendor",
            TargetValue = "my-store",
            EmailDispatchStatus = "in_app_only",
            CreatedAtUtc = DateTimeOffset.UtcNow
        });
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                reviewerId, reviewerName, roleId, requiredPermission, AdminModuleIds.Ureticiler,
                "Store", store.Id.ToString(), request.Reason.Trim(),
                $"{{\"status\":\"{prevStatus}\"}}",
                $"{{\"status\":\"{nextStatus}\",\"isPublished\":{publishFlag.ToString().ToLowerInvariant()}}}",
                corrId, AuditResult.Success,
                nextStatus is ModerationStatus.Rejected or ModerationStatus.Suspended ? AuditSeverity.Warning : AuditSeverity.Info),
            cancellationToken);

        return Ok(new ModerationRecordDto(
            record.Id, record.StoreId, record.PreviousStatus.ToString(), record.NewStatus.ToString(),
            record.Reason, record.ReviewerUserId, record.ReviewerName, record.CorrelationId, record.OccurredAtUtc));
    }

    private bool TryGetReviewer(out Guid reviewerId, out string reviewerName, out string? roleId)
    {
        reviewerName = User.FindFirstValue("full_name") ?? "admin";
        roleId = User.FindFirstValue("admin_role") ?? User.FindFirstValue(ClaimTypes.Role);
        return Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out reviewerId);
    }

    private static bool TryResolveAction(
        string action,
        out string requiredPermission,
        out ModerationStatus nextStatus,
        out bool publishFlag)
    {
        switch (action.Trim().ToLowerInvariant())
        {
            case "approve":
                requiredPermission = AdminPermissionActions.Approve;
                nextStatus = ModerationStatus.Published;
                publishFlag = true;
                return true;
            case "reject":
                requiredPermission = AdminPermissionActions.Reject;
                nextStatus = ModerationStatus.Rejected;
                publishFlag = false;
                return true;
            case "suspend":
                requiredPermission = AdminPermissionActions.Edit;
                nextStatus = ModerationStatus.Suspended;
                publishFlag = false;
                return true;
            case "archive":
                requiredPermission = AdminPermissionActions.Edit;
                nextStatus = ModerationStatus.Archived;
                publishFlag = false;
                return true;
            default:
                requiredPermission = string.Empty;
                nextStatus = ModerationStatus.Draft;
                publishFlag = false;
                return false;
        }
    }
}

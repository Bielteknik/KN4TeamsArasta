using System.Security.Claims;
using System.Text.Json;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Domain.Admin;
using Arasta.Domain.Audit;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

public sealed record SaveCampaignCouponRequest(
    string Code,
    string Title,
    string? Description,
    string DiscountType,
    long DiscountValue,
    long MinCartKurus,
    long? MaxDiscountKurus,
    int? UsageLimit,
    string ScopeType,
    Guid? ScopeTargetId,
    DateTimeOffset StartsAtUtc,
    DateTimeOffset? EndsAtUtc,
    bool IsActive);

public sealed record CampaignCouponDto(
    Guid Id,
    string Code,
    string Title,
    string Description,
    string DiscountType,
    long DiscountValue,
    long MinCartKurus,
    long? MaxDiscountKurus,
    int? UsageLimit,
    int UsedCount,
    string ScopeType,
    Guid? ScopeTargetId,
    DateTimeOffset StartsAtUtc,
    DateTimeOffset? EndsAtUtc,
    bool IsActive,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

[ApiController]
[Route("api/v1/admin/campaigns")]
[Authorize]
public sealed class AdminCampaignsController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = "Arasta.Permission.kampanyalar.view")]
    public async Task<IActionResult> List(
        [FromQuery] bool? isActive = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize, search);
        var query = dbContext.CampaignCoupons.AsNoTracking().AsQueryable();

        if (isActive.HasValue)
        {
            query = query.Where(c => c.IsActive == isActive.Value);
        }

        if (!string.IsNullOrWhiteSpace(paged.Search))
        {
            var term = paged.Search.Trim().ToLowerInvariant();
            query = query.Where(c =>
                c.Code.ToLower().Contains(term) ||
                c.Title.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        var items = await query
            .OrderByDescending(c => c.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<CampaignCouponDto>(
            items.Select(MapDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpPost]
    [Authorize(Policy = "Arasta.Permission.kampanyalar.create")]
    public async Task<IActionResult> Create(
        [FromBody] SaveCampaignCouponRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Code) || string.IsNullOrWhiteSpace(request.Title))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Eksik kampanya bilgisi", "Kupon kodu ve kampanya başlığı zorunludur.", "validation-error");
        }

        if (!Enum.TryParse<CampaignDiscountType>(request.DiscountType, true, out var discountType) ||
            !Enum.TryParse<CampaignScopeType>(request.ScopeType, true, out var scopeType))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz indirim veya kapsam türü", "DiscountType ve ScopeType geçerli olmalıdır.", "validation-error");
        }

        if (request.DiscountValue <= 0 ||
            (discountType == CampaignDiscountType.Percentage && request.DiscountValue > 90) ||
            request.MinCartKurus < 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz indirim değeri", "İndirim tutarı pozitif olmalı; yüzde indirim %90'ı aşamaz.", "validation-error");
        }

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        if (await dbContext.CampaignCoupons.AnyAsync(c => c.Code == normalizedCode, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Kupon kodu kullanımda", $"'{normalizedCode}' kodlu bir kampanya zaten mevcut.", "business-rule-violation");
        }

        var (actorId, actorName, roleId) = GetActor();
        var now = DateTimeOffset.UtcNow;
        var coupon = new CampaignCoupon
        {
            Id = Guid.NewGuid(),
            Code = normalizedCode,
            Title = request.Title.Trim(),
            Description = request.Description?.Trim() ?? string.Empty,
            DiscountType = discountType,
            DiscountValue = request.DiscountValue,
            MinCartKurus = request.MinCartKurus,
            MaxDiscountKurus = request.MaxDiscountKurus,
            UsageLimit = request.UsageLimit,
            ScopeType = scopeType,
            ScopeTargetId = request.ScopeTargetId,
            StartsAtUtc = request.StartsAtUtc,
            EndsAtUtc = request.EndsAtUtc,
            IsActive = request.IsActive,
            CreatedBy = actorId,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        dbContext.CampaignCoupons.Add(coupon);
        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, roleId, AdminPermissionActions.Create, AdminModuleIds.Kampanyalar,
                "CampaignCoupon", coupon.Id.ToString(), "Kampanya kuponu oluşturuldu",
                null, JsonSerializer.Serialize(new { coupon.Code, coupon.DiscountType, coupon.DiscountValue }),
                corrId, AuditResult.Success),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(List), new { id = coupon.Id }, MapDto(coupon));
    }

    [HttpPut("{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.kampanyalar.edit")]
    public async Task<IActionResult> Update(
        Guid id,
        [FromBody] SaveCampaignCouponRequest request,
        CancellationToken cancellationToken)
    {
        var coupon = await dbContext.CampaignCoupons.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (coupon is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kampanya bulunamadı", "Güncellenecek kampanya bulunamadı.", "not-found");
        }

        if (!Enum.TryParse<CampaignDiscountType>(request.DiscountType, true, out var discountType) ||
            !Enum.TryParse<CampaignScopeType>(request.ScopeType, true, out var scopeType))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz indirim veya kapsam türü", "DiscountType ve ScopeType geçerli olmalıdır.", "validation-error");
        }

        coupon.Title = request.Title.Trim();
        coupon.Description = request.Description?.Trim() ?? string.Empty;
        coupon.DiscountType = discountType;
        coupon.DiscountValue = request.DiscountValue;
        coupon.MinCartKurus = Math.Max(0, request.MinCartKurus);
        coupon.MaxDiscountKurus = request.MaxDiscountKurus;
        coupon.UsageLimit = request.UsageLimit;
        coupon.ScopeType = scopeType;
        coupon.ScopeTargetId = request.ScopeTargetId;
        coupon.StartsAtUtc = request.StartsAtUtc;
        coupon.EndsAtUtc = request.EndsAtUtc;
        coupon.IsActive = request.IsActive;
        coupon.UpdatedAtUtc = DateTimeOffset.UtcNow;

        var (actorId, actorName, roleId) = GetActor();
        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, roleId, AdminPermissionActions.Edit, AdminModuleIds.Kampanyalar,
                "CampaignCoupon", coupon.Id.ToString(), "Kampanya kuponu güncellendi",
                null, JsonSerializer.Serialize(new { coupon.Code, coupon.IsActive }),
                corrId, AuditResult.Success),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(coupon));
    }

    [HttpPost("{id:guid}/toggle")]
    [Authorize(Policy = "Arasta.Permission.kampanyalar.edit")]
    public async Task<IActionResult> Toggle(Guid id, CancellationToken cancellationToken)
    {
        var coupon = await dbContext.CampaignCoupons.FirstOrDefaultAsync(c => c.Id == id, cancellationToken);
        if (coupon is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kampanya bulunamadı", "Kampanya bulunamadı.", "not-found");
        }

        coupon.IsActive = !coupon.IsActive;
        coupon.UpdatedAtUtc = DateTimeOffset.UtcNow;

        var (actorId, actorName, roleId) = GetActor();
        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, roleId, AdminPermissionActions.Edit, AdminModuleIds.Kampanyalar,
                "CampaignCoupon", coupon.Id.ToString(), "Kampanya durumu değiştirildi",
                null, JsonSerializer.Serialize(new { coupon.IsActive }),
                corrId, AuditResult.Success),
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(coupon));
    }

    private (Guid UserId, string UserName, string RoleId) GetActor()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        _ = Guid.TryParse(raw, out var uid);
        var name = User.FindFirstValue("full_name") ?? User.FindFirstValue(ClaimTypes.Email) ?? "admin";
        var role = User.FindFirstValue("admin_role") ?? string.Empty;
        return (uid, name, role);
    }

    private static CampaignCouponDto MapDto(CampaignCoupon c) => new(
        c.Id, c.Code, c.Title, c.Description, c.DiscountType.ToString(),
        c.DiscountValue, c.MinCartKurus, c.MaxDiscountKurus, c.UsageLimit, c.UsedCount,
        c.ScopeType.ToString(), c.ScopeTargetId, c.StartsAtUtc, c.EndsAtUtc, c.IsActive,
        c.CreatedAtUtc, c.UpdatedAtUtc);
}

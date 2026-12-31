using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Commerce;
using Arasta.Application.Payments;
using Arasta.Domain.Account;
using Arasta.Domain.Audit;
using Arasta.Domain.Commerce;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Finance;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Authorize]
public sealed class AfterSalesController(
    ArastaDbContext dbContext,
    IEnumerable<IPaymentProviderAdapter> paymentAdapters,
    FinanceLedgerService financeLedgerService,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpPost("api/v1/orders/{orderId:guid}/after-sales")]
    public async Task<IActionResult> CreateRequest(
        Guid orderId,
        [FromBody] CreateAfterSalesRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        if (!Enum.TryParse<AfterSalesType>(request.Type, true, out var reqType))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz talep tipi", "Talep tipi Cancel veya Return olmalıdır.", "validation-error");
        }

        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < 5)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Gerekçe zorunlu", "İptal veya iade gerekçesi en az 5 karakter olmalıdır.", "validation-error");
        }

        if (request.RequestedQuantity <= 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz miktar", "Talep edilen miktar 1 veya daha büyük olmalıdır.", "validation-error");
        }

        var order = await dbContext.MasterOrders
            .Include(o => o.SubOrders).ThenInclude(s => s.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken);

        if (order is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sipariş bulunamadı", "Sipariş bulunamadı.", "not-found");
        }

        if (order.CustomerUserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Yalnızca kendi siparişiniz için iptal/iade talebi oluşturabilirsiniz.", "forbidden");
        }

        var subOrder = order.SubOrders.FirstOrDefault(s => s.Id == request.SubOrderId);
        if (subOrder is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Alt sipariş bulunamadı", "Belirtilen alt sipariş bu siparişe ait değil.", "not-found");
        }

        long requestedRefundKurus;
        if (request.OrderItemId is { } itemId)
        {
            var item = subOrder.Items.FirstOrDefault(i => i.Id == itemId);
            if (item is null)
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 404, ApiErrorCodes.NotFound,
                    "Sipariş kalemi bulunamadı", "Belirtilen ürün satırı bulunamadı.", "not-found");
            }

            var remainingQty = item.Quantity - item.RefundedQuantity;
            if (request.RequestedQuantity > remainingQty)
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                    "Miktar sınırı aşıldı", $"İade/iptal edilebilecek kalan miktar: {remainingQty}.", "business-rule-violation");
            }

            var netItemPaid = Math.Max(0L, item.LineTotalKurus - item.DiscountShareKurus);
            var perUnitAllocated = CartPricingCalculator.AllocateProportionalKurus(
                netItemPaid,
                Enumerable.Repeat(1L, item.Quantity).ToList());
            requestedRefundKurus = perUnitAllocated.Take(request.RequestedQuantity).Sum();
        }
        else
        {
            requestedRefundKurus = subOrder.RemainingRefundableKurus;
        }

        requestedRefundKurus = Math.Min(requestedRefundKurus, subOrder.RemainingRefundableKurus);

        var targetSubStatus = reqType == AfterSalesType.Cancel
            ? SubOrderStatus.Cancelled
            : SubOrderStatus.ReturnRequested;

        if (!SubOrderTransitions.CanTransition(subOrder.Status, targetSubStatus, OrderActorType.Customer))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz durum",
                $"'{subOrder.Status}' durumundaki alt sipariş için '{reqType}' talebi açılamaz.",
                "business-rule-violation");
        }

        var entity = new AfterSalesRequest
        {
            Id = Guid.NewGuid(),
            MasterOrderId = order.Id,
            SubOrderId = subOrder.Id,
            OrderItemId = request.OrderItemId,
            CustomerUserId = userId,
            Type = reqType,
            Status = AfterSalesStatus.Requested,
            Reason = request.Reason.Trim(),
            RequestedQuantity = request.RequestedQuantity,
            RequestedRefundKurus = requestedRefundKurus,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        if (reqType == AfterSalesType.Return)
        {
            subOrder.Status = SubOrderStatus.ReturnRequested;
            subOrder.UpdatedAtUtc = DateTimeOffset.UtcNow;
        }
        else if (reqType == AfterSalesType.Cancel)
        {
            subOrder.Status = SubOrderStatus.Cancelled;
            subOrder.UpdatedAtUtc = DateTimeOffset.UtcNow;
        }

        dbContext.AfterSalesRequests.Add(entity);
        dbContext.UserNotifications.Add(new UserNotification
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Category = "iptal_iade",
            CategoryLabel = "İptal ve İade",
            Title = reqType == AfterSalesType.Cancel
                ? $"{order.OrderNumber} iptal talebiniz alındı"
                : $"{order.OrderNumber} iade talebiniz alındı",
            Message = $"{subOrder.SubOrderNumber} alt siparişi için talebiniz kaydedildi.",
            TargetKind = "order",
            TargetValue = order.OrderNumber,
            Priority = "normal",
            EmailDispatchStatus = "in_app_only",
            CreatedAtUtc = entity.CreatedAtUtc
        });
        await dbContext.SaveChangesAsync(cancellationToken);

        return Created($"/api/v1/orders/{order.Id}/after-sales", MapDto(entity));
    }

    [HttpGet("api/v1/orders/{orderId:guid}/after-sales")]
    public async Task<IActionResult> GetOrderAfterSales(Guid orderId, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var order = await dbContext.MasterOrders.AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken);

        if (order is null)
            return NotFound();

        var isAdmin = string.Equals(User.FindFirstValue("user_type"), "Admin", StringComparison.OrdinalIgnoreCase);
        if (!isAdmin && order.CustomerUserId != userId)
            return Forbid();

        var list = await dbContext.AfterSalesRequests.AsNoTracking()
            .Where(r => r.MasterOrderId == orderId)
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return Ok(list.Select(MapDto).ToList());
    }

    [HttpGet("api/v1/vendor/after-sales")]
    public async Task<IActionResult> GetVendorAfterSales(CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var storeIds = await dbContext.Stores.AsNoTracking()
            .Where(s => s.Vendor.UserId == userId)
            .Select(s => s.Id)
            .ToListAsync(cancellationToken);

        var list = await dbContext.AfterSalesRequests.AsNoTracking()
            .Where(r => storeIds.Contains(r.SubOrder.StoreId))
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return Ok(list.Select(MapDto).ToList());
    }

    [HttpPost("api/v1/vendor/after-sales/{requestId:guid}/review")]
    public async Task<IActionResult> VendorReview(
        Guid requestId,
        [FromBody] ReviewAfterSalesRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var entity = await dbContext.AfterSalesRequests
            .Include(r => r.SubOrder).ThenInclude(s => s.MasterOrder)
            .FirstOrDefaultAsync(r => r.Id == requestId, cancellationToken);

        if (entity is null)
            return NotFound();

        var ownsStore = await dbContext.Stores.AsNoTracking()
            .AnyAsync(s => s.Id == entity.SubOrder.StoreId && s.Vendor.UserId == userId, cancellationToken);

        if (!ownsStore)
            return Forbid();

        var action = request.Action.Trim().ToLowerInvariant();
        if (action is not ("approve" or "reject"))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz aksiyon", "Üretici incelemesi approve veya reject olmalıdır.", "validation-error");
        }

        entity.Status = action == "approve" ? AfterSalesStatus.Approved : AfterSalesStatus.Rejected;
        entity.ResolutionNote = request.ResolutionNote?.Trim();
        entity.ReviewedByUserId = userId;
        entity.ReviewedAtUtc = DateTimeOffset.UtcNow;
        entity.UpdatedAtUtc = DateTimeOffset.UtcNow;

        if (action == "approve" && entity.Type == AfterSalesType.Return &&
            SubOrderTransitions.CanTransition(entity.SubOrder.Status, SubOrderStatus.Returned, OrderActorType.Vendor))
        {
            entity.SubOrder.Status = SubOrderStatus.Returned;
            entity.SubOrder.UpdatedAtUtc = DateTimeOffset.UtcNow;
        }
        else if (action == "reject" && entity.Type == AfterSalesType.Return &&
            SubOrderTransitions.CanTransition(entity.SubOrder.Status, SubOrderStatus.Delivered, OrderActorType.Vendor))
        {
            entity.SubOrder.Status = SubOrderStatus.Delivered;
            entity.SubOrder.UpdatedAtUtc = DateTimeOffset.UtcNow;
        }

        dbContext.UserNotifications.Add(new UserNotification
        {
            Id = Guid.NewGuid(),
            UserId = entity.CustomerUserId,
            Category = "iptal_iade",
            CategoryLabel = "İptal ve İade",
            Title = action == "approve"
                ? $"{entity.SubOrder.MasterOrder.OrderNumber} talebiniz üretici tarafından onaylandı"
                : $"{entity.SubOrder.MasterOrder.OrderNumber} talebiniz üretici tarafından reddedildi",
            Message = string.IsNullOrWhiteSpace(entity.ResolutionNote)
                ? $"{entity.SubOrder.SubOrderNumber} alt siparişi güncellendi."
                : entity.ResolutionNote,
            TargetKind = "order",
            TargetValue = entity.SubOrder.MasterOrder.OrderNumber,
            Priority = "high",
            EmailDispatchStatus = "in_app_only",
            CreatedAtUtc = DateTimeOffset.UtcNow
        });

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(entity));
    }

    [HttpGet("api/v1/admin/after-sales")]
    [Authorize(Policy = "Arasta.Permission.siparisler.view")]
    public async Task<IActionResult> GetAdminAfterSales(CancellationToken cancellationToken)
    {
        var list = await dbContext.AfterSalesRequests.AsNoTracking()
            .OrderByDescending(r => r.CreatedAtUtc)
            .Take(100)
            .ToListAsync(cancellationToken);

        return Ok(list.Select(MapDto).ToList());
    }

    [HttpPost("api/v1/admin/after-sales/{requestId:guid}/review")]
    [Authorize(Policy = "Arasta.Permission.finans.financial_action")]
    public async Task<IActionResult> AdminReviewAndRefund(
        Guid requestId,
        [FromBody] ReviewAfterSalesRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var entity = await dbContext.AfterSalesRequests
            .Include(r => r.SubOrder).ThenInclude(s => s.Items)
            .Include(r => r.SubOrder).ThenInclude(s => s.MasterOrder).ThenInclude(m => m.PaymentTransactions)
            .FirstOrDefaultAsync(r => r.Id == requestId, cancellationToken);

        if (entity is null)
            return NotFound();

        var action = request.Action.Trim().ToLowerInvariant();
        if (action == "reject")
        {
            entity.Status = AfterSalesStatus.Rejected;
            entity.ResolutionNote = request.ResolutionNote?.Trim();
            entity.ReviewedByUserId = userId;
            entity.ReviewedAtUtc = DateTimeOffset.UtcNow;
            entity.UpdatedAtUtc = DateTimeOffset.UtcNow;
            await dbContext.SaveChangesAsync(cancellationToken);
            return Ok(MapDto(entity));
        }

        if (action != "refund")
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz aksiyon", "Yönetici işlemi reject veya refund olmalıdır.", "validation-error");
        }

        if (entity.Status == AfterSalesStatus.Refunded)
        {
            return Ok(MapDto(entity));
        }

        var subOrder = entity.SubOrder;
        var masterOrder = subOrder.MasterOrder;
        var refundAmount = request.OverrideRefundKurus ?? entity.RequestedRefundKurus;

        if (refundAmount <= 0 || refundAmount > subOrder.RemainingRefundableKurus)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "İade tutarı geçersiz",
                $"İade tutarı 0'dan büyük ve kalan iade edilebilir tutar ({subOrder.RemainingRefundableKurus} kuruş) sınırında olmalıdır.",
                "business-rule-violation");
        }

        var adapter = paymentAdapters.FirstOrDefault(a =>
            string.Equals(a.ProviderName, masterOrder.PaymentProvider, StringComparison.OrdinalIgnoreCase));
        var paymentTx = masterOrder.PaymentTransactions
            .OrderByDescending(t => t.CreatedAtUtc)
            .FirstOrDefault(t => t.Status == "Succeeded");

        if (adapter is null || paymentTx is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Ödeme kaydı bulunamadı", "İade yapılacak onaylanmış ödeme işlemi bulunamadı.", "business-rule-violation");
        }

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        var refundResult = await adapter.RefundAsync(new PaymentRefundRequest(
            masterOrder.Id,
            paymentTx.ProviderPaymentId,
            refundAmount,
            masterOrder.Currency,
            entity.Reason,
            corrId), cancellationToken);

        if (!refundResult.Succeeded)
        {
            entity.Status = AfterSalesStatus.RefundFailed;
            entity.ResolutionNote = refundResult.FailureReason ?? "Ödeme sağlayıcısı iade işlemini reddetti.";
            entity.ReviewedByUserId = userId;
            entity.ReviewedAtUtc = DateTimeOffset.UtcNow;
            entity.UpdatedAtUtc = DateTimeOffset.UtcNow;
            await dbContext.SaveChangesAsync(cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 502, ApiErrorCodes.InternalError,
                "İade sağlayıcı hatası", entity.ResolutionNote, "refund-provider-failed");
        }

        entity.ApprovedRefundKurus = refundAmount;
        entity.Status = AfterSalesStatus.Refunded;
        entity.ResolutionNote = request.ResolutionNote?.Trim() ?? "İade tamamlandı.";
        entity.ReviewedByUserId = userId;
        entity.ReviewedAtUtc = DateTimeOffset.UtcNow;
        entity.RefundedAtUtc = DateTimeOffset.UtcNow;
        entity.UpdatedAtUtc = DateTimeOffset.UtcNow;

        subOrder.RefundedKurus += refundAmount;
        if (entity.OrderItemId is { } oiId)
        {
            var oi = subOrder.Items.FirstOrDefault(i => i.Id == oiId);
            if (oi is not null)
                oi.RefundedQuantity += entity.RequestedQuantity;
        }

        if (subOrder.RemainingRefundableKurus == 0)
            subOrder.Status = SubOrderStatus.Refunded;
        subOrder.UpdatedAtUtc = DateTimeOffset.UtcNow;

        var totalOrderRefunded = masterOrder.SubOrders.Sum(s => s.RefundedKurus);
        masterOrder.PaymentStatus = totalOrderRefunded >= masterOrder.GrandTotalKurus
            ? MasterPaymentStatus.Refunded
            : MasterPaymentStatus.PartiallyRefunded;
        masterOrder.UpdatedAtUtc = DateTimeOffset.UtcNow;

        var commissionReversal = (refundAmount * subOrder.CommissionRateBps + 5_000L) / 10_000L;
        await financeLedgerService.RecordRefundAsync(
            masterOrder, subOrder, entity.Id, refundAmount, commissionReversal, corrId, cancellationToken);

        var isDemoProvider = string.Equals(masterOrder.PaymentProvider, "demo", StringComparison.OrdinalIgnoreCase);
        dbContext.UserNotifications.Add(new UserNotification
        {
            Id = Guid.NewGuid(),
            UserId = entity.CustomerUserId,
            Category = "iptal_iade",
            CategoryLabel = "İade Ödeme Durumu",
            Title = $"{masterOrder.OrderNumber} iade kaydı tamamlandı",
            Message = isDemoProvider
                ? $"{refundAmount / 100.0m:N2} TL tutarındaki iade demo ödeme sağlayıcısı üzerinden simüle edildi (gerçek banka transferi değildir)."
                : $"{refundAmount / 100.0m:N2} TL tutarındaki iade ödeme sağlayıcısına iletildi.",
            TargetKind = "order",
            TargetValue = masterOrder.OrderNumber,
            Priority = "high",
            EmailDispatchStatus = "in_app_only",
            CreatedAtUtc = DateTimeOffset.UtcNow
        });

        await dbContext.SaveChangesAsync(cancellationToken);

        var roleId = User.FindFirstValue("admin_role") ?? User.FindFirstValue(ClaimTypes.Role);
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                userId, User.FindFirstValue("full_name") ?? "admin", roleId,
                AdminPermissionActions.FinancialAction, AdminModuleIds.Finans,
                "AfterSalesRequest", entity.Id.ToString(), entity.Reason,
                null, $"{{\"approvedRefundKurus\":{refundAmount}}}",
                corrId, AuditResult.Success),
            cancellationToken);

        return Ok(MapDto(entity));
    }

    private bool TryGetUserId(out Guid userId)
        => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    private IActionResult UnauthorizedProblem()
        => ApiProblemDetailsHelper.Create(
            HttpContext, 401, ApiErrorCodes.Unauthorized,
            "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");

    private static AfterSalesRequestDto MapDto(AfterSalesRequest r) => new(
        r.Id, r.MasterOrderId, r.SubOrderId, r.OrderItemId, r.CustomerUserId,
        r.Type.ToString(), r.Status.ToString(), r.Reason, r.RequestedQuantity,
        r.RequestedRefundKurus, r.ApprovedRefundKurus, r.ResolutionNote,
        r.CreatedAtUtc, r.UpdatedAtUtc, r.RefundedAtUtc);
}

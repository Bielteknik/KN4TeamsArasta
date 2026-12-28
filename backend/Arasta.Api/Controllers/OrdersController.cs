using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Commerce;
using Arasta.Domain.Audit;
using Arasta.Domain.Commerce;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Authorize]
public sealed class OrdersController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet("api/v1/orders")]
    public async Task<IActionResult> GetMyOrders(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.MasterOrders.AsNoTracking()
            .Include(o => o.SubOrders).ThenInclude(s => s.Items)
            .Where(o => o.CustomerUserId == userId);

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);

        var items = await query
            .OrderByDescending(o => o.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<MasterOrderDto>(
            items.Select(MapMasterDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("api/v1/orders/{orderId:guid}")]
    public async Task<IActionResult> GetMyOrderById(Guid orderId, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var order = await dbContext.MasterOrders.AsNoTracking()
            .Include(o => o.SubOrders).ThenInclude(s => s.Items)
            .FirstOrDefaultAsync(o => o.Id == orderId, cancellationToken);

        if (order is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sipariş bulunamadı", "Belirtilen sipariş bulunamadı.", "not-found");
        }

        if (order.CustomerUserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Yalnızca kendi siparişlerinizi görüntüleyebilirsiniz.", "forbidden");
        }

        return Ok(MapMasterDto(order));
    }

    [HttpGet("api/v1/vendor/orders")]
    public async Task<IActionResult> GetVendorOrders(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? status = null,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var storeIds = await dbContext.Stores.AsNoTracking()
            .Where(s => s.Vendor.UserId == userId)
            .Select(s => s.Id)
            .ToListAsync(cancellationToken);

        if (storeIds.Count == 0)
        {
            return Ok(new PagedResponse<SubOrderDto>([], 1, 20, 0, 0));
        }

        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.SubOrders.AsNoTracking()
            .Include(s => s.Items)
            .Where(s => storeIds.Contains(s.StoreId));

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<SubOrderStatus>(status, true, out var parsed))
        {
            query = query.Where(s => s.Status == parsed);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);

        var items = await query
            .OrderByDescending(s => s.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<SubOrderDto>(
            items.Select(MapSubDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("api/v1/vendor/orders/{orderId:guid}")]
    public async Task<IActionResult> GetVendorOrderById(Guid orderId, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var subOrder = await dbContext.SubOrders.AsNoTracking()
            .Include(s => s.Items)
            .FirstOrDefaultAsync(s => s.Id == orderId, cancellationToken);

        if (subOrder is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Alt sipariş bulunamadı", "Belirtilen alt sipariş bulunamadı.", "not-found");
        }

        var ownsStore = await dbContext.Stores.AsNoTracking()
            .AnyAsync(s => s.Id == subOrder.StoreId && s.Vendor.UserId == userId, cancellationToken);

        if (!ownsStore)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Yalnızca kendi mağazanıza ait alt siparişleri görüntüleyebilirsiniz.", "forbidden");
        }

        return Ok(MapSubDto(subOrder));
    }

    [HttpPost("api/v1/vendor/orders/{orderId:guid}/transition")]
    public async Task<IActionResult> TransitionVendorOrder(
        Guid orderId,
        [FromBody] TransitionSubOrderRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var subOrder = await dbContext.SubOrders
            .Include(s => s.Items)
            .FirstOrDefaultAsync(s => s.Id == orderId, cancellationToken);

        if (subOrder is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Alt sipariş bulunamadı", "Alt sipariş bulunamadı.", "not-found");
        }

        var ownsStore = await dbContext.Stores.AsNoTracking()
            .AnyAsync(s => s.Id == subOrder.StoreId && s.Vendor.UserId == userId, cancellationToken);

        if (!ownsStore)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Yalnızca kendi mağazanızın alt siparişini güncelleyebilirsiniz.", "forbidden");
        }

        return await ExecuteTransitionAsync(subOrder, request, OrderActorType.Vendor, userId, null, cancellationToken);
    }

    [HttpGet("api/v1/admin/orders")]
    [Authorize(Policy = "Arasta.Permission.siparisler.view")]
    public async Task<IActionResult> GetAdminOrders(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? paymentStatus = null,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.MasterOrders.AsNoTracking()
            .Include(o => o.SubOrders).ThenInclude(s => s.Items)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(paymentStatus) &&
            Enum.TryParse<MasterPaymentStatus>(paymentStatus, true, out var parsed))
        {
            query = query.Where(o => o.PaymentStatus == parsed);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);

        var items = await query
            .OrderByDescending(o => o.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<MasterOrderDto>(
            items.Select(MapMasterDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpPost("api/v1/admin/orders/{subOrderId:guid}/transition")]
    [Authorize(Policy = "Arasta.Permission.siparisler.edit")]
    public async Task<IActionResult> TransitionAdminOrder(
        Guid subOrderId,
        [FromBody] TransitionSubOrderRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return UnauthorizedProblem();

        var subOrder = await dbContext.SubOrders
            .Include(s => s.Items)
            .FirstOrDefaultAsync(s => s.Id == subOrderId, cancellationToken);

        if (subOrder is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Alt sipariş bulunamadı", "Alt sipariş bulunamadı.", "not-found");
        }

        var roleId = User.FindFirstValue("admin_role") ?? User.FindFirstValue(ClaimTypes.Role);
        return await ExecuteTransitionAsync(subOrder, request, OrderActorType.Admin, userId, roleId, cancellationToken);
    }

    [HttpGet("api/v1/admin/finance/ledger")]
    [Authorize(Policy = "Arasta.Permission.finans.view")]
    public async Task<IActionResult> GetFinanceLedger(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        [FromQuery] Guid? masterOrderId = null,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.FinanceLedgerEntries.AsNoTracking().AsQueryable();

        if (masterOrderId is { } oid)
        {
            query = query.Where(l => l.MasterOrderId == oid);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);

        var items = await query
            .OrderByDescending(l => l.OccurredAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<object>(
            items.Select(l => (object)new
            {
                l.Id,
                l.MasterOrderId,
                l.SubOrderId,
                l.StoreId,
                transactionType = l.TransactionType.ToString(),
                direction = l.Direction.ToString(),
                l.AmountKurus,
                l.Currency,
                l.ReferenceKey,
                l.CorrelationId,
                l.Description,
                l.OccurredAtUtc
            }).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    private async Task<IActionResult> ExecuteTransitionAsync(
        SubOrder subOrder,
        TransitionSubOrderRequest request,
        OrderActorType actorType,
        Guid actorUserId,
        string? adminRoleId,
        CancellationToken cancellationToken)
    {
        if (!Enum.TryParse<SubOrderStatus>(request.TargetStatus, true, out var targetStatus))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz sipariş durumu", $"'{request.TargetStatus}' geçerli bir alt sipariş durumu değil.", "validation-error");
        }

        if (request.ExpectedRowVersion is { } expectedRv && subOrder.RowVersion != expectedRv)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması", "Alt sipariş başka bir işlem tarafından güncellenmiş.", "concurrency-conflict");
        }

        if (!SubOrderTransitions.CanTransition(subOrder.Status, targetStatus, actorType))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Geçersiz durum geçişi",
                $"'{actorType}' aktörü '{subOrder.Status}' durumundan '{targetStatus}' durumuna geçiş yapamaz.",
                "business-rule-violation");
        }

        if (targetStatus == SubOrderStatus.Shipped &&
            (string.IsNullOrWhiteSpace(request.TrackingCode) || string.IsNullOrWhiteSpace(request.CarrierName)))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Kargo takip bilgisi zorunlu", "Kargoya verilen sipariş için kargo firması ve takip kodu zorunludur.", "validation-error");
        }

        var prevStatus = subOrder.Status;
        subOrder.Status = targetStatus;
        subOrder.UpdatedAtUtc = DateTimeOffset.UtcNow;

        if (targetStatus == SubOrderStatus.Shipped)
        {
            subOrder.TrackingCode = request.TrackingCode?.Trim();
            subOrder.CarrierName = request.CarrierName?.Trim();
            subOrder.ShippedAtUtc = DateTimeOffset.UtcNow;
        }
        else if (targetStatus == SubOrderStatus.Delivered)
        {
            subOrder.DeliveredAtUtc = DateTimeOffset.UtcNow;
        }

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması", "Alt sipariş eşzamanlı olarak güncellendi.", "concurrency-conflict");
        }

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        var actorName = User.FindFirstValue("full_name") ?? actorType.ToString();
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorUserId, actorName, adminRoleId, "edit", AdminModuleIds.Siparisler,
                "SubOrder", subOrder.Id.ToString(), request.Reason,
                $"{{\"status\":\"{prevStatus}\"}}",
                $"{{\"status\":\"{targetStatus}\"}}",
                corrId, AuditResult.Success),
            cancellationToken);

        return Ok(MapSubDto(subOrder));
    }

    private bool TryGetUserId(out Guid userId)
        => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    private IActionResult UnauthorizedProblem()
        => ApiProblemDetailsHelper.Create(
            HttpContext, 401, ApiErrorCodes.Unauthorized,
            "Yetkisiz", "Kullanıcı kimliği doğrulanamadı.", "unauthorized");

    internal static MasterOrderDto MapMasterDto(MasterOrder o) => new(
        o.Id, o.OrderNumber, o.CustomerUserId, o.PaymentStatus.ToString(),
        o.PaymentProvider, o.DiscountCode, o.Currency, o.SubtotalKurus,
        o.ShippingTotalKurus, o.DiscountTotalKurus, o.GrandTotalKurus,
        o.ShippingAddressJson, o.CreatedAtUtc, o.PaidAtUtc,
        o.SubOrders.Select(MapSubDto).ToList());

    internal static SubOrderDto MapSubDto(SubOrder s) => new(
        s.Id, s.MasterOrderId, s.SubOrderNumber, s.StoreId, s.VendorId,
        s.Status.ToString(), s.SubtotalKurus, s.ShippingKurus, s.DiscountKurus,
        s.CommissionRateBps, s.CommissionKurus, s.VendorNetKurus, s.RefundedKurus,
        s.TrackingCode, s.CarrierName, s.CreatedAtUtc, s.UpdatedAtUtc,
        s.Items.Select(i => new OrderItemDto(
            i.Id, i.ProductId, i.VariantId, i.ProductTitle, i.VariantName,
            i.Sku, i.UnitPriceKurus, i.Quantity, i.LineTotalKurus,
            i.DiscountShareKurus, i.RefundedQuantity, i.CustomNote)).ToList());
}

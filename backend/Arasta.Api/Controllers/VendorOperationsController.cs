using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Application.Catalog;
using Arasta.Domain.Catalog;
using Arasta.Domain.Commerce;
using Arasta.Domain.Common;
using Arasta.Domain.Finance;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/vendor")]
[Authorize]
public sealed class VendorOperationsController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet("dashboard")]
    public async Task<IActionResult> GetDashboard(CancellationToken cancellationToken)
    {
        var (vendor, store) = await ResolveVendorAndStoreAsync(cancellationToken);
        if (vendor is null || store is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Üretici mağazası gerekli", "Bu panel yalnızca kayıtlı üretici mağazaları içindir.", "forbidden");
        }

        var now = DateTimeOffset.UtcNow;
        var dayStart = new DateTimeOffset(now.Year, now.Month, now.Day, 0, 0, 0, TimeSpan.Zero);
        var weekStart = dayStart.AddDays(-7);
        var monthStart = dayStart.AddDays(-30);

        var subOrders = await dbContext.SubOrders.AsNoTracking()
            .Include(so => so.MasterOrder)
            .Include(so => so.Items)
            .Where(so => so.StoreId == store.Id)
            .OrderByDescending(so => so.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var activeOrders = subOrders.Where(so => so.Status != SubOrderStatus.Cancelled).ToList();
        var dailySalesKurus = activeOrders.Where(so => so.CreatedAtUtc >= dayStart).Sum(so => so.SubtotalKurus);
        var weeklySalesKurus = activeOrders.Where(so => so.CreatedAtUtc >= weekStart).Sum(so => so.SubtotalKurus);
        var monthlySalesKurus = activeOrders.Where(so => so.CreatedAtUtc >= monthStart).Sum(so => so.SubtotalKurus);

        var payouts = await dbContext.VendorPayouts.AsNoTracking()
            .Where(p => p.VendorId == vendor.Id)
            .ToListAsync(cancellationToken);

        var products = await dbContext.Products.AsNoTracking()
            .Include(p => p.Stocks)
            .Where(p => p.StoreId == store.Id && p.DeletedAtUtc == null)
            .ToListAsync(cancellationToken);

        var lowStockAlerts = products
            .Where(p => p.StockPolicy == StockPolicy.TrackInventory)
            .Select(p => new
            {
                productId = p.Id,
                title = p.Title,
                availableStock = p.Stocks.Sum(s => s.QuantityOnHand - s.ReservedQuantity)
            })
            .Where(x => x.availableStock <= 5)
            .OrderBy(x => x.availableStock)
            .Take(10)
            .ToList();

        return Ok(new
        {
            vendorId = vendor.Id,
            storeId = store.Id,
            storeName = store.StoreName,
            currency = "TRY",
            generatedAtUtc = now,
            sales = new
            {
                dailySalesKurus,
                weeklySalesKurus,
                monthlySalesKurus,
                totalGrossSalesKurus = payouts.Sum(p => p.GrossSalesKurus),
                totalCommissionKurus = payouts.Sum(p => p.CommissionKurus),
                pendingNetPayableKurus = payouts
                    .Where(p => p.Status is VendorPayoutStatus.Calculated or VendorPayoutStatus.PendingApproval or VendorPayoutStatus.Approved or VendorPayoutStatus.Processing)
                    .Sum(p => p.NetPayableKurus),
                paidNetPayableKurus = payouts
                    .Where(p => p.Status == VendorPayoutStatus.Paid)
                    .Sum(p => p.NetPayableKurus)
            },
            orders = new
            {
                totalCount = subOrders.Count,
                pendingCount = subOrders.Count(so => so.Status is SubOrderStatus.PendingPayment or SubOrderStatus.Paid),
                inProductionCount = subOrders.Count(so => so.Status == SubOrderStatus.Preparing),
                readyToShipCount = subOrders.Count(so => so.Status == SubOrderStatus.ReadyToShip),
                shippedCount = subOrders.Count(so => so.Status == SubOrderStatus.Shipped)
            },
            products = new
            {
                totalCount = products.Count,
                publishedCount = products.Count(p => p.IsPublished && p.ModerationStatus == ModerationStatus.Published),
                pendingModerationCount = products.Count(p => p.ModerationStatus == ModerationStatus.PendingReview),
                rejectedCount = products.Count(p => p.ModerationStatus == ModerationStatus.Rejected),
                lowStockCount = lowStockAlerts.Count
            },
            lowStockAlerts,
            recentOrders = subOrders.Take(5).Select(so => new
            {
                subOrderId = so.Id,
                masterOrderId = so.MasterOrderId,
                orderNumber = so.MasterOrder.OrderNumber,
                status = so.Status.ToString(),
                subtotalKurus = so.SubtotalKurus,
                vendorNetPayoutKurus = so.VendorNetKurus,
                itemCount = so.Items.Count,
                createdAtUtc = so.CreatedAtUtc
            }),
            capabilities = new
            {
                bankTransferConfigured = false,
                emailDeliveryConfigured = false,
                smsEnabled = false
            }
        });
    }

    [HttpGet("products")]
    public async Task<IActionResult> ListMyProducts(
        [FromQuery] string? status = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 24,
        CancellationToken cancellationToken = default)
    {
        var (vendor, store) = await ResolveVendorAndStoreAsync(cancellationToken);
        if (vendor is null || store is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Üretici mağazası gerekli", "Bu işlem yalnızca kayıtlı üretici mağazaları içindir.", "forbidden");
        }

        var paged = new PagedQuery(page, pageSize, search);
        var query = dbContext.Products.AsNoTracking()
            .Include(p => p.Store)
            .Include(p => p.Category)
            .Include(p => p.Images)
            .Include(p => p.Variants)
            .Include(p => p.Stocks)
            .Where(p => p.StoreId == store.Id && p.DeletedAtUtc == null);

        if (!string.IsNullOrWhiteSpace(status) &&
            Enum.TryParse<ModerationStatus>(status.Trim(), true, out var modStatus))
        {
            query = query.Where(p => p.ModerationStatus == modStatus);
        }

        if (!string.IsNullOrWhiteSpace(paged.Search))
        {
            var term = paged.Search.Trim().ToLowerInvariant();
            query = query.Where(p =>
                p.Title.ToLower().Contains(term) ||
                p.SubCraft.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        var items = await query
            .OrderByDescending(p => p.UpdatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<ProductDto>(
            items.Select(MapProductDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("notifications")]
    public async Task<IActionResult> ListMyNotifications(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return Unauthorized();
        }

        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.UserNotifications.AsNoTracking()
            .Where(n => n.UserId == userId);

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(n => n.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .Select(n => new
            {
                n.Id,
                n.Category,
                n.Title,
                body = n.Message,
                n.IsRead,
                n.TargetKind,
                n.TargetValue,
                deliveryChannel = n.EmailDispatchStatus,
                n.CreatedAtUtc
            })
            .ToListAsync(cancellationToken);

        return Ok(new
        {
            items,
            unreadCount = await dbContext.UserNotifications.CountAsync(n => n.UserId == userId && !n.IsRead, cancellationToken),
            emailDeliveryConfigured = false,
            smsEnabled = false
        });
    }

    private async Task<(Vendor? Vendor, Store? Store)> ResolveVendorAndStoreAsync(CancellationToken cancellationToken)
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(raw, out var userId))
        {
            return (null, null);
        }

        var store = await dbContext.Stores.AsNoTracking()
            .Include(s => s.Vendor)
            .FirstOrDefaultAsync(s => s.Vendor.UserId == userId, cancellationToken);

        return store is null ? (null, null) : (store.Vendor, store);
    }

    private static ProductDto MapProductDto(Product p) => new(
        p.Id, p.StoreId, p.Store.StoreName, p.VendorId, p.CategoryId,
        p.Category.Slug, p.Category.Name, p.Title, p.Slug,
        p.ShortDescription, p.Description, p.SubCraft, p.Material,
        p.Dimensions, p.ProductionTime, p.ProductionType.ToString(),
        p.DeliverySpeed.ToString(), p.DeliveryDays, p.StockPolicy.ToString(),
        p.PriceKurus, p.DiscountedPriceKurus, p.Currency,
        p.ModerationStatus.ToString(), p.IsPublished, p.RejectionReason,
        p.SeoTitle, p.SeoDescription,
        p.Stocks.Sum(s => s.QuantityOnHand - s.ReservedQuantity),
        p.Images.OrderBy(i => i.DisplayOrder).Select(i => new ProductImageDto(
            i.Id, i.ObjectKey, i.Url, i.AltText, i.ImageType, i.DisplayOrder, i.IsPrimary, i.MediaAssetId)).ToList(),
        p.Variants.Where(v => v.DeletedAtUtc == null).Select(v => new ProductVariantDto(
            v.Id, v.ProductId, v.Name, v.Sku, v.PriceDeltaKurus, v.OptionsJson, v.IsActive,
            p.Stocks.FirstOrDefault(s => s.VariantId == v.Id)?.QuantityOnHand ?? 0)).ToList(),
        p.CreatedAtUtc, p.UpdatedAtUtc);
}

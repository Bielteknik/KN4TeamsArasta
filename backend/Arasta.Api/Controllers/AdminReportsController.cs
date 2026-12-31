using Arasta.Domain.Admin;
using Arasta.Domain.Catalog;
using Arasta.Domain.Commerce;
using Arasta.Domain.Finance;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/admin/reports")]
[Authorize]
public sealed class AdminReportsController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet("summary")]
    [Authorize(Policy = "Arasta.Permission.raporlar.view")]
    public async Task<IActionResult> GetSummary(
        [FromQuery] DateTimeOffset? fromUtc = null,
        [FromQuery] DateTimeOffset? toUtc = null,
        CancellationToken cancellationToken = default)
    {
        var ordersQuery = dbContext.MasterOrders.AsNoTracking().AsQueryable();
        var subOrdersQuery = dbContext.SubOrders.AsNoTracking().AsQueryable();

        if (fromUtc.HasValue)
        {
            ordersQuery = ordersQuery.Where(o => o.CreatedAtUtc >= fromUtc.Value);
            subOrdersQuery = subOrdersQuery.Where(s => s.CreatedAtUtc >= fromUtc.Value);
        }

        if (toUtc.HasValue)
        {
            ordersQuery = ordersQuery.Where(o => o.CreatedAtUtc <= toUtc.Value);
            subOrdersQuery = subOrdersQuery.Where(s => s.CreatedAtUtc <= toUtc.Value);
        }

        var paidOrders = await ordersQuery
            .Where(o => o.PaymentStatus != MasterPaymentStatus.Cancelled && o.PaymentStatus != MasterPaymentStatus.Failed)
            .ToListAsync(cancellationToken);

        var subOrders = await subOrdersQuery.ToListAsync(cancellationToken);

        var vendorCount = await dbContext.Vendors.CountAsync(cancellationToken);
        var activeStoreCount = await dbContext.Stores.CountAsync(
            s => s.IsPublished &&
                 (s.ModerationStatus == ModerationStatus.Approved || s.ModerationStatus == ModerationStatus.Published) &&
                 s.OperatingStatus != StoreOperatingStatus.Closed,
            cancellationToken);
        var pendingStoresCount = await dbContext.Stores.CountAsync(
            s => s.ModerationStatus == ModerationStatus.PendingReview,
            cancellationToken);
        var publishedProductsCount = await dbContext.Products.CountAsync(
            p => p.DeletedAtUtc == null && p.IsPublished && p.ModerationStatus == ModerationStatus.Published,
            cancellationToken);
        var pendingProductsCount = await dbContext.Products.CountAsync(
            p => p.DeletedAtUtc == null && p.ModerationStatus == ModerationStatus.PendingReview,
            cancellationToken);

        var activeCampaignCount = await dbContext.CampaignCoupons.CountAsync(c => c.IsActive, cancellationToken);
        var totalCouponUsages = await dbContext.CampaignCoupons.SumAsync(c => (long)c.UsedCount, cancellationToken);
        var openSupportTicketsCount = await dbContext.SupportTickets.CountAsync(
            t => t.Status != SupportTicketStatus.Resolved && t.Status != SupportTicketStatus.Closed,
            cancellationToken);

        var ledgerCommissionKurus = await dbContext.FinanceLedgerEntries
            .Where(e => e.TransactionType == FinanceLedgerTransactionType.PlatformCommission)
            .SumAsync(e => e.AmountKurus, cancellationToken);

        return Ok(new
        {
            fromUtc,
            toUtc,
            currency = "TRY",
            totalSalesKurus = paidOrders.Sum(o => o.GrandTotalKurus),
            orderCount = paidOrders.Count,
            refundTotalKurus = subOrders.Sum(s => s.RefundedKurus),
            commissionRevenueKurus = subOrders.Sum(s => s.CommissionKurus),
            ledgerCommissionKurus,
            vendorCount,
            activeStoreCount,
            publishedProductsCount,
            pendingModerationProductsCount = pendingProductsCount,
            pendingModerationStoresCount = pendingStoresCount,
            activeCampaignCount,
            totalCouponUsages,
            openSupportTicketsCount,
            capabilities = new
            {
                bankTransferConfigured = false,
                emailDeliveryConfigured = false,
                smsEnabled = false
            }
        });
    }
}

using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Application.Finance;
using Arasta.Domain.Common;
using Arasta.Domain.Finance;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/vendor/finance")]
[Authorize]
public sealed class VendorFinanceController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet("summary")]
    public async Task<IActionResult> GetMySummary(CancellationToken cancellationToken)
    {
        var vendor = await ResolveVendorAsync(cancellationToken);
        if (vendor is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Üretici hesabı gerekli", "Bu işlem yalnızca onaylı üretici hesapları içindir.", "forbidden");
        }

        var payouts = await dbContext.VendorPayouts
            .AsNoTracking()
            .Where(p => p.VendorId == vendor.Id)
            .ToListAsync(cancellationToken);

        return Ok(new
        {
            vendorId = vendor.Id,
            totalGrossSalesKurus = payouts.Sum(p => p.GrossSalesKurus),
            totalCommissionKurus = payouts.Sum(p => p.CommissionKurus),
            totalRefundAmountKurus = payouts.Sum(p => p.RefundAmountKurus),
            pendingNetPayableKurus = payouts
                .Where(p => p.Status is VendorPayoutStatus.Calculated or VendorPayoutStatus.PendingApproval or VendorPayoutStatus.Approved or VendorPayoutStatus.Processing)
                .Sum(p => p.NetPayableKurus),
            paidNetPayableKurus = payouts
                .Where(p => p.Status == VendorPayoutStatus.Paid)
                .Sum(p => p.NetPayableKurus),
            payoutCount = payouts.Count
        });
    }

    [HttpGet("payouts")]
    public async Task<IActionResult> ListMyPayouts(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var vendor = await ResolveVendorAsync(cancellationToken);
        if (vendor is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Üretici hesabı gerekli", "Bu işlem yalnızca onaylı üretici hesapları içindir.", "forbidden");
        }

        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.VendorPayouts
            .AsNoTracking()
            .Where(p => p.VendorId == vendor.Id);

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(p => p.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var totalPages = (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        return Ok(new PagedResponse<VendorPayoutSummaryDto>(
            items.Select(p => new VendorPayoutSummaryDto(
                p.Id, p.VendorId, p.PayoutPeriodId, p.GrossSalesKurus, p.CommissionKurus,
                p.RefundAmountKurus, p.AdjustmentAmountKurus, p.NetPayableKurus, p.Currency,
                p.Status.ToString(), p.PaymentReference, p.CreatedAtUtc, p.CalculatedAtUtc, p.ApprovedAtUtc, p.PaidAtUtc)).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("payouts/{id:guid}")]
    public async Task<IActionResult> GetMyPayout(Guid id, CancellationToken cancellationToken)
    {
        var vendor = await ResolveVendorAsync(cancellationToken);
        if (vendor is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Üretici hesabı gerekli", "Bu işlem yalnızca onaylı üretici hesapları içindir.", "forbidden");
        }

        var payout = await dbContext.VendorPayouts
            .AsNoTracking()
            .Include(p => p.Items)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (payout is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Hakediş bulunamadı", $"'{id}' kimliğine sahip hakediş bulunamadı.", "not-found");
        }

        if (payout.VendorId != vendor.Id)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Başka bir üreticinin hakediş kaydına erişemezsiniz.", "forbidden");
        }

        return Ok(new VendorPayoutDetailDto(
            payout.Id, payout.VendorId, payout.PayoutPeriodId, payout.GrossSalesKurus,
            payout.CommissionKurus, payout.RefundAmountKurus, payout.AdjustmentAmountKurus,
            payout.NetPayableKurus, payout.Currency, payout.Status.ToString(),
            payout.PaymentReference, payout.OperatorNote, payout.FailureReason,
            payout.CreatedAtUtc, payout.CalculatedAtUtc, payout.ApprovedAtUtc, payout.ApprovedBy,
            payout.PaidAtUtc, payout.PaidBy, payout.RowVersion,
            payout.Items.Select(i => new VendorPayoutItemDto(
                i.Id, i.SubOrderId, i.FinanceLedgerEntryId, i.AmountKurus, i.EntryType.ToString(), i.CreatedAtUtc)).ToList()));
    }

    private async Task<Domain.Catalog.Vendor?> ResolveVendorAsync(CancellationToken cancellationToken)
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (!Guid.TryParse(idStr, out var userId)) return null;
        return await dbContext.Vendors.AsNoTracking().FirstOrDefaultAsync(v => v.UserId == userId, cancellationToken);
    }
}

using System.Security.Claims;
using System.Text.Json;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Finance;
using Arasta.Domain.Audit;
using Arasta.Domain.Commerce;
using Arasta.Domain.Common;
using Arasta.Domain.Finance;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/admin/finance")]
[Authorize]
public sealed class AdminFinanceController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet("overview")]
    [Authorize(Policy = "Arasta.Permission.finans.view")]
    public async Task<IActionResult> GetOverview(CancellationToken cancellationToken)
    {
        var ledgerTotals = await dbContext.FinanceLedgerEntries
            .AsNoTracking()
            .GroupBy(e => e.TransactionType)
            .Select(g => new { Type = g.Key, Sum = g.Sum(x => x.AmountKurus) })
            .ToListAsync(cancellationToken);

        long GetSum(FinanceLedgerTransactionType t)
            => ledgerTotals.FirstOrDefault(x => x.Type == t)?.Sum ?? 0L;

        var pendingPayouts = await dbContext.VendorPayouts
            .AsNoTracking()
            .Where(p => p.Status == VendorPayoutStatus.PendingApproval)
            .ToListAsync(cancellationToken);

        var paidNet = await dbContext.VendorPayouts
            .AsNoTracking()
            .Where(p => p.Status == VendorPayoutStatus.Paid)
            .SumAsync(p => (long?)p.NetPayableKurus, cancellationToken) ?? 0L;

        var discrepancies = await dbContext.FinanceReconciliations
            .AsNoTracking()
            .CountAsync(r => r.Status == ReconciliationStatus.DiscrepancyFound, cancellationToken);

        return Ok(new FinanceOverviewDto(
            GetSum(FinanceLedgerTransactionType.OrderPayment),
            GetSum(FinanceLedgerTransactionType.PlatformCommission),
            GetSum(FinanceLedgerTransactionType.VendorPayable),
            GetSum(FinanceLedgerTransactionType.Refund),
            GetSum(FinanceLedgerTransactionType.CommissionReversal),
            pendingPayouts.Count,
            pendingPayouts.Sum(p => p.NetPayableKurus),
            paidNet,
            discrepancies));
    }

    [HttpGet("payout-periods")]
    [Authorize(Policy = "Arasta.Permission.finans.view")]
    public async Task<IActionResult> ListPeriods(CancellationToken cancellationToken)
    {
        var periods = await dbContext.PayoutPeriods
            .AsNoTracking()
            .OrderByDescending(p => p.StartDateUtc)
            .ToListAsync(cancellationToken);

        return Ok(periods.Select(MapPeriodDto).ToList());
    }

    [HttpPost("payout-periods")]
    [Authorize(Policy = "Arasta.Permission.finans.financial_action")]
    public async Task<IActionResult> CreatePeriod(
        [FromBody] CreatePayoutPeriodRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.PeriodCode))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Dönem kodu zorunlu", "PeriodCode boş olamaz.", "validation-error");
        }

        if (request.EndDateUtc < request.StartDateUtc)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz tarih aralığı", "Bitiş tarihi başlangıç tarihinden önce olamaz.", "validation-error");
        }

        var code = request.PeriodCode.Trim();
        if (await dbContext.PayoutPeriods.AnyAsync(p => p.PeriodCode == code, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Dönem kodu kullanımda", $"'{code}' dönem kodu zaten mevcut.", "business-rule-violation");
        }

        var (actorId, actorName, actorRole) = GetActor();
        var period = new PayoutPeriod
        {
            Id = Guid.NewGuid(),
            PeriodCode = code,
            StartDateUtc = request.StartDateUtc,
            EndDateUtc = request.EndDateUtc,
            Status = PayoutPeriodStatus.Open,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            CreatedBy = actorId
        };

        dbContext.PayoutPeriods.Add(period);
        await WriteAuditAsync(actorId, actorName, actorRole, AdminPermissionActions.FinancialAction,
            "PayoutPeriod", period.Id.ToString(), $"Hakediş dönemi oluşturuldu: {period.PeriodCode}",
            null, JsonSerializer.Serialize(new { period.Id, period.PeriodCode }),
            AuditSeverity.Info, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(ListPeriods), MapPeriodDto(period));
    }

    [HttpGet("payouts")]
    [Authorize(Policy = "Arasta.Permission.finans.view")]
    public async Task<IActionResult> ListPayouts(
        [FromQuery] VendorPayoutStatus? status = null,
        [FromQuery] Guid? vendorId = null,
        [FromQuery] Guid? periodId = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.VendorPayouts.AsNoTracking().AsQueryable();

        if (status.HasValue) query = query.Where(p => p.Status == status.Value);
        if (vendorId.HasValue) query = query.Where(p => p.VendorId == vendorId.Value);
        if (periodId.HasValue) query = query.Where(p => p.PayoutPeriodId == periodId.Value);

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(p => p.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var totalPages = (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        return Ok(new PagedResponse<VendorPayoutSummaryDto>(
            items.Select(MapSummaryDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpGet("payouts/{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.finans.view")]
    public async Task<IActionResult> GetPayout(Guid id, CancellationToken cancellationToken)
    {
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

        return Ok(MapDetailDto(payout));
    }

    [HttpPost("payouts")]
    [Authorize(Policy = "Arasta.Permission.finans.financial_action")]
    public async Task<IActionResult> CreatePayout(
        [FromBody] CreateVendorPayoutRequest request,
        CancellationToken cancellationToken)
    {
        var vendorExists = await dbContext.Vendors.AnyAsync(v => v.Id == request.VendorId, cancellationToken);
        var period = await dbContext.PayoutPeriods.FirstOrDefaultAsync(p => p.Id == request.PayoutPeriodId, cancellationToken);

        if (!vendorExists || period is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Üretici veya dönem bulunamadı", "Geçerli üretici ve hakediş dönemi gereklidir.", "not-found");
        }

        if (await dbContext.VendorPayouts.AnyAsync(p =>
                p.VendorId == request.VendorId && p.PayoutPeriodId == request.PayoutPeriodId, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Hakediş zaten mevcut", "Bu üretici için bu dönemde zaten bir hakediş kaydı var.", "business-rule-violation");
        }

        var (actorId, actorName, actorRole) = GetActor();
        var payout = new VendorPayout
        {
            Id = Guid.NewGuid(),
            VendorId = request.VendorId,
            PayoutPeriodId = request.PayoutPeriodId,
            AdjustmentAmountKurus = request.AdjustmentAmountKurus,
            OperatorNote = request.OperatorNote?.Trim(),
            Status = VendorPayoutStatus.Draft,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        dbContext.VendorPayouts.Add(payout);
        await WriteAuditAsync(actorId, actorName, actorRole, AdminPermissionActions.FinancialAction,
            "VendorPayout", payout.Id.ToString(), "Üretici hakediş taslağı oluşturuldu",
            null, JsonSerializer.Serialize(new { payout.Id, payout.VendorId, payout.PayoutPeriodId }),
            AuditSeverity.Info, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetPayout), new { id = payout.Id }, MapDetailDto(payout));
    }

    [HttpPost("payouts/{id:guid}/calculate")]
    [Authorize(Policy = "Arasta.Permission.finans.financial_action")]
    public async Task<IActionResult> CalculatePayout(
        Guid id,
        [FromBody] CalculateVendorPayoutRequest? request,
        CancellationToken cancellationToken)
    {
        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        var payout = await dbContext.VendorPayouts
            .Include(p => p.PayoutPeriod)
            .Include(p => p.Items)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (payout is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Hakediş bulunamadı", $"'{id}' kimliğine sahip hakediş bulunamadı.", "not-found");
        }

        if (request?.RowVersion is uint rv && rv != payout.RowVersion)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması", "Hakediş kaydı başka bir işlem tarafından güncellenmiş.", "concurrency-conflict");
        }

        if (!VendorPayoutTransitions.CanTransition(payout.Status, VendorPayoutStatus.Calculated))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Hesaplama yapılamaz", $"'{payout.Status}' durumundaki hakediş yeniden hesaplanamaz.", "business-rule-violation");
        }

        var period = payout.PayoutPeriod;

        // Clear existing items on this draft/calculated payout before re-calculating
        if (payout.Items.Count > 0)
        {
            dbContext.VendorPayoutItems.RemoveRange(payout.Items);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        // Claimed ledger entry IDs belonging to OTHER payouts
        var claimedEntryIds = await dbContext.VendorPayoutItems
            .AsNoTracking()
            .Where(i => i.VendorPayoutId != payout.Id)
            .Select(i => i.FinanceLedgerEntryId)
            .ToListAsync(cancellationToken);
        var claimedSet = claimedEntryIds.ToHashSet();

        // Eligible delivered sub-orders for this vendor within period
        var subOrders = await dbContext.SubOrders
            .AsNoTracking()
            .Where(s => s.VendorId == payout.VendorId &&
                        s.DeliveredAtUtc != null &&
                        s.DeliveredAtUtc >= period.StartDateUtc &&
                        s.DeliveredAtUtc <= period.EndDateUtc &&
                        (s.Status == SubOrderStatus.Delivered ||
                         s.Status == SubOrderStatus.ReturnRequested ||
                         s.Status == SubOrderStatus.Returned))
            .ToListAsync(cancellationToken);

        var subOrderIds = subOrders.Select(s => s.Id).ToList();
        var ledgerEntries = subOrderIds.Count == 0
            ? []
            : await dbContext.FinanceLedgerEntries
                .AsNoTracking()
                .Where(e => e.SubOrderId != null && subOrderIds.Contains(e.SubOrderId.Value) &&
                            (e.TransactionType == FinanceLedgerTransactionType.VendorPayable ||
                             e.TransactionType == FinanceLedgerTransactionType.Refund ||
                             e.TransactionType == FinanceLedgerTransactionType.CommissionReversal))
                .ToListAsync(cancellationToken);

        var eligibleSnapshots = new List<PayoutSubOrderSnapshot>();
        var newItems = new List<VendorPayoutItem>();

        foreach (var sub in subOrders)
        {
            var subEntries = ledgerEntries
                .Where(e => e.SubOrderId == sub.Id && !claimedSet.Contains(e.Id))
                .ToList();

            // Must have an unclaimed VendorPayable entry to be included
            var payableEntry = subEntries.FirstOrDefault(e => e.TransactionType == FinanceLedgerTransactionType.VendorPayable);
            if (payableEntry is null)
            {
                continue;
            }

            long commReversalSum = 0;
            foreach (var entry in subEntries)
            {
                var signedAmount = entry.TransactionType switch
                {
                    FinanceLedgerTransactionType.VendorPayable => entry.AmountKurus,
                    FinanceLedgerTransactionType.Refund => -entry.AmountKurus,
                    FinanceLedgerTransactionType.CommissionReversal => entry.AmountKurus,
                    _ => 0L
                };

                if (entry.TransactionType == FinanceLedgerTransactionType.CommissionReversal)
                {
                    commReversalSum += entry.AmountKurus;
                }

                newItems.Add(new VendorPayoutItem
                {
                    Id = Guid.NewGuid(),
                    VendorPayoutId = payout.Id,
                    SubOrderId = sub.Id,
                    FinanceLedgerEntryId = entry.Id,
                    AmountKurus = signedAmount,
                    EntryType = entry.TransactionType,
                    CreatedAtUtc = DateTimeOffset.UtcNow
                });
            }

            eligibleSnapshots.Add(new PayoutSubOrderSnapshot(
                sub.Id,
                sub.Status,
                sub.SubtotalKurus,
                sub.ShippingKurus,
                sub.DiscountKurus,
                sub.CommissionKurus,
                sub.VendorNetKurus,
                sub.RefundedKurus,
                commReversalSum));
        }

        var adjustment = request?.AdjustmentAmountKurus ?? payout.AdjustmentAmountKurus;
        var summary = PayoutCalculator.Calculate(eligibleSnapshots, adjustment);

        payout.GrossSalesKurus = summary.GrossSalesKurus;
        payout.CommissionKurus = summary.CommissionKurus;
        payout.RefundAmountKurus = summary.RefundAmountKurus;
        payout.AdjustmentAmountKurus = summary.AdjustmentAmountKurus;
        payout.NetPayableKurus = summary.NetPayableKurus;
        if (!string.IsNullOrWhiteSpace(request?.OperatorNote))
        {
            payout.OperatorNote = request.OperatorNote.Trim();
        }
        payout.Status = VendorPayoutStatus.Calculated;
        payout.CalculatedAtUtc = DateTimeOffset.UtcNow;

        foreach (var item in newItems)
        {
            dbContext.VendorPayoutItems.Add(item);
        }

        var (actorId, actorName, actorRole) = GetActor();
        await WriteAuditAsync(actorId, actorName, actorRole, AdminPermissionActions.FinancialAction,
            "VendorPayout", payout.Id.ToString(), $"Hakediş hesaplandı ({newItems.Count} defter hareketi, net={payout.NetPayableKurus} kr)",
            null,
            JsonSerializer.Serialize(new { payout.GrossSalesKurus, payout.CommissionKurus, payout.RefundAmountKurus, payout.NetPayableKurus, itemCount = newItems.Count }),
            AuditSeverity.Info, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        return Ok(MapDetailDto(payout));
    }

    [HttpPost("payouts/{id:guid}/submit")]
    [Authorize(Policy = "Arasta.Permission.finans.edit")]
    public async Task<IActionResult> SubmitForApproval(Guid id, CancellationToken cancellationToken)
    {
        var payout = await dbContext.VendorPayouts
            .Include(p => p.Items)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (payout is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Hakediş bulunamadı", $"'{id}' kimliğine sahip hakediş bulunamadı.", "not-found");
        }

        if (!VendorPayoutTransitions.CanTransition(payout.Status, VendorPayoutStatus.PendingApproval))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Onaya gönderilemez", $"'{payout.Status}' durumundaki hakediş onaya gönderilemez.", "business-rule-violation");
        }

        payout.Status = VendorPayoutStatus.PendingApproval;
        var (actorId, actorName, actorRole) = GetActor();
        await WriteAuditAsync(actorId, actorName, actorRole, AdminPermissionActions.Edit,
            "VendorPayout", payout.Id.ToString(), "Hakediş onaya gönderildi",
            null, "{\"status\":\"PendingApproval\"}", AuditSeverity.Info, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDetailDto(payout));
    }

    [HttpPost("payouts/{id:guid}/approve")]
    [Authorize(Policy = "Arasta.Permission.finans.approve")]
    public async Task<IActionResult> ApprovePayout(
        Guid id,
        [FromBody] ApproveVendorPayoutRequest? request,
        CancellationToken cancellationToken)
    {
        var (actorId, actorName, actorRole) = GetActor();
        if (!RbacMatrix.HasPermission(actorRole, AdminModuleIds.Finans, AdminPermissionActions.FinancialAction))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Yetki yetersiz", "Hakediş onayı için finansal aksiyon yetkisi gereklidir.", "forbidden");
        }

        var payout = await dbContext.VendorPayouts
            .Include(p => p.Items)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (payout is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Hakediş bulunamadı", $"'{id}' kimliğine sahip hakediş bulunamadı.", "not-found");
        }

        // Idempotent approval
        if (payout.Status == VendorPayoutStatus.Approved)
        {
            return Ok(MapDetailDto(payout));
        }

        if (request?.RowVersion is uint rv && rv != payout.RowVersion)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması", "Hakediş kaydı başka bir işlem tarafından güncellenmiş.", "concurrency-conflict");
        }

        if (!VendorPayoutTransitions.CanTransition(payout.Status, VendorPayoutStatus.Approved))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Onaylanamaz", $"'{payout.Status}' durumundaki hakediş onaylanamaz.", "business-rule-violation");
        }

        if (payout.NetPayableKurus < 0)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Negatif hakediş onaylanamaz", "Net ödenecek tutar negatifken hakediş onaylanamaz.", "business-rule-violation");
        }

        // Require matched reconciliation for the period before finalizing approval
        var hasMatchedReconciliation = await dbContext.FinanceReconciliations
            .AsNoTracking()
            .AnyAsync(r => r.PeriodId == payout.PayoutPeriodId &&
                           (r.Status == ReconciliationStatus.Matched || r.Status == ReconciliationStatus.Resolved),
                cancellationToken);

        if (!hasMatchedReconciliation)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Mutabakat zorunlu", "İlgili dönem için doğrulanmış (Matched/Resolved) finansal mutabakat bulunmadan hakediş onaylanamaz.", "reconciliation-required");
        }

        payout.Status = VendorPayoutStatus.Approved;
        payout.ApprovedAtUtc = DateTimeOffset.UtcNow;
        payout.ApprovedBy = actorId;
        if (!string.IsNullOrWhiteSpace(request?.Reason))
        {
            payout.OperatorNote = request.Reason.Trim();
        }

        await WriteAuditAsync(actorId, actorName, actorRole, AdminPermissionActions.Approve,
            "VendorPayout", payout.Id.ToString(), $"Hakediş onaylandı (net={payout.NetPayableKurus} kr)",
            null, JsonSerializer.Serialize(new { status = "Approved", payout.NetPayableKurus }),
            AuditSeverity.Warning, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDetailDto(payout));
    }

    [HttpPost("payouts/{id:guid}/mark-paid")]
    [Authorize(Policy = "Arasta.Permission.finans.financial_action")]
    public async Task<IActionResult> MarkPaid(
        Guid id,
        [FromBody] MarkPayoutPaidRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.PaymentReference))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Ödeme referansı zorunlu", "Gerçek banka transferi veya operatör dekont referansı sağlanmadan ödeme tamamlandı işaretlenemez.", "validation-error");
        }

        var payout = await dbContext.VendorPayouts
            .Include(p => p.Items)
            .FirstOrDefaultAsync(p => p.Id == id, cancellationToken);

        if (payout is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Hakediş bulunamadı", $"'{id}' kimliğine sahip hakediş bulunamadı.", "not-found");
        }

        var trimmedRef = request.PaymentReference.Trim();

        // Idempotent mark-paid when same reference
        if (payout.Status == VendorPayoutStatus.Paid &&
            string.Equals(payout.PaymentReference, trimmedRef, StringComparison.Ordinal))
        {
            return Ok(MapDetailDto(payout));
        }

        if (request.RowVersion is uint rv && rv != payout.RowVersion)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 409, ApiErrorCodes.ConcurrencyConflict,
                "Eşzamanlılık çakışması", "Hakediş kaydı başka bir işlem tarafından güncellenmiş.", "concurrency-conflict");
        }

        if (!VendorPayoutTransitions.CanTransition(payout.Status, VendorPayoutStatus.Paid))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Ödendi işaretlenemez", $"'{payout.Status}' durumundaki hakediş ödendi olarak işaretlenemez.", "business-rule-violation");
        }

        var (actorId, actorName, actorRole) = GetActor();
        payout.Status = VendorPayoutStatus.Paid;
        payout.PaymentReference = trimmedRef;
        if (!string.IsNullOrWhiteSpace(request.OperatorNote))
        {
            payout.OperatorNote = request.OperatorNote.Trim();
        }
        payout.PaidAtUtc = DateTimeOffset.UtcNow;
        payout.PaidBy = actorId;

        await WriteAuditAsync(actorId, actorName, actorRole, AdminPermissionActions.FinancialAction,
            "VendorPayout", payout.Id.ToString(), $"Hakediş operatör referansıyla ödendi işaretlendi ({trimmedRef})",
            null, JsonSerializer.Serialize(new { status = "Paid", paymentReference = trimmedRef, payout.NetPayableKurus }),
            AuditSeverity.Critical, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDetailDto(payout));
    }

    [HttpGet("reconciliations")]
    [Authorize(Policy = "Arasta.Permission.finans.view")]
    public async Task<IActionResult> ListReconciliations(CancellationToken cancellationToken)
    {
        var list = await dbContext.FinanceReconciliations
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return Ok(list.Select(MapReconciliationDto).ToList());
    }

    [HttpGet("reconciliations/{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.finans.view")]
    public async Task<IActionResult> GetReconciliation(Guid id, CancellationToken cancellationToken)
    {
        var rec = await dbContext.FinanceReconciliations
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == id, cancellationToken);

        if (rec is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mutabakat bulunamadı", $"'{id}' kimliğine sahip mutabakat kaydı bulunamadı.", "not-found");
        }

        return Ok(MapReconciliationDto(rec));
    }

    [HttpPost("reconciliations")]
    [Authorize(Policy = "Arasta.Permission.finans.financial_action")]
    public async Task<IActionResult> RunReconciliation(
        [FromBody] RunReconciliationRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.ReconciliationCode))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Mutabakat kodu zorunlu", "ReconciliationCode boş olamaz.", "validation-error");
        }

        var code = request.ReconciliationCode.Trim();
        if (await dbContext.FinanceReconciliations.AnyAsync(r => r.ReconciliationCode == code, cancellationToken))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Mutabakat kodu kullanımda", $"'{code}' mutabakat kodu zaten mevcut.", "business-rule-violation");
        }

        DateTimeOffset? windowStart = null;
        DateTimeOffset? windowEnd = null;
        if (request.PeriodId.HasValue)
        {
            var period = await dbContext.PayoutPeriods
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.Id == request.PeriodId.Value, cancellationToken);
            if (period is null)
            {
                return ApiProblemDetailsHelper.Create(
                    HttpContext, 404, ApiErrorCodes.NotFound,
                    "Dönem bulunamadı", $"'{request.PeriodId}' kimliğine sahip hakediş dönemi bulunamadı.", "not-found");
            }
            windowStart = period.StartDateUtc;
            windowEnd = period.EndDateUtc;
        }

        // 1. Paid MasterOrder GrandTotalKurus vs OrderPayment ledger sum
        var masterOrdersQuery = dbContext.MasterOrders
            .AsNoTracking()
            .Where(o => o.PaymentStatus == MasterPaymentStatus.Paid ||
                        o.PaymentStatus == MasterPaymentStatus.PartiallyRefunded ||
                        o.PaymentStatus == MasterPaymentStatus.Refunded);
        if (windowStart.HasValue && windowEnd.HasValue)
        {
            masterOrdersQuery = masterOrdersQuery.Where(o => o.CreatedAtUtc >= windowStart.Value && o.CreatedAtUtc <= windowEnd.Value);
        }

        var masterOrderIds = await masterOrdersQuery.Select(o => o.Id).ToListAsync(cancellationToken);
        var paidOrdersTotal = await masterOrdersQuery.SumAsync(o => (long?)o.GrandTotalKurus, cancellationToken) ?? 0L;

        var ledgerQuery = dbContext.FinanceLedgerEntries.AsNoTracking().AsQueryable();
        if (windowStart.HasValue && windowEnd.HasValue)
        {
            ledgerQuery = ledgerQuery.Where(e => masterOrderIds.Contains(e.MasterOrderId));
        }

        var ledgerOrderPayments = await ledgerQuery
            .Where(e => e.TransactionType == FinanceLedgerTransactionType.OrderPayment)
            .SumAsync(e => (long?)e.AmountKurus, cancellationToken) ?? 0L;

        // 2. Paid SubOrders Commission & VendorPayable vs Ledger
        var subOrdersQuery = dbContext.SubOrders
            .AsNoTracking()
            .Where(s => s.Status != SubOrderStatus.PendingPayment && s.Status != SubOrderStatus.Cancelled);
        if (windowStart.HasValue && windowEnd.HasValue)
        {
            subOrdersQuery = subOrdersQuery.Where(s => masterOrderIds.Contains(s.MasterOrderId));
        }
        var paidSubOrders = await subOrdersQuery.ToListAsync(cancellationToken);

        var expectedCommission = paidSubOrders.Sum(s => s.CommissionKurus);
        var ledgerCommission = await ledgerQuery
            .Where(e => e.TransactionType == FinanceLedgerTransactionType.PlatformCommission)
            .SumAsync(e => (long?)e.AmountKurus, cancellationToken) ?? 0L;

        var expectedVendorPayable = paidSubOrders.Sum(s => s.VendorNetKurus + s.ShippingKurus);
        var ledgerVendorPayable = await ledgerQuery
            .Where(e => e.TransactionType == FinanceLedgerTransactionType.VendorPayable)
            .SumAsync(e => (long?)e.AmountKurus, cancellationToken) ?? 0L;

        var expectedRefunds = paidSubOrders.Sum(s => s.RefundedKurus);
        var ledgerRefunds = await ledgerQuery
            .Where(e => e.TransactionType == FinanceLedgerTransactionType.Refund)
            .SumAsync(e => (long?)e.AmountKurus, cancellationToken) ?? 0L;

        // 3. Duplicate payout item ledger entry check (defensive alongside unique index)
        var duplicateClaimCount = await dbContext.VendorPayoutItems
            .AsNoTracking()
            .GroupBy(i => i.FinanceLedgerEntryId)
            .CountAsync(g => g.Count() > 1, cancellationToken);

        var diffOrders = ledgerOrderPayments - paidOrdersTotal;
        var diffCommission = ledgerCommission - expectedCommission;
        var diffPayable = ledgerVendorPayable - expectedVendorPayable;
        var diffRefunds = ledgerRefunds - expectedRefunds;

        var hasDiscrepancy = diffOrders != 0 || diffCommission != 0 || diffPayable != 0 || diffRefunds != 0 || duplicateClaimCount > 0;
        var now = DateTimeOffset.UtcNow;
        var (actorId, actorName, actorRole) = GetActor();

        var findings = JsonSerializer.Serialize(new
        {
            paidOrdersTotalKurus = paidOrdersTotal,
            ledgerOrderPaymentsKurus = ledgerOrderPayments,
            orderPaymentDiffKurus = diffOrders,
            expectedCommissionKurus = expectedCommission,
            ledgerCommissionKurus = ledgerCommission,
            commissionDiffKurus = diffCommission,
            expectedVendorPayableKurus = expectedVendorPayable,
            ledgerVendorPayableKurus = ledgerVendorPayable,
            vendorPayableDiffKurus = diffPayable,
            expectedRefundsKurus = expectedRefunds,
            ledgerRefundsKurus = ledgerRefunds,
            refundDiffKurus = diffRefunds,
            duplicateClaimCount
        });

        var rec = new FinanceReconciliation
        {
            Id = Guid.NewGuid(),
            ReconciliationCode = code,
            PeriodId = request.PeriodId,
            Status = hasDiscrepancy ? ReconciliationStatus.DiscrepancyFound : ReconciliationStatus.Matched,
            ExpectedAmountKurus = paidOrdersTotal,
            ActualAmountKurus = ledgerOrderPayments,
            DifferenceAmountKurus = diffOrders,
            FindingsJson = findings,
            Notes = request.Notes?.Trim(),
            CreatedAtUtc = now,
            CreatedBy = actorId,
            CompletedAtUtc = now
        };

        dbContext.FinanceReconciliations.Add(rec);
        await WriteAuditAsync(actorId, actorName, actorRole, AdminPermissionActions.FinancialAction,
            "FinanceReconciliation", rec.Id.ToString(), $"Finansal mutabakat çalıştırıldı ({rec.Status})",
            null, findings, hasDiscrepancy ? AuditSeverity.Warning : AuditSeverity.Info, cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetReconciliation), new { id = rec.Id }, MapReconciliationDto(rec));
    }

    private async Task WriteAuditAsync(
        Guid actorId,
        string actorName,
        string actorRole,
        string action,
        string entity,
        string entityId,
        string reason,
        string? beforeJson,
        string? afterJson,
        AuditSeverity severity,
        CancellationToken cancellationToken)
    {
        var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, actorRole, action, AdminModuleIds.Finans,
                entity, entityId, reason, beforeJson, afterJson,
                correlationId, AuditResult.Success, severity),
            cancellationToken);
    }

    private (Guid UserId, string UserName, string RoleId) GetActor()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        _ = Guid.TryParse(idStr, out var userId);
        var name = User.FindFirstValue("full_name")
                   ?? User.FindFirstValue(ClaimTypes.Name)
                   ?? User.FindFirstValue(ClaimTypes.Email)
                   ?? "Bilinmeyen Yönetici";
        var roleId = User.FindFirstValue("admin_role") ?? User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
        return (userId, name, roleId);
    }

    private static PayoutPeriodDto MapPeriodDto(PayoutPeriod p) => new(
        p.Id, p.PeriodCode, p.StartDateUtc, p.EndDateUtc, p.Status.ToString(), p.CreatedAtUtc, p.ClosedAtUtc);

    private static VendorPayoutSummaryDto MapSummaryDto(VendorPayout p) => new(
        p.Id, p.VendorId, p.PayoutPeriodId, p.GrossSalesKurus, p.CommissionKurus,
        p.RefundAmountKurus, p.AdjustmentAmountKurus, p.NetPayableKurus, p.Currency,
        p.Status.ToString(), p.PaymentReference, p.CreatedAtUtc, p.CalculatedAtUtc, p.ApprovedAtUtc, p.PaidAtUtc);

    private static VendorPayoutDetailDto MapDetailDto(VendorPayout p) => new(
        p.Id, p.VendorId, p.PayoutPeriodId, p.GrossSalesKurus, p.CommissionKurus,
        p.RefundAmountKurus, p.AdjustmentAmountKurus, p.NetPayableKurus, p.Currency,
        p.Status.ToString(), p.PaymentReference, p.OperatorNote, p.FailureReason,
        p.CreatedAtUtc, p.CalculatedAtUtc, p.ApprovedAtUtc, p.ApprovedBy,
        p.PaidAtUtc, p.PaidBy, p.RowVersion,
        p.Items.Select(i => new VendorPayoutItemDto(
            i.Id, i.SubOrderId, i.FinanceLedgerEntryId, i.AmountKurus, i.EntryType.ToString(), i.CreatedAtUtc)).ToList());

    private static FinanceReconciliationDto MapReconciliationDto(FinanceReconciliation r) => new(
        r.Id, r.ReconciliationCode, r.PeriodId, r.Status.ToString(),
        r.ExpectedAmountKurus, r.ActualAmountKurus, r.DifferenceAmountKurus,
        r.FindingsJson, r.Notes, r.CreatedAtUtc, r.CompletedAtUtc, r.RowVersion);
}

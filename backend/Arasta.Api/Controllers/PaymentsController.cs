using System.Security.Cryptography;
using System.Text;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Application.Payments;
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
public sealed class PaymentsController(
    ArastaDbContext dbContext,
    IEnumerable<IPaymentProviderAdapter> paymentAdapters,
    FinanceLedgerService financeLedgerService,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpPost("api/v1/payments/callback/{provider}")]
    [AllowAnonymous]
    public async Task<IActionResult> Callback(
        string provider,
        [FromQuery] Guid? orderId,
        [FromQuery] string? paymentId,
        CancellationToken cancellationToken)
    {
        var adapter = FindAdapter(provider);
        if (adapter is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz sağlayıcı", $"'{provider}' ödeme sağlayıcısı desteklenmiyor.", "validation-error");
        }

        if (orderId is not { } masterOrderId || string.IsNullOrWhiteSpace(paymentId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Eksik callback parametresi", "orderId ve paymentId zorunludur.", "validation-error");
        }

        var order = await dbContext.MasterOrders
            .Include(o => o.SubOrders)
            .Include(o => o.PaymentTransactions)
            .FirstOrDefaultAsync(o => o.Id == masterOrderId, cancellationToken);

        if (order is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sipariş bulunamadı", "Ödeme callback siparişi bulunamadı.", "not-found");
        }

        // Server-to-server verification: callback alone never trusts client/query status.
        var verification = await adapter.RetrievePaymentResultAsync(paymentId, masterOrderId, cancellationToken);
        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;

        if (verification.Succeeded && verification.IsPaid && verification.PaidAmountKurus == order.GrandTotalKurus)
        {
            await FinalizeOrderPaidAsync(order, paymentId, corrId, cancellationToken);
            return Ok(new { orderId = order.Id, paymentStatus = order.PaymentStatus.ToString(), verified = true });
        }

        return Ok(new
        {
            orderId = order.Id,
            paymentStatus = order.PaymentStatus.ToString(),
            verified = false,
            detail = verification.FailureReason ?? "Ödeme kesinleştirmesi imzalı webhook ile bekleniyor."
        });
    }

    [HttpPost("api/v1/webhooks/payments/{provider}")]
    [AllowAnonymous]
    public async Task<IActionResult> Webhook(string provider, CancellationToken cancellationToken)
    {
        var adapter = FindAdapter(provider);
        if (adapter is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz sağlayıcı", $"'{provider}' ödeme sağlayıcısı desteklenmiyor.", "validation-error");
        }

        string rawBody;
        using (var reader = new StreamReader(Request.Body, Encoding.UTF8, leaveOpen: true))
        {
            rawBody = await reader.ReadToEndAsync(cancellationToken);
        }

        var headers = Request.Headers.ToDictionary(
            h => h.Key,
            h => h.Value.ToString(),
            StringComparer.OrdinalIgnoreCase);

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;

        if (!adapter.VerifyWebhookSignature(headers, rawBody))
        {
            await auditLogService.WriteAsync(
                AuditLogEntry.Create(
                    Guid.Empty, "webhook", null, "reject", AdminModuleIds.Finans,
                    "PaymentWebhook", provider, "Invalid webhook signature",
                    null, null, corrId, AuditResult.Rejected, AuditSeverity.Warning),
                cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 401, ApiErrorCodes.Unauthorized,
                "Geçersiz webhook imzası", "Ödeme sağlayıcısı imza doğrulaması başarısız oldu.", "unauthorized");
        }

        var parsed = adapter.ParseWebhookEvent(rawBody);
        if (!parsed.IsValid || parsed.MasterOrderId is not { } masterOrderId || string.IsNullOrWhiteSpace(parsed.ExternalEventId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz webhook yükü", parsed.FailureReason ?? "Webhook verisi ayrıştırılamadı.", "validation-error");
        }

        // Idempotent replay protection: same Provider + ExternalEventId must never process twice.
        var alreadyProcessed = await dbContext.PaymentWebhookEvents
            .AsNoTracking()
            .AnyAsync(e => e.Provider == adapter.ProviderName && e.ExternalEventId == parsed.ExternalEventId, cancellationToken);

        if (alreadyProcessed)
        {
            if (string.Equals(adapter.ProviderName, "paytr", StringComparison.OrdinalIgnoreCase))
                return Content("OK", "text/plain");
            return Ok(new { accepted = true, deduplicated = true, externalEventId = parsed.ExternalEventId });
        }

        var order = await dbContext.MasterOrders
            .Include(o => o.SubOrders).ThenInclude(s => s.Items)
            .Include(o => o.PaymentTransactions)
            .FirstOrDefaultAsync(o => o.Id == masterOrderId, cancellationToken);

        if (order is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Sipariş bulunamadı", "Webhook içindeki sipariş bulunamadı.", "not-found");
        }

        var payloadHash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(rawBody))).ToLowerInvariant();

        if (parsed.IsPaymentSucceeded && parsed.PaidAmountKurus != order.GrandTotalKurus)
        {
            dbContext.PaymentWebhookEvents.Add(new PaymentWebhookEvent
            {
                Id = Guid.NewGuid(),
                Provider = adapter.ProviderName,
                ExternalEventId = parsed.ExternalEventId,
                EventType = parsed.EventType,
                PayloadHash = payloadHash,
                MasterOrderId = order.Id,
                ProcessedStatus = "AmountMismatch",
                ReceivedAtUtc = DateTimeOffset.UtcNow,
                ProcessedAtUtc = DateTimeOffset.UtcNow
            });
            await dbContext.SaveChangesAsync(cancellationToken);

            await auditLogService.WriteAsync(
                AuditLogEntry.Create(
                    Guid.Empty, "webhook", null, "reject", AdminModuleIds.Finans,
                    "MasterOrder", order.Id.ToString(),
                    $"Amount mismatch: expected {order.GrandTotalKurus}, got {parsed.PaidAmountKurus}",
                    null, null, corrId, AuditResult.Rejected, AuditSeverity.Critical),
                cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Ödeme tutarı uyuşmazlığı",
                "Webhook ödeme tutarı sipariş toplamıyla eşleşmediği için onaylanmadı.",
                "business-rule-violation");
        }

        await using var tx = await dbContext.Database.BeginTransactionAsync(cancellationToken);

        dbContext.PaymentWebhookEvents.Add(new PaymentWebhookEvent
        {
            Id = Guid.NewGuid(),
            Provider = adapter.ProviderName,
            ExternalEventId = parsed.ExternalEventId,
            EventType = parsed.EventType,
            PayloadHash = payloadHash,
            MasterOrderId = order.Id,
            ProcessedStatus = parsed.IsPaymentSucceeded ? "Paid" : "Failed",
            ReceivedAtUtc = DateTimeOffset.UtcNow,
            ProcessedAtUtc = DateTimeOffset.UtcNow
        });

        if (parsed.IsPaymentSucceeded)
        {
            await FinalizeOrderPaidAsync(order, parsed.ProviderPaymentId, corrId, cancellationToken);
        }
        else if (order.PaymentStatus == MasterPaymentStatus.PendingPayment)
        {
            await ReleaseStockAndFailOrderAsync(order, corrId, cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await tx.CommitAsync(cancellationToken);

        if (string.Equals(adapter.ProviderName, "paytr", StringComparison.OrdinalIgnoreCase))
            return Content("OK", "text/plain");

        return Ok(new { accepted = true, deduplicated = false, orderId = order.Id, paymentStatus = order.PaymentStatus.ToString() });
    }

    private async Task FinalizeOrderPaidAsync(
        MasterOrder order,
        string? providerPaymentId,
        string corrId,
        CancellationToken cancellationToken)
    {
        if (order.PaymentStatus == MasterPaymentStatus.Paid)
            return;

        order.PaymentStatus = MasterPaymentStatus.Paid;
        order.PaidAtUtc = DateTimeOffset.UtcNow;
        order.UpdatedAtUtc = DateTimeOffset.UtcNow;

        foreach (var sub in order.SubOrders)
        {
            if (SubOrderTransitions.CanTransition(sub.Status, SubOrderStatus.Paid, OrderActorType.System))
            {
                sub.Status = SubOrderStatus.Paid;
                sub.UpdatedAtUtc = DateTimeOffset.UtcNow;
            }
        }

        var txRecord = order.PaymentTransactions.OrderByDescending(t => t.CreatedAtUtc).FirstOrDefault();
        if (txRecord is not null)
        {
            txRecord.Status = "Succeeded";
            if (!string.IsNullOrWhiteSpace(providerPaymentId))
                txRecord.ProviderPaymentId = providerPaymentId;
            txRecord.CompletedAtUtc = DateTimeOffset.UtcNow;
            txRecord.UpdatedAtUtc = DateTimeOffset.UtcNow;
        }

        await financeLedgerService.RecordOrderPaymentAsync(order, corrId, cancellationToken);

        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                order.CustomerUserId, "webhook", null, "approve", AdminModuleIds.Finans,
                "MasterOrder", order.Id.ToString(), "Payment confirmed via webhook",
                "{\"paymentStatus\":\"PendingPayment\"}",
                "{\"paymentStatus\":\"Paid\"}",
                corrId, AuditResult.Success),
            cancellationToken);
    }

    private async Task ReleaseStockAndFailOrderAsync(
        MasterOrder order,
        string corrId,
        CancellationToken cancellationToken)
    {
        order.PaymentStatus = MasterPaymentStatus.Failed;
        order.UpdatedAtUtc = DateTimeOffset.UtcNow;

        foreach (var sub in order.SubOrders)
        {
            if (SubOrderTransitions.CanTransition(sub.Status, SubOrderStatus.Cancelled, OrderActorType.System))
            {
                sub.Status = SubOrderStatus.Cancelled;
                sub.UpdatedAtUtc = DateTimeOffset.UtcNow;
            }

            foreach (var item in sub.Items)
            {
                var stock = await dbContext.ProductStocks
                    .FirstOrDefaultAsync(s => s.ProductId == item.ProductId && s.VariantId == item.VariantId, cancellationToken);
                if (stock is not null)
                {
                    var release = stock.Adjust(item.Quantity, $"payment_failed_release:{order.OrderNumber}", order.CustomerUserId, corrId);
                    dbContext.StockMovements.Add(release);
                }
            }
        }

        var txRecord = order.PaymentTransactions.OrderByDescending(t => t.CreatedAtUtc).FirstOrDefault();
        if (txRecord is not null)
        {
            txRecord.Status = "Failed";
            txRecord.UpdatedAtUtc = DateTimeOffset.UtcNow;
        }
    }

    private IPaymentProviderAdapter? FindAdapter(string provider)
        => paymentAdapters.FirstOrDefault(a => string.Equals(a.ProviderName, provider.Trim(), StringComparison.OrdinalIgnoreCase));
}

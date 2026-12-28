using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Arasta.Application.Payments;
using Microsoft.Extensions.Hosting;

namespace Arasta.Infrastructure.Payments;

/// <summary>
/// Development/Testing only payment adapter. Explicitly blocked in Production.
/// </summary>
public sealed class DemoPaymentProviderAdapter(IHostEnvironment hostEnvironment) : IPaymentProviderAdapter
{
    public const string DemoWebhookSecret = "ARASTA_DEV_DEMO_WEBHOOK_SECRET";

    public string ProviderName => "demo";

    private void EnsureNotProduction()
    {
        if (hostEnvironment.IsProduction())
        {
            throw new InvalidOperationException(
                "DemoPaymentProviderAdapter Production ortamında kesinlikle çalıştırılamaz.");
        }
    }

    public Task<PaymentInitiationResult> Initiate3dsPaymentAsync(
        PaymentInitiationRequest request,
        CancellationToken cancellationToken = default)
    {
        EnsureNotProduction();
        var providerPaymentId = $"demo-pay-{request.MasterOrderId:N}"[..24];
        var redirectUrl = $"{request.CallbackUrl}?provider=demo&paymentId={Uri.EscapeDataString(providerPaymentId)}&orderId={request.MasterOrderId}&status=pending_3ds";

        return Task.FromResult(new PaymentInitiationResult(
            true,
            ProviderName,
            providerPaymentId,
            redirectUrl,
            null,
            null));
    }

    public Task<PaymentVerificationResult> RetrievePaymentResultAsync(
        string providerPaymentId,
        Guid masterOrderId,
        CancellationToken cancellationToken = default)
    {
        EnsureNotProduction();
        // Server-to-server verification in Demo mode does NOT auto-approve without explicit webhook or paid marker.
        return Task.FromResult(new PaymentVerificationResult(
            true,
            false,
            ProviderName,
            providerPaymentId,
            0,
            "TRY",
            "Demo ödemesi henüz webhook ile kesinleştirilmedi."));
    }

    public bool VerifyWebhookSignature(IReadOnlyDictionary<string, string> headers, string rawBody)
    {
        EnsureNotProduction();
        if (!headers.TryGetValue("X-Demo-Signature", out var providedSig) || string.IsNullOrWhiteSpace(providedSig))
            return false;

        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(DemoWebhookSecret));
        var computed = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(rawBody))).ToLowerInvariant();
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(computed),
            Encoding.UTF8.GetBytes(providedSig.Trim().ToLowerInvariant()));
    }

    public PaymentWebhookEventResult ParseWebhookEvent(string rawBody)
    {
        EnsureNotProduction();
        try
        {
            using var doc = JsonDocument.Parse(rawBody);
            var root = doc.RootElement;
            var eventId = root.GetProperty("eventId").GetString() ?? string.Empty;
            var eventType = root.TryGetProperty("eventType", out var et) ? et.GetString() ?? "payment.succeeded" : "payment.succeeded";
            var orderIdStr = root.GetProperty("masterOrderId").GetString();
            var paymentId = root.TryGetProperty("providerPaymentId", out var pid) ? pid.GetString() : null;
            var amountKurus = root.GetProperty("paidAmountKurus").GetInt64();
            var succeeded = root.TryGetProperty("succeeded", out var suc) && suc.GetBoolean();

            if (!Guid.TryParse(orderIdStr, out var masterOrderId) || string.IsNullOrWhiteSpace(eventId))
            {
                return new PaymentWebhookEventResult(false, ProviderName, eventId, eventType, null, paymentId, 0, false, "Geçersiz webhook yükü.");
            }

            return new PaymentWebhookEventResult(true, ProviderName, eventId, eventType, masterOrderId, paymentId, amountKurus, succeeded, null);
        }
        catch (Exception ex)
        {
            return new PaymentWebhookEventResult(false, ProviderName, string.Empty, string.Empty, null, null, 0, false, ex.Message);
        }
    }

    public Task<PaymentRefundResult> RefundAsync(
        PaymentRefundRequest request,
        CancellationToken cancellationToken = default)
    {
        EnsureNotProduction();
        return Task.FromResult(new PaymentRefundResult(
            true,
            $"demo-refund-{Guid.NewGuid():N}"[..24],
            null));
    }
}

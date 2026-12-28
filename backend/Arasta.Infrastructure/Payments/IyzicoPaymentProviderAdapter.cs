using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Arasta.Application.Payments;
using Microsoft.Extensions.Options;

namespace Arasta.Infrastructure.Payments;

public sealed class IyzicoPaymentProviderAdapter(IOptions<PaymentsOptions> options) : IPaymentProviderAdapter
{
    public string ProviderName => "iyzico";

    private IyzicoOptions Config => options.Value.Iyzico;

    private bool IsConfigured =>
        !string.IsNullOrWhiteSpace(Config.ApiKey) &&
        !string.IsNullOrWhiteSpace(Config.SecretKey);

    public Task<PaymentInitiationResult> Initiate3dsPaymentAsync(
        PaymentInitiationRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!IsConfigured)
        {
            return Task.FromResult(new PaymentInitiationResult(
                false,
                ProviderName,
                string.Empty,
                null,
                null,
                "iyzico API kimlik bilgileri yapılandırılmamış (Payments:Iyzico:ApiKey / SecretKey)."));
        }

        // Sandbox/Production live HTTP call requires configured credentials and merchant callback setup.
        return Task.FromResult(new PaymentInitiationResult(
            false,
            ProviderName,
            string.Empty,
            null,
            null,
            "iyzico canlı 3DS çağrısı henüz sandbox anahtarlarıyla doğrulanmadı."));
    }

    public Task<PaymentVerificationResult> RetrievePaymentResultAsync(
        string providerPaymentId,
        Guid masterOrderId,
        CancellationToken cancellationToken = default)
    {
        if (!IsConfigured)
        {
            return Task.FromResult(new PaymentVerificationResult(
                false, false, ProviderName, providerPaymentId, 0, "TRY",
                "iyzico API kimlik bilgileri yapılandırılmamış."));
        }

        return Task.FromResult(new PaymentVerificationResult(
            false, false, ProviderName, providerPaymentId, 0, "TRY",
            "iyzico ödeme sorgusu sandbox anahtarlarıyla henüz doğrulanmadı."));
    }

    /// <summary>
    /// iyzico webhook signature verification using X-Iyz-Signature-V3 (HMAC-SHA256 Base64 over secretKey + iyziEventType + paymentId + status).
    /// </summary>
    public bool VerifyWebhookSignature(IReadOnlyDictionary<string, string> headers, string rawBody)
    {
        var secret = !string.IsNullOrWhiteSpace(Config.WebhookSecret) ? Config.WebhookSecret : Config.SecretKey;
        if (string.IsNullOrWhiteSpace(secret)) return false;

        if (!headers.TryGetValue("X-Iyz-Signature-V3", out var signature) || string.IsNullOrWhiteSpace(signature))
            return false;

        try
        {
            using var doc = JsonDocument.Parse(rawBody);
            var root = doc.RootElement;
            var eventType = root.TryGetProperty("iyziEventType", out var et) ? et.GetString() ?? "" : "";
            var paymentId = root.TryGetProperty("paymentId", out var pid) ? pid.GetString() ?? "" : "";
            var conversationId = root.TryGetProperty("paymentConversationId", out var cid) ? cid.GetString() ?? "" : "";
            var status = root.TryGetProperty("status", out var st) ? st.GetString() ?? "" : "";
            var payload = $"{secret}{eventType}{paymentId}{conversationId}{status}";

            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
            var computed = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();
            return CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(computed),
                Encoding.UTF8.GetBytes(signature.Trim().ToLowerInvariant()));
        }
        catch
        {
            return false;
        }
    }

    public PaymentWebhookEventResult ParseWebhookEvent(string rawBody)
    {
        try
        {
            using var doc = JsonDocument.Parse(rawBody);
            var root = doc.RootElement;
            var eventId = root.TryGetProperty("iyziReferenceCode", out var refEl)
                ? refEl.GetString() ?? string.Empty
                : string.Empty;
            var eventType = root.TryGetProperty("iyziEventType", out var etEl)
                ? etEl.GetString() ?? string.Empty
                : string.Empty;
            var paymentId = root.TryGetProperty("paymentId", out var pidEl) ? pidEl.GetString() : null;
            var status = root.TryGetProperty("status", out var stEl) ? stEl.GetString() ?? "" : "";
            var convId = root.TryGetProperty("paymentConversationId", out var cidEl) ? cidEl.GetString() : null;
            var paidKurus = root.TryGetProperty("paidPriceKurus", out var pkEl) ? pkEl.GetInt64() : 0L;

            Guid.TryParse(convId, out var masterOrderId);
            var isPaid = string.Equals(status, "SUCCESS", StringComparison.OrdinalIgnoreCase);

            if (string.IsNullOrWhiteSpace(eventId) || masterOrderId == Guid.Empty)
            {
                return new PaymentWebhookEventResult(false, ProviderName, eventId, eventType, null, paymentId, 0, false, "Eksik iyzico webhook alanları.");
            }

            return new PaymentWebhookEventResult(true, ProviderName, eventId, eventType, masterOrderId, paymentId, paidKurus, isPaid, null);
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
        if (!IsConfigured)
        {
            return Task.FromResult(new PaymentRefundResult(
                false, string.Empty, "iyzico API kimlik bilgileri yapılandırılmamış."));
        }

        return Task.FromResult(new PaymentRefundResult(
            false, string.Empty, "iyzico iade çağrısı sandbox anahtarlarıyla henüz doğrulanmadı."));
    }
}

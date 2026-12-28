using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Arasta.Application.Payments;
using Microsoft.Extensions.Options;

namespace Arasta.Infrastructure.Payments;

public sealed class PayTrPaymentProviderAdapter(IOptions<PaymentsOptions> options) : IPaymentProviderAdapter
{
    public string ProviderName => "paytr";

    private PayTrOptions Config => options.Value.PayTr;

    private bool IsConfigured =>
        !string.IsNullOrWhiteSpace(Config.MerchantId) &&
        !string.IsNullOrWhiteSpace(Config.MerchantKey) &&
        !string.IsNullOrWhiteSpace(Config.MerchantSalt);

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
                "PayTR API kimlik bilgileri yapılandırılmamış (Payments:PayTr:MerchantId / MerchantKey / MerchantSalt)."));
        }

        return Task.FromResult(new PaymentInitiationResult(
            false,
            ProviderName,
            string.Empty,
            null,
            null,
            "PayTR canlı iFrame/3DS çağrısı henüz sandbox anahtarlarıyla doğrulanmadı."));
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
                "PayTR API kimlik bilgileri yapılandırılmamış."));
        }

        return Task.FromResult(new PaymentVerificationResult(
            false, false, ProviderName, providerPaymentId, 0, "TRY",
            "PayTR ödeme sorgusu sandbox anahtarlarıyla henüz doğrulanmadı."));
    }

    /// <summary>
    /// PayTR webhook hash: Base64(HMAC-SHA256(merchant_oid + merchant_salt + status + total_amount, merchant_key)).
    /// Supports official application/x-www-form-urlencoded POST body and JSON payloads.
    /// </summary>
    public bool VerifyWebhookSignature(IReadOnlyDictionary<string, string> headers, string rawBody)
    {
        if (!IsConfigured) return false;

        try
        {
            var fields = ParseFields(rawBody);
            var merchantOid = fields.GetValueOrDefault("merchant_oid", "");
            var status = fields.GetValueOrDefault("status", "");
            var totalAmount = fields.GetValueOrDefault("total_amount", "");
            var hash = fields.GetValueOrDefault("hash", "");
            if (string.IsNullOrWhiteSpace(hash) && headers.TryGetValue("X-PayTR-Hash", out var hdrHash))
                hash = hdrHash;

            if (string.IsNullOrWhiteSpace(hash) || string.IsNullOrWhiteSpace(merchantOid))
                return false;

            var data = $"{merchantOid}{Config.MerchantSalt}{status}{totalAmount}";
            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(Config.MerchantKey));
            var computed = Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(data)));

            return CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(computed),
                Encoding.UTF8.GetBytes(hash.Trim()));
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
            var fields = ParseFields(rawBody);
            var merchantOid = fields.GetValueOrDefault("merchant_oid", "");
            var status = fields.GetValueOrDefault("status", "");
            var totalAmountStr = fields.GetValueOrDefault("total_amount", "0");
            long.TryParse(totalAmountStr, out var totalAmount);

            if (!Guid.TryParse(merchantOid, out var masterOrderId))
            {
                return new PaymentWebhookEventResult(false, ProviderName, merchantOid, "paytr.callback", null, merchantOid, 0, false, "Geçersiz PayTR merchant_oid.");
            }

            var isPaid = string.Equals(status, "success", StringComparison.OrdinalIgnoreCase);
            return new PaymentWebhookEventResult(
                true, ProviderName, $"{merchantOid}:{status}", $"paytr.{status}",
                masterOrderId, merchantOid, totalAmount, isPaid, null);
        }
        catch (Exception ex)
        {
            return new PaymentWebhookEventResult(false, ProviderName, string.Empty, string.Empty, null, null, 0, false, ex.Message);
        }
    }

    private static Dictionary<string, string> ParseFields(string rawBody)
    {
        var trimmed = rawBody.TrimStart();
        if (trimmed.StartsWith('{'))
        {
            var dict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            using var doc = JsonDocument.Parse(rawBody);
            foreach (var prop in doc.RootElement.EnumerateObject())
            {
                dict[prop.Name] = prop.Value.ValueKind == JsonValueKind.String
                    ? prop.Value.GetString() ?? ""
                    : prop.Value.ToString();
            }
            return dict;
        }

        var formDict = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var pair in rawBody.Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var idx = pair.IndexOf('=');
            if (idx <= 0) continue;
            var key = Uri.UnescapeDataString(pair[..idx].Replace('+', ' '));
            var val = Uri.UnescapeDataString(pair[(idx + 1)..].Replace('+', ' '));
            formDict[key] = val;
        }
        return formDict;
    }

    public Task<PaymentRefundResult> RefundAsync(
        PaymentRefundRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!IsConfigured)
        {
            return Task.FromResult(new PaymentRefundResult(
                false, string.Empty, "PayTR API kimlik bilgileri yapılandırılmamış."));
        }

        return Task.FromResult(new PaymentRefundResult(
            false, string.Empty, "PayTR iade çağrısı sandbox anahtarlarıyla henüz doğrulanmadı."));
    }
}

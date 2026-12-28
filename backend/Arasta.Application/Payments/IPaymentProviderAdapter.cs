namespace Arasta.Application.Payments;

public sealed record PaymentInitiationRequest(
    Guid MasterOrderId,
    string OrderNumber,
    long AmountKurus,
    string Currency,
    Guid CustomerUserId,
    string CustomerEmail,
    string CallbackUrl,
    string CorrelationId);

public sealed record PaymentInitiationResult(
    bool Succeeded,
    string Provider,
    string ProviderPaymentId,
    string? RedirectUrl,
    string? ThreeDsHtmlContent,
    string? FailureReason);

public sealed record PaymentVerificationResult(
    bool Succeeded,
    bool IsPaid,
    string Provider,
    string ProviderPaymentId,
    long PaidAmountKurus,
    string Currency,
    string? FailureReason);

public sealed record PaymentWebhookEventResult(
    bool IsValid,
    string Provider,
    string ExternalEventId,
    string EventType,
    Guid? MasterOrderId,
    string? ProviderPaymentId,
    long PaidAmountKurus,
    bool IsPaymentSucceeded,
    string? FailureReason);

public sealed record PaymentRefundRequest(
    Guid MasterOrderId,
    string ProviderPaymentId,
    long RefundAmountKurus,
    string Currency,
    string Reason,
    string CorrelationId);

public sealed record PaymentRefundResult(
    bool Succeeded,
    string ProviderRefundId,
    string? FailureReason);

public interface IPaymentProviderAdapter
{
    string ProviderName { get; }

    Task<PaymentInitiationResult> Initiate3dsPaymentAsync(
        PaymentInitiationRequest request,
        CancellationToken cancellationToken = default);

    Task<PaymentVerificationResult> RetrievePaymentResultAsync(
        string providerPaymentId,
        Guid masterOrderId,
        CancellationToken cancellationToken = default);

    bool VerifyWebhookSignature(
        IReadOnlyDictionary<string, string> headers,
        string rawBody);

    PaymentWebhookEventResult ParseWebhookEvent(string rawBody);

    Task<PaymentRefundResult> RefundAsync(
        PaymentRefundRequest request,
        CancellationToken cancellationToken = default);
}

namespace Arasta.Domain.Commerce;

public sealed class Cart
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid? CustomerUserId { get; set; }
    public string? GuestTokenHash { get; set; }
    public string? DiscountCode { get; set; }
    public string Currency { get; set; } = "TRY";
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset ExpiresAtUtc { get; set; } = DateTimeOffset.UtcNow.AddDays(30);
    public uint RowVersion { get; set; }

    public ICollection<CartItem> Items { get; set; } = new List<CartItem>();
}

public sealed class CartItem
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid CartId { get; init; }
    public Guid ProductId { get; init; }
    public Guid? VariantId { get; init; }
    public Guid StoreId { get; init; }
    public int Quantity { get; set; }
    public string? CustomNote { get; set; }
    public string? CustomOrderDetailsJson { get; set; }
    public DateTimeOffset AddedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public Cart Cart { get; set; } = null!;
}

public sealed class CheckoutIdempotencyRecord
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; init; }
    public string IdempotencyKey { get; init; } = string.Empty;
    public string RequestHash { get; init; } = string.Empty;
    public int ResponseStatusCode { get; set; }
    public string ResponseBodyJson { get; set; } = string.Empty;
    public Guid? MasterOrderId { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
}

public sealed class MasterOrder
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string OrderNumber { get; init; } = string.Empty;
    public Guid CustomerUserId { get; init; }
    public string ShippingAddressJson { get; set; } = "{}";
    public string BillingAddressJson { get; set; } = "{}";
    public string? DiscountCode { get; set; }
    public string Currency { get; set; } = "TRY";
    public long SubtotalKurus { get; set; }
    public long ShippingTotalKurus { get; set; }
    public long DiscountTotalKurus { get; set; }
    public long GrandTotalKurus { get; set; }
    public MasterPaymentStatus PaymentStatus { get; set; } = MasterPaymentStatus.PendingPayment;
    public string PaymentProvider { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? PaidAtUtc { get; set; }
    public uint RowVersion { get; set; }

    public ICollection<SubOrder> SubOrders { get; set; } = new List<SubOrder>();
    public ICollection<PaymentTransaction> PaymentTransactions { get; set; } = new List<PaymentTransaction>();
}

public sealed class SubOrder
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid MasterOrderId { get; init; }
    public string SubOrderNumber { get; init; } = string.Empty;
    public Guid StoreId { get; init; }
    public Guid VendorId { get; init; }
    public SubOrderStatus Status { get; set; } = SubOrderStatus.PendingPayment;
    public long SubtotalKurus { get; set; }
    public long ShippingKurus { get; set; }
    public long DiscountKurus { get; set; }
    public int CommissionRateBps { get; set; }
    public long CommissionKurus { get; set; }
    public long VendorNetKurus { get; set; }
    public long RefundedKurus { get; set; }
    public string? TrackingCode { get; set; }
    public string? CarrierName { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ShippedAtUtc { get; set; }
    public DateTimeOffset? DeliveredAtUtc { get; set; }
    public uint RowVersion { get; set; }

    public MasterOrder MasterOrder { get; set; } = null!;
    public ICollection<OrderItem> Items { get; set; } = new List<OrderItem>();
    public ICollection<AfterSalesRequest> AfterSalesRequests { get; set; } = new List<AfterSalesRequest>();

    public long NetPaidProductAndShippingKurus => Math.Max(0, SubtotalKurus + ShippingKurus - DiscountKurus);
    public long RemainingRefundableKurus => Math.Max(0, NetPaidProductAndShippingKurus - RefundedKurus);
}

public sealed class OrderItem
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid SubOrderId { get; init; }
    public Guid ProductId { get; init; }
    public Guid? VariantId { get; init; }
    public string ProductTitle { get; init; } = string.Empty;
    public string? VariantName { get; init; }
    public string Sku { get; init; } = string.Empty;
    public long UnitPriceKurus { get; init; }
    public int Quantity { get; init; }
    public long LineTotalKurus { get; init; }
    public long DiscountShareKurus { get; set; }
    public int RefundedQuantity { get; set; }
    public string? CustomNote { get; init; }

    public SubOrder SubOrder { get; set; } = null!;
}

public sealed class PaymentTransaction
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid MasterOrderId { get; init; }
    public string Provider { get; init; } = string.Empty;
    public string ProviderPaymentId { get; set; } = string.Empty;
    public long AmountKurus { get; init; }
    public string Currency { get; init; } = "TRY";
    public string Status { get; set; } = "Initiated";
    public string? ThreeDsRedirectUrl { get; set; }
    public string? FailureReason { get; set; }
    public string? RawProviderReference { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? CompletedAtUtc { get; set; }

    public MasterOrder MasterOrder { get; set; } = null!;
}

public sealed class PaymentWebhookEvent
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string Provider { get; init; } = string.Empty;
    public string ExternalEventId { get; init; } = string.Empty;
    public string EventType { get; init; } = string.Empty;
    public string PayloadHash { get; init; } = string.Empty;
    public Guid? MasterOrderId { get; set; }
    public string ProcessedStatus { get; set; } = "Processed";
    public DateTimeOffset ReceivedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ProcessedAtUtc { get; set; }
}

public sealed class AfterSalesRequest
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid MasterOrderId { get; init; }
    public Guid SubOrderId { get; init; }
    public Guid? OrderItemId { get; init; }
    public Guid CustomerUserId { get; init; }
    public AfterSalesType Type { get; init; }
    public AfterSalesStatus Status { get; set; } = AfterSalesStatus.Requested;
    public string Reason { get; set; } = string.Empty;
    public int RequestedQuantity { get; init; }
    public long RequestedRefundKurus { get; init; }
    public long ApprovedRefundKurus { get; set; }
    public string? ResolutionNote { get; set; }
    public Guid? ReviewedByUserId { get; set; }
    public DateTimeOffset? ReviewedAtUtc { get; set; }
    public DateTimeOffset? RefundedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public uint RowVersion { get; set; }

    public SubOrder SubOrder { get; set; } = null!;
}

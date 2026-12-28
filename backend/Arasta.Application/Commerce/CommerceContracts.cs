namespace Arasta.Application.Commerce;

// ============================================================
// CART
// ============================================================

public sealed record AddCartItemRequest(
    Guid ProductId,
    Guid? VariantId,
    int Quantity,
    string? CustomNote = null,
    string? CustomOrderDetailsJson = null);

public sealed record UpdateCartItemRequest(
    int Quantity,
    string? CustomNote = null);

public sealed record ApplyCartCouponRequest(string? DiscountCode);

public sealed record MergeGuestCartRequest(string GuestToken);

public sealed record CartItemDto(
    Guid Id,
    Guid ProductId,
    Guid? VariantId,
    Guid StoreId,
    string ProductTitle,
    string? VariantName,
    string Sku,
    long UnitPriceKurus,
    int Quantity,
    long LineTotalKurus,
    long DiscountShareKurus,
    bool IsEligibleForSale,
    string? WarningMessage,
    string? CustomNote);

public sealed record CartVendorGroupDto(
    Guid StoreId,
    Guid VendorId,
    string StoreName,
    long SubtotalKurus,
    long ShippingKurus,
    long RemainingForFreeShippingKurus,
    long DiscountKurus,
    int CommissionRateBps,
    long CommissionKurus,
    long VendorNetKurus,
    long GroupGrandTotalKurus,
    bool IsEligibleForSale,
    IReadOnlyList<string> Warnings,
    IReadOnlyList<CartItemDto> Items);

public sealed record CartDto(
    Guid CartId,
    string Currency,
    string? AppliedDiscountCode,
    long SubtotalKurus,
    long ShippingTotalKurus,
    long DiscountTotalKurus,
    long GrandTotalKurus,
    bool HasIneligibleItems,
    string? GuestTokenIssued,
    IReadOnlyList<CartVendorGroupDto> VendorGroups);

// ============================================================
// CHECKOUT & ORDERS
// ============================================================

public sealed record CheckoutAddressDto(
    string FullName,
    string Phone,
    string City,
    string District,
    string AddressLine,
    string? PostalCode = null);

public sealed record CheckoutRequest(
    CheckoutAddressDto ShippingAddress,
    CheckoutAddressDto? BillingAddress,
    string? DiscountCode,
    string? PaymentProvider,
    long? ExpectedGrandTotalKurus = null,
    bool AcceptPriceChange = false);

public sealed record CheckoutResponse(
    Guid MasterOrderId,
    string OrderNumber,
    string PaymentStatus,
    string PaymentProvider,
    long GrandTotalKurus,
    string Currency,
    string? ThreeDsRedirectUrl,
    string? ThreeDsHtmlContent,
    string? ProviderPaymentId,
    bool PriceChanged = false,
    long? PreviousExpectedTotalKurus = null);

public sealed record OrderItemDto(
    Guid Id,
    Guid ProductId,
    Guid? VariantId,
    string ProductTitle,
    string? VariantName,
    string Sku,
    long UnitPriceKurus,
    int Quantity,
    long LineTotalKurus,
    long DiscountShareKurus,
    int RefundedQuantity,
    string? CustomNote);

public sealed record SubOrderDto(
    Guid Id,
    Guid MasterOrderId,
    string SubOrderNumber,
    Guid StoreId,
    Guid VendorId,
    string Status,
    long SubtotalKurus,
    long ShippingKurus,
    long DiscountKurus,
    int CommissionRateBps,
    long CommissionKurus,
    long VendorNetKurus,
    long RefundedKurus,
    string? TrackingCode,
    string? CarrierName,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    IReadOnlyList<OrderItemDto> Items);

public sealed record MasterOrderDto(
    Guid Id,
    string OrderNumber,
    Guid CustomerUserId,
    string PaymentStatus,
    string PaymentProvider,
    string? DiscountCode,
    string Currency,
    long SubtotalKurus,
    long ShippingTotalKurus,
    long DiscountTotalKurus,
    long GrandTotalKurus,
    string ShippingAddressJson,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? PaidAtUtc,
    IReadOnlyList<SubOrderDto> SubOrders);

public sealed record TransitionSubOrderRequest(
    string TargetStatus,
    string? TrackingCode = null,
    string? CarrierName = null,
    string? Reason = null,
    uint? ExpectedRowVersion = null);

// ============================================================
// AFTER SALES
// ============================================================

public sealed record CreateAfterSalesRequest(
    Guid SubOrderId,
    Guid? OrderItemId,
    string Type, // "Cancel" | "Return"
    string Reason,
    int RequestedQuantity);

public sealed record ReviewAfterSalesRequest(
    string Action, // "approve" | "reject" | "refund"
    string? ResolutionNote,
    long? OverrideRefundKurus = null);

public sealed record AfterSalesRequestDto(
    Guid Id,
    Guid MasterOrderId,
    Guid SubOrderId,
    Guid? OrderItemId,
    Guid CustomerUserId,
    string Type,
    string Status,
    string Reason,
    int RequestedQuantity,
    long RequestedRefundKurus,
    long ApprovedRefundKurus,
    string? ResolutionNote,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    DateTimeOffset? RefundedAtUtc);

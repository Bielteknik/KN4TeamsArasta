using Arasta.Domain.Commerce;

namespace Arasta.Infrastructure.Payments;

public sealed class CommercePricingOptions
{
    public const string SectionName = "CommercePricing";

    public long FreeShippingThresholdKurus { get; set; } = 350_000;
    public long StandardVendorShippingKurus { get; set; } = 14_500;
    public long HeavyItemThresholdKurus { get; set; } = 1_200_000;
    public long HeavyVendorShippingKurus { get; set; } = 29_000;
    public int CommissionRateBps { get; set; } = 1200;
    public List<CouponOption> Coupons { get; set; } =
    [
        new CouponOption
        {
            Code = "CARSI3",
            DiscountType = "percentage",
            DiscountValue = 5,
            MinCartKurus = 100_000,
            IsActive = true
        }
    ];

    public CartPricingConfig ToDomainConfig() => new(
        FreeShippingThresholdKurus,
        StandardVendorShippingKurus,
        HeavyItemThresholdKurus,
        HeavyVendorShippingKurus,
        CommissionRateBps,
        Coupons.Select(c => new PricingCouponRule(
            c.Code, c.DiscountType, c.DiscountValue, c.MinCartKurus, c.MaxDiscountKurus, c.IsActive)).ToList());
}

public sealed class CouponOption
{
    public string Code { get; set; } = string.Empty;
    public string DiscountType { get; set; } = "percentage";
    public long DiscountValue { get; set; }
    public long MinCartKurus { get; set; }
    public long? MaxDiscountKurus { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class PaymentsOptions
{
    public const string SectionName = "Payments";

    public string DefaultProvider { get; set; } = "demo";
    public IyzicoOptions Iyzico { get; set; } = new();
    public PayTrOptions PayTr { get; set; } = new();
}

public sealed class IyzicoOptions
{
    public string ApiKey { get; set; } = string.Empty;
    public string SecretKey { get; set; } = string.Empty;
    public string BaseUrl { get; set; } = "https://sandbox-api.iyzipay.com";
    public string WebhookSecret { get; set; } = string.Empty;
}

public sealed class PayTrOptions
{
    public string MerchantId { get; set; } = string.Empty;
    public string MerchantKey { get; set; } = string.Empty;
    public string MerchantSalt { get; set; } = string.Empty;
    public string BaseUrl { get; set; } = "https://www.paytr.com";
}

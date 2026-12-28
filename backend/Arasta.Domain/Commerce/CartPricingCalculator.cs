namespace Arasta.Domain.Commerce;

public sealed record PricingCouponRule(
    string Code,
    string DiscountType, // "percentage" | "fixed_kurus"
    long DiscountValue,  // percentage (e.g. 5 for 5%) or fixed kurus
    long MinCartKurus,
    long? MaxDiscountKurus = null,
    bool IsActive = true);

public sealed record CartPricingConfig(
    long FreeShippingThresholdKurus = 350_000,
    long StandardVendorShippingKurus = 14_500,
    long HeavyItemThresholdKurus = 1_200_000,
    long HeavyVendorShippingKurus = 29_000,
    int CommissionRateBps = 1200,
    IReadOnlyList<PricingCouponRule>? Coupons = null);

public sealed record CartPricingLineInput(
    Guid CartItemId,
    Guid ProductId,
    Guid? VariantId,
    Guid StoreId,
    Guid VendorId,
    string StoreName,
    string ProductTitle,
    string? VariantName,
    string Sku,
    long UnitPriceKurus,
    int Quantity,
    int AvailableStock,
    bool TrackInventory,
    bool IsEligibleForSale,
    string? IneligibilityReason);

public sealed record PricedCartLine(
    Guid CartItemId,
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
    string? WarningMessage);

public sealed record PricedVendorGroup(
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
    IReadOnlyList<PricedCartLine> Lines);

public sealed record CartPricingResult(
    string Currency,
    string? AppliedDiscountCode,
    long SubtotalKurus,
    long ShippingTotalKurus,
    long DiscountTotalKurus,
    long GrandTotalKurus,
    bool HasIneligibleItems,
    IReadOnlyList<PricedVendorGroup> VendorGroups);

public static class CartPricingCalculator
{
    /// <summary>
    /// Pure integer Hamilton (largest-remainder) kurus allocator.
    /// Guarantees sum(result) == totalKurus with zero floating-point rounding drift.
    /// </summary>
    public static long[] AllocateProportionalKurus(long totalKurus, IReadOnlyList<long> weights)
    {
        if (weights.Count == 0) return [];
        if (totalKurus < 0)
            throw new ArgumentOutOfRangeException(nameof(totalKurus), "Dağıtılacak kuruş tutarı negatif olamaz.");

        if (totalKurus == 0)
            return new long[weights.Count];

        Int128 weightSum = 0;
        var safeWeights = new long[weights.Count];
        for (var i = 0; i < weights.Count; i++)
        {
            if (weights[i] < 0)
                throw new ArgumentOutOfRangeException(nameof(weights), "Ağırlık değeri negatif olamaz.");
            safeWeights[i] = weights[i];
            weightSum += weights[i];
        }

        if (weightSum == 0)
            return new long[weights.Count];

        var floors = new long[weights.Count];
        var remainders = new Int128[weights.Count];
        long allocated = 0;

        for (var i = 0; i < weights.Count; i++)
        {
            var numerator = (Int128)totalKurus * safeWeights[i];
            var share = (long)(numerator / weightSum);
            floors[i] = share;
            remainders[i] = numerator % weightSum;
            allocated += share;
        }

        var remainingKurus = totalKurus - allocated;
        if (remainingKurus > 0)
        {
            var ranked = Enumerable.Range(0, weights.Count)
                .OrderByDescending(i => remainders[i])
                .ThenByDescending(i => safeWeights[i])
                .ThenBy(i => i)
                .ToArray();

            for (var i = 0; i < ranked.Length && remainingKurus > 0; i++)
            {
                floors[ranked[i]] += 1;
                remainingKurus -= 1;
            }
        }

        return floors;
    }

    public static CartPricingResult Calculate(
        IReadOnlyList<CartPricingLineInput> lines,
        string? discountCode,
        CartPricingConfig? config = null)
    {
        config ??= new CartPricingConfig();
        if (config.CommissionRateBps is < 0 or > 10_000)
            throw new ArgumentOutOfRangeException(nameof(config), "Komisyon oranı 0-10000 bps aralığında olmalıdır.");

        var storeGroupsRaw = lines
            .GroupBy(l => l.StoreId)
            .Select(g =>
            {
                var first = g.First();
                var itemList = g.ToList();
                var warnings = new List<string>();
                long subtotal = 0;
                var hasHeavy = false;
                var groupEligible = true;

                foreach (var item in itemList)
                {
                    if (item.UnitPriceKurus < 0 || item.Quantity <= 0)
                        throw new InvalidOperationException("Sepet kaleminde geçersiz fiyat veya miktar.");

                    checked
                    {
                        subtotal += item.UnitPriceKurus * item.Quantity;
                    }

                    if (item.UnitPriceKurus >= config.HeavyItemThresholdKurus)
                        hasHeavy = true;

                    if (!item.IsEligibleForSale)
                    {
                        groupEligible = false;
                        if (!string.IsNullOrWhiteSpace(item.IneligibilityReason))
                            warnings.Add(item.IneligibilityReason!);
                    }
                    else if (item.TrackInventory && item.AvailableStock < item.Quantity)
                    {
                        groupEligible = false;
                        warnings.Add($"'{item.ProductTitle}' için yeterli stok yok (mevcut: {item.AvailableStock}, istenen: {item.Quantity}).");
                    }
                }

                var baseShipping = hasHeavy ? config.HeavyVendorShippingKurus : config.StandardVendorShippingKurus;
                var shipping = subtotal == 0 || subtotal >= config.FreeShippingThresholdKurus ? 0L : baseShipping;
                var remainingForFree = subtotal >= config.FreeShippingThresholdKurus
                    ? 0L
                    : config.FreeShippingThresholdKurus - subtotal;

                return new
                {
                    first.StoreId,
                    first.VendorId,
                    first.StoreName,
                    Items = itemList,
                    SubtotalKurus = subtotal,
                    ShippingKurus = shipping,
                    RemainingForFree = remainingForFree,
                    IsEligible = groupEligible,
                    Warnings = warnings.Distinct().ToList()
                };
            })
            .ToList();

        long totalSubtotal = 0;
        long totalShipping = 0;
        foreach (var grp in storeGroupsRaw)
        {
            checked
            {
                totalSubtotal += grp.SubtotalKurus;
                totalShipping += grp.ShippingKurus;
            }
        }

        var (appliedCode, rawDiscount) = EvaluateCoupon(discountCode, totalSubtotal, config.Coupons);
        var discountTotal = Math.Min(totalSubtotal, Math.Max(0L, rawDiscount));

        var vendorDiscounts = AllocateProportionalKurus(
            discountTotal,
            storeGroupsRaw.Select(g => g.SubtotalKurus).ToList());

        var pricedGroups = new List<PricedVendorGroup>(storeGroupsRaw.Count);
        for (var i = 0; i < storeGroupsRaw.Count; i++)
        {
            var grp = storeGroupsRaw[i];
            var groupDiscount = vendorDiscounts[i];
            var itemDiscounts = AllocateProportionalKurus(
                groupDiscount,
                grp.Items.Select(it => it.UnitPriceKurus * it.Quantity).ToList());

            var pricedLines = new List<PricedCartLine>(grp.Items.Count);
            for (var j = 0; j < grp.Items.Count; j++)
            {
                var it = grp.Items[j];
                string? lineWarn = null;
                if (!it.IsEligibleForSale)
                    lineWarn = it.IneligibilityReason ?? "Ürün şu anda satışa kapalı.";
                else if (it.TrackInventory && it.AvailableStock < it.Quantity)
                    lineWarn = $"Stok yetersiz (mevcut: {it.AvailableStock}).";

                pricedLines.Add(new PricedCartLine(
                    it.CartItemId,
                    it.ProductId,
                    it.VariantId,
                    it.StoreId,
                    it.ProductTitle,
                    it.VariantName,
                    it.Sku,
                    it.UnitPriceKurus,
                    it.Quantity,
                    it.UnitPriceKurus * it.Quantity,
                    itemDiscounts[j],
                    it.IsEligibleForSale && (!it.TrackInventory || it.AvailableStock >= it.Quantity),
                    lineWarn));
            }

            var netProductRevenue = Math.Max(0L, grp.SubtotalKurus - groupDiscount);
            var commissionKurus = (netProductRevenue * config.CommissionRateBps + 5_000L) / 10_000L;
            var vendorNetKurus = Math.Max(0L, netProductRevenue - commissionKurus);
            var groupGrandTotal = Math.Max(0L, netProductRevenue + grp.ShippingKurus);

            pricedGroups.Add(new PricedVendorGroup(
                grp.StoreId,
                grp.VendorId,
                grp.StoreName,
                grp.SubtotalKurus,
                grp.ShippingKurus,
                grp.RemainingForFree,
                groupDiscount,
                config.CommissionRateBps,
                commissionKurus,
                vendorNetKurus,
                groupGrandTotal,
                grp.IsEligible,
                grp.Warnings,
                pricedLines));
        }

        var grandTotal = Math.Max(0L, totalSubtotal - discountTotal + totalShipping);
        var hasIneligible = pricedGroups.Any(g => !g.IsEligibleForSale);

        return new CartPricingResult(
            "TRY",
            appliedCode,
            totalSubtotal,
            totalShipping,
            discountTotal,
            grandTotal,
            hasIneligible,
            pricedGroups);
    }

    private static (string? Code, long DiscountKurus) EvaluateCoupon(
        string? rawCode,
        long subtotalKurus,
        IReadOnlyList<PricingCouponRule>? coupons)
    {
        if (string.IsNullOrWhiteSpace(rawCode) || coupons is null || coupons.Count == 0 || subtotalKurus <= 0)
            return (null, 0L);

        var normalized = rawCode.Trim().ToUpperInvariant();
        var rule = coupons.FirstOrDefault(c =>
            c.IsActive && string.Equals(c.Code.Trim(), normalized, StringComparison.OrdinalIgnoreCase));

        if (rule is null || subtotalKurus < rule.MinCartKurus)
            return (null, 0L);

        long discount = rule.DiscountType.Equals("fixed_kurus", StringComparison.OrdinalIgnoreCase)
            ? rule.DiscountValue
            : (subtotalKurus * rule.DiscountValue + 50L) / 100L;

        if (rule.MaxDiscountKurus is { } maxCap && maxCap >= 0)
            discount = Math.Min(discount, maxCap);

        return (rule.Code.ToUpperInvariant(), Math.Min(subtotalKurus, Math.Max(0L, discount)));
    }
}

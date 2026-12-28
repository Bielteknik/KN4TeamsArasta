using Arasta.Application.Commerce;
using Arasta.Domain.Catalog;
using Arasta.Domain.Commerce;
using Arasta.Infrastructure.Payments;
using Arasta.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Arasta.Infrastructure.Commerce;

public sealed class CartPricingLoader(
    ArastaDbContext dbContext,
    IOptions<CommercePricingOptions> pricingOptions)
{
    public async Task<(CartPricingResult Pricing, Dictionary<Guid, ProductStock?> StockByCartItemId)> BuildPricingAsync(
        Cart cart,
        string? overrideDiscountCode = null,
        CancellationToken cancellationToken = default)
    {
        var items = cart.Items.OrderBy(i => i.AddedAtUtc).ToList();
        if (items.Count == 0)
        {
            var empty = CartPricingCalculator.Calculate(
                [],
                overrideDiscountCode ?? cart.DiscountCode,
                pricingOptions.Value.ToDomainConfig());
            return (empty, new Dictionary<Guid, ProductStock?>());
        }

        var productIds = items.Select(i => i.ProductId).Distinct().ToList();
        var products = await dbContext.Products
            .Include(p => p.Store).ThenInclude(s => s.Vendor)
            .Include(p => p.Variants)
            .Include(p => p.Stocks)
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, cancellationToken);

        var inputs = new List<CartPricingLineInput>(items.Count);
        var stockLookup = new Dictionary<Guid, ProductStock?>();

        foreach (var item in items)
        {
            if (!products.TryGetValue(item.ProductId, out var product))
            {
                stockLookup[item.Id] = null;
                inputs.Add(new CartPricingLineInput(
                    item.Id, item.ProductId, item.VariantId, item.StoreId, Guid.Empty,
                    "Bilinmeyen Mağaza", "Ürün artık mevcut değil", null, string.Empty,
                    0, item.Quantity, 0, true, false, "Ürün katalogdan kaldırılmış."));
                continue;
            }

            ProductVariant? variant = null;
            if (item.VariantId is { } vid)
            {
                variant = product.Variants.FirstOrDefault(v => v.Id == vid);
            }

            var stockRecord = product.Stocks.FirstOrDefault(s => s.VariantId == item.VariantId);
            stockLookup[item.Id] = stockRecord;

            var basePrice = product.DiscountedPriceKurus is { } disc && disc > 0 && disc < product.PriceKurus
                ? disc
                : product.PriceKurus;
            var unitPrice = Math.Max(1L, basePrice + (variant?.PriceDeltaKurus ?? 0L));
            var sku = variant?.Sku ?? $"PRD-{product.Id.ToString("N")[..8].ToUpperInvariant()}";

            var storeEligible = product.Store.IsEligibleForSale(product.Store.Vendor.IsSuspended);
            var productEligible = product.IsPublished && product.ModerationStatus == ModerationStatus.Published;
            var variantEligible = item.VariantId is null || (variant is not null && variant.IsActive);

            string? reason = null;
            if (!storeEligible)
                reason = $"'{product.Store.StoreName}' mağazası şu anda satışa kapalı.";
            else if (!productEligible)
                reason = $"'{product.Title}' ürünü şu anda satışa kapalı.";
            else if (!variantEligible)
                reason = $"'{product.Title}' için seçilen varyant artık aktif değil.";

            var trackInventory = product.StockPolicy == StockPolicy.TrackInventory;
            var availableStock = stockRecord?.QuantityOnHand ?? 0;

            inputs.Add(new CartPricingLineInput(
                item.Id,
                product.Id,
                item.VariantId,
                product.StoreId,
                product.VendorId,
                product.Store.StoreName,
                product.Title,
                variant?.Name,
                sku,
                unitPrice,
                item.Quantity,
                availableStock,
                trackInventory,
                storeEligible && productEligible && variantEligible,
                reason));
        }

        var pricing = CartPricingCalculator.Calculate(
            inputs,
            overrideDiscountCode ?? cart.DiscountCode,
            pricingOptions.Value.ToDomainConfig());

        return (pricing, stockLookup);
    }

    public static CartDto MapDto(Guid cartId, CartPricingResult pricing, string? guestTokenIssued = null)
        => new(
            cartId,
            pricing.Currency,
            pricing.AppliedDiscountCode,
            pricing.SubtotalKurus,
            pricing.ShippingTotalKurus,
            pricing.DiscountTotalKurus,
            pricing.GrandTotalKurus,
            pricing.HasIneligibleItems,
            guestTokenIssued,
            pricing.VendorGroups.Select(g => new CartVendorGroupDto(
                g.StoreId,
                g.VendorId,
                g.StoreName,
                g.SubtotalKurus,
                g.ShippingKurus,
                g.RemainingForFreeShippingKurus,
                g.DiscountKurus,
                g.CommissionRateBps,
                g.CommissionKurus,
                g.VendorNetKurus,
                g.GroupGrandTotalKurus,
                g.IsEligibleForSale,
                g.Warnings,
                g.Lines.Select(l => new CartItemDto(
                    l.CartItemId,
                    l.ProductId,
                    l.VariantId,
                    l.StoreId,
                    l.ProductTitle,
                    l.VariantName,
                    l.Sku,
                    l.UnitPriceKurus,
                    l.Quantity,
                    l.LineTotalKurus,
                    l.DiscountShareKurus,
                    l.IsEligibleForSale,
                    l.WarningMessage,
                    null)).ToList())).ToList());
}

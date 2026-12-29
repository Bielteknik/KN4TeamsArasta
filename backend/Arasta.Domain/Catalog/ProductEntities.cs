namespace Arasta.Domain.Catalog;

public sealed class Product
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid StoreId { get; init; }
    public Guid VendorId { get; init; }
    public Guid CategoryId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string ShortDescription { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string SubCraft { get; set; } = string.Empty;
    public string Material { get; set; } = string.Empty;
    public string Dimensions { get; set; } = string.Empty;
    public string ProductionTime { get; set; } = string.Empty;
    public ProductionType ProductionType { get; set; } = ProductionType.ReadyToShip;
    public DeliverySpeed DeliverySpeed { get; set; } = DeliverySpeed.Fast;
    public int DeliveryDays { get; set; } = 3;
    public StockPolicy StockPolicy { get; set; } = StockPolicy.TrackInventory;
    public long PriceKurus { get; set; }
    public long? DiscountedPriceKurus { get; set; }
    public string Currency { get; set; } = "TRY";
    public ModerationStatus ModerationStatus { get; set; } = ModerationStatus.Draft;
    public bool IsPublished { get; set; }
    public string? RejectionReason { get; set; }
    public Guid? ReviewedByUserId { get; set; }
    public DateTimeOffset? ReviewedAtUtc { get; set; }
    public string? SeoTitle { get; set; }
    public string? SeoDescription { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? DeletedAtUtc { get; set; }
    public uint RowVersion { get; set; }

    public Store Store { get; set; } = null!;
    public Vendor Vendor { get; set; } = null!;
    public Category Category { get; set; } = null!;
    public ICollection<ProductVariant> Variants { get; set; } = new List<ProductVariant>();
    public ICollection<ProductImage> Images { get; set; } = new List<ProductImage>();
    public ICollection<ProductStock> Stocks { get; set; } = new List<ProductStock>();
    public ICollection<ProductModerationRecord> ModerationHistory { get; set; } = new List<ProductModerationRecord>();

    /// <summary>
    /// Critical changes on an approved/published product require re-moderation.
    /// </summary>
    public bool RequiresReModeration(string newTitle, long newPriceKurus, Guid newCategoryId, string newDescription)
    {
        if (ModerationStatus is not (ModerationStatus.Approved or ModerationStatus.Published))
            return false;

        return !string.Equals(Title, newTitle, StringComparison.Ordinal)
               || PriceKurus != newPriceKurus
               || CategoryId != newCategoryId
               || !string.Equals(Description, newDescription, StringComparison.Ordinal);
    }
}

public sealed class ProductVariant
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ProductId { get; init; }
    public string Name { get; set; } = string.Empty;
    public string Sku { get; set; } = string.Empty;
    public long PriceDeltaKurus { get; set; }
    public string OptionsJson { get; set; } = "{}";
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? DeletedAtUtc { get; set; }

    public Product Product { get; set; } = null!;
    public ProductStock? Stock { get; set; }
}

public sealed class ProductStock
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ProductId { get; init; }
    public Guid? VariantId { get; init; }
    public int QuantityOnHand { get; private set; }
    public int ReservedQuantity { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; } = DateTimeOffset.UtcNow;
    public uint RowVersion { get; set; }

    public Product Product { get; set; } = null!;
    public ProductVariant? Variant { get; set; }
    public ICollection<StockMovement> Movements { get; set; } = new List<StockMovement>();

    private ProductStock() { }

    public static ProductStock Create(Guid productId, Guid? variantId, int initialQuantity)
    {
        if (initialQuantity < 0)
            throw new InvalidOperationException("Stok miktarı negatif olamaz.");

        return new ProductStock
        {
            Id = Guid.NewGuid(),
            ProductId = productId,
            VariantId = variantId,
            QuantityOnHand = initialQuantity,
            ReservedQuantity = 0,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
    }

    public StockMovement Adjust(int delta, string reason, Guid actorUserId, string correlationId)
    {
        var next = QuantityOnHand + delta;
        if (next < 0)
        {
            throw new InvalidOperationException(
                $"Yetersiz stok: mevcut {QuantityOnHand}, talep edilen değişim {delta}.");
        }

        QuantityOnHand = next;
        UpdatedAtUtc = DateTimeOffset.UtcNow;

        return new StockMovement
        {
            Id = Guid.NewGuid(),
            ProductStockId = Id,
            Delta = delta,
            QuantityAfter = next,
            Reason = reason,
            ActorUserId = actorUserId,
            CorrelationId = correlationId,
            OccurredAtUtc = DateTimeOffset.UtcNow
        };
    }
}

public sealed class StockMovement
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ProductStockId { get; init; }
    public int Delta { get; init; }
    public int QuantityAfter { get; init; }
    public string Reason { get; init; } = string.Empty;
    public Guid ActorUserId { get; init; }
    public string CorrelationId { get; init; } = string.Empty;
    public DateTimeOffset OccurredAtUtc { get; init; } = DateTimeOffset.UtcNow;
}

public sealed class ProductImage
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ProductId { get; init; }
    public Guid? MediaAssetId { get; set; }
    public string ObjectKey { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string AltText { get; set; } = string.Empty;
    public string ImageType { get; set; } = "Ana Görünüm";
    public int DisplayOrder { get; set; }
    public bool IsPrimary { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public Product Product { get; set; } = null!;
}

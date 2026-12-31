namespace Arasta.Domain.Catalog;

public sealed class Category
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid? ParentCategoryId { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Subtitle { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string ImageUrl { get; set; } = string.Empty;
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsArchived { get; set; }
    public string? SeoTitle { get; set; }
    public string? SeoDescription { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? DeletedAtUtc { get; set; }
    public uint RowVersion { get; set; }

    public Category? ParentCategory { get; set; }
    public ICollection<Category> Children { get; set; } = new List<Category>();
    public ICollection<Product> Products { get; set; } = new List<Product>();
}

public sealed class Vendor
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid UserId { get; init; }
    public string DisplayName { get; set; } = string.Empty;
    public string Bio { get; set; } = string.Empty;
    public string ContactEmail { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string City { get; set; } = string.Empty;
    public string TaxNumberMasked { get; set; } = string.Empty;
    public bool IsVerified { get; set; }
    public bool IsSuspended { get; set; }
    public string? SuspensionReason { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? DeletedAtUtc { get; set; }

    public ICollection<Store> Stores { get; set; } = new List<Store>();
}

public sealed class Store
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid VendorId { get; init; }
    public Guid PrimaryCategoryId { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Monogram { get; set; } = string.Empty;
    public string StoreName { get; set; } = string.Empty;
    public string ArtisanName { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public int YearsOfCraft { get; set; }
    public string Specialty { get; set; } = string.Empty;
    public string ShortDescription { get; set; } = string.Empty;
    public string Story { get; set; } = string.Empty;
    public string Manifesto { get; set; } = string.Empty;
    public string Quote { get; set; } = string.Empty;
    public string LogoUrl { get; set; } = string.Empty;
    public Guid? LogoMediaAssetId { get; set; }
    public string CoverImageUrl { get; set; } = string.Empty;
    public Guid? CoverMediaAssetId { get; set; }
    public string GalleryImagesJson { get; set; } = "[]";
    public string ContactEmail { get; set; } = string.Empty;
    public string? SupportPhone { get; set; }
    public string? SupportEmail { get; set; }
    public string? StoreAddress { get; set; }
    public string? ShippingPolicy { get; set; }
    public string? InstagramHandle { get; set; }
    public string? WebsiteUrl { get; set; }
    public string SocialLinksJson { get; set; } = "{}";
    public string? SeoTitle { get; set; }
    public string? SeoDescription { get; set; }
    public StoreOperatingStatus OperatingStatus { get; set; } = StoreOperatingStatus.Open;
    public ModerationStatus ModerationStatus { get; set; } = ModerationStatus.PendingReview;
    public bool IsPublished { get; set; }
    public string? RejectionReason { get; set; }
    public Guid? ReviewedByUserId { get; set; }
    public DateTimeOffset? ReviewedAtUtc { get; set; }
    public int FollowerCount { get; set; }
    public int CompletedOrders { get; set; }
    public int? DailyProductionCapacity { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? DeletedAtUtc { get; set; }
    public uint RowVersion { get; set; }

    public Vendor Vendor { get; set; } = null!;
    public Category PrimaryCategory { get; set; } = null!;
    public ICollection<Product> Products { get; set; } = new List<Product>();
    public ICollection<StoreModerationRecord> ModerationHistory { get; set; } = new List<StoreModerationRecord>();

    public bool IsEligibleForSale(bool vendorSuspended)
        => !vendorSuspended
           && IsPublished
           && ModerationStatus is ModerationStatus.Approved or ModerationStatus.Published
           && OperatingStatus != StoreOperatingStatus.Closed;
}

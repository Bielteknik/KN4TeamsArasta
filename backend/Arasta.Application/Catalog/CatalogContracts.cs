namespace Arasta.Application.Catalog;

// ============================================================
// CATEGORIES
// ============================================================

public sealed record CategoryDto(
    Guid Id,
    Guid? ParentCategoryId,
    string Slug,
    string Name,
    string Subtitle,
    string Description,
    string ImageUrl,
    int DisplayOrder,
    bool IsActive,
    bool IsArchived,
    int ProductCount,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    string? SeoTitle = null,
    string? SeoDescription = null);

public sealed record CategoryTreeNodeDto(
    Guid Id,
    Guid? ParentCategoryId,
    string Slug,
    string Name,
    string Subtitle,
    int DisplayOrder,
    bool IsActive,
    int ProductCount,
    IReadOnlyList<CategoryTreeNodeDto> Children);

public sealed record CreateCategoryRequest(
    Guid? ParentCategoryId,
    string Name,
    string? Slug,
    string? Subtitle,
    string? Description,
    string? ImageUrl,
    int DisplayOrder = 0,
    bool IsActive = true,
    string? SeoTitle = null,
    string? SeoDescription = null);

public sealed record UpdateCategoryRequest(
    Guid? ParentCategoryId,
    string Name,
    string? Slug,
    string? Subtitle,
    string? Description,
    string? ImageUrl,
    int DisplayOrder,
    bool IsActive,
    bool IsArchived,
    string? SeoTitle = null,
    string? SeoDescription = null);

// ============================================================
// VENDORS & STORES
// ============================================================

public sealed record VendorDto(
    Guid Id,
    Guid UserId,
    string DisplayName,
    string Bio,
    string ContactEmail,
    string? Phone,
    string City,
    string TaxNumberMasked,
    bool IsVerified,
    bool IsSuspended,
    DateTimeOffset CreatedAtUtc);

public sealed record UpsertVendorRequest(
    string DisplayName,
    string? Bio,
    string ContactEmail,
    string? Phone,
    string City,
    string? TaxNumberMasked);

public sealed record StoreDto(
    Guid Id,
    Guid VendorId,
    Guid PrimaryCategoryId,
    string Slug,
    string Monogram,
    string StoreName,
    string ArtisanName,
    string Title,
    string City,
    int YearsOfCraft,
    string Specialty,
    string ShortDescription,
    string Story,
    string Manifesto,
    string Quote,
    string LogoUrl,
    string CoverImageUrl,
    string ContactEmail,
    string? InstagramHandle,
    string? WebsiteUrl,
    string OperatingStatus,
    string ModerationStatus,
    bool IsPublished,
    string? RejectionReason,
    int FollowerCount,
    int CompletedOrders,
    int? DailyProductionCapacity,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    Guid? LogoMediaAssetId = null,
    Guid? CoverMediaAssetId = null,
    string GalleryImagesJson = "[]",
    string? SupportPhone = null,
    string? SupportEmail = null,
    string? StoreAddress = null,
    string? ShippingPolicy = null,
    string SocialLinksJson = "{}",
    string? SeoTitle = null,
    string? SeoDescription = null);

public sealed record CreateStoreRequest(
    Guid PrimaryCategoryId,
    string StoreName,
    string? Slug,
    string? Monogram,
    string ArtisanName,
    string Title,
    string City,
    int YearsOfCraft,
    string Specialty,
    string ShortDescription,
    string? Story,
    string? Manifesto,
    string? Quote,
    string? LogoUrl,
    string? CoverImageUrl,
    string ContactEmail,
    string? InstagramHandle,
    string? WebsiteUrl,
    int? DailyProductionCapacity);

public sealed record UpdateStoreRequest(
    Guid PrimaryCategoryId,
    string StoreName,
    string ArtisanName,
    string Title,
    string City,
    int YearsOfCraft,
    string Specialty,
    string ShortDescription,
    string? Story,
    string? Manifesto,
    string? Quote,
    string? LogoUrl,
    string? CoverImageUrl,
    string ContactEmail,
    string? InstagramHandle,
    string? WebsiteUrl,
    string OperatingStatus,
    int? DailyProductionCapacity,
    Guid? LogoMediaAssetId = null,
    Guid? CoverMediaAssetId = null,
    string? GalleryImagesJson = null,
    string? SupportPhone = null,
    string? SupportEmail = null,
    string? StoreAddress = null,
    string? ShippingPolicy = null,
    string? SocialLinksJson = null,
    string? SeoTitle = null,
    string? SeoDescription = null);

// ============================================================
// PRODUCTS, VARIANTS, STOCK & IMAGES
// ============================================================

public sealed record ProductImageDto(
    Guid Id,
    string ObjectKey,
    string Url,
    string AltText,
    string ImageType,
    int DisplayOrder,
    bool IsPrimary,
    Guid? MediaAssetId = null);

public sealed record ProductImageSyncItem(
    Guid? MediaAssetId,
    string? Url,
    string? AltText,
    string? ImageType,
    int DisplayOrder,
    bool IsPrimary);

public sealed record SyncProductImagesRequest(
    IReadOnlyList<ProductImageSyncItem> Images);

public sealed record ProductVariantDto(
    Guid Id,
    Guid ProductId,
    string Name,
    string Sku,
    long PriceDeltaKurus,
    string OptionsJson,
    bool IsActive,
    int QuantityOnHand);

public sealed record ProductDto(
    Guid Id,
    Guid StoreId,
    string StoreName,
    Guid VendorId,
    Guid CategoryId,
    string CategorySlug,
    string CategoryName,
    string Title,
    string Slug,
    string ShortDescription,
    string Description,
    string SubCraft,
    string Material,
    string Dimensions,
    string ProductionTime,
    string ProductionType,
    string DeliverySpeed,
    int DeliveryDays,
    string StockPolicy,
    long PriceKurus,
    long? DiscountedPriceKurus,
    string Currency,
    string ModerationStatus,
    bool IsPublished,
    string? RejectionReason,
    string? SeoTitle,
    string? SeoDescription,
    int TotalAvailableStock,
    IReadOnlyList<ProductImageDto> Images,
    IReadOnlyList<ProductVariantDto> Variants,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record CreateProductRequest(
    Guid StoreId,
    Guid CategoryId,
    string Title,
    string? Slug,
    string ShortDescription,
    string Description,
    string SubCraft,
    string Material,
    string Dimensions,
    string ProductionTime,
    string ProductionType,
    string DeliverySpeed,
    int DeliveryDays,
    string StockPolicy,
    long PriceKurus,
    long? DiscountedPriceKurus,
    int InitialStock,
    string? SeoTitle,
    string? SeoDescription);

public sealed record UpdateProductRequest(
    Guid CategoryId,
    string Title,
    string ShortDescription,
    string Description,
    string SubCraft,
    string Material,
    string Dimensions,
    string ProductionTime,
    string ProductionType,
    string DeliverySpeed,
    int DeliveryDays,
    string StockPolicy,
    long PriceKurus,
    long? DiscountedPriceKurus,
    string? SeoTitle,
    string? SeoDescription);

public sealed record CreateProductVariantRequest(
    string Name,
    string Sku,
    long PriceDeltaKurus,
    string? OptionsJson,
    int InitialStock,
    bool IsActive = true);

public sealed record UpdateProductVariantRequest(
    string Name,
    long PriceDeltaKurus,
    string? OptionsJson,
    bool IsActive);

public sealed record AdjustStockRequest(
    Guid? VariantId,
    int Delta,
    string Reason,
    uint? ExpectedRowVersion = null);

public sealed record RegisterProductImageRequest(
    string FileName,
    string ContentType,
    long SizeBytes,
    string? AltText,
    string? ImageType,
    int DisplayOrder,
    bool IsPrimary);

// ============================================================
// COLLECTIONS
// ============================================================

public sealed record CollectionProductItemDto(
    Guid ProductId,
    string Title,
    string Slug,
    long PriceKurus,
    int SortOrder);

public sealed record CollectionDto(
    Guid Id,
    Guid? StoreId,
    string Slug,
    string Title,
    string Subtitle,
    string CuratorNote,
    string CoverImageUrl,
    string Season,
    bool IsEditorPick,
    bool IsFeaturedHome,
    int DisplayOrder,
    bool IsActive,
    bool IsPublished,
    IReadOnlyList<CollectionProductItemDto> Products,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    Guid? CoverMediaAssetId = null,
    string CardImageUrl = "",
    Guid? CardMediaAssetId = null,
    string CoverAltText = "");

public sealed record CreateCollectionRequest(
    Guid? StoreId,
    string Title,
    string? Slug,
    string? Subtitle,
    string? CuratorNote,
    string? CoverImageUrl,
    string? Season,
    bool IsEditorPick,
    bool IsFeaturedHome,
    int DisplayOrder,
    bool IsActive = true,
    bool IsPublished = false,
    Guid? CoverMediaAssetId = null,
    string? CardImageUrl = null,
    Guid? CardMediaAssetId = null,
    string? CoverAltText = null);

public sealed record UpdateCollectionRequest(
    string Title,
    string? Subtitle,
    string? CuratorNote,
    string? CoverImageUrl,
    string? Season,
    bool IsEditorPick,
    bool IsFeaturedHome,
    int DisplayOrder,
    bool IsActive,
    bool IsPublished,
    Guid? CoverMediaAssetId = null,
    string? CardImageUrl = null,
    Guid? CardMediaAssetId = null,
    string? CoverAltText = null);

public sealed record CollectionProductOrderRequest(
    Guid ProductId,
    int SortOrder);

// ============================================================
// MODERATION
// ============================================================

public sealed record ModerationActionRequest(
    string Action,
    string Reason);

public sealed record ModerationRecordDto(
    Guid Id,
    Guid TargetId,
    string PreviousStatus,
    string NewStatus,
    string Reason,
    Guid ReviewerUserId,
    string ReviewerName,
    string CorrelationId,
    DateTimeOffset OccurredAtUtc);

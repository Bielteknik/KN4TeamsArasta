namespace Arasta.Domain.Catalog;

public sealed class Collection
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid? StoreId { get; set; }
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Subtitle { get; set; } = string.Empty;
    public string CuratorNote { get; set; } = string.Empty;
    public string CoverImageUrl { get; set; } = string.Empty;
    public Guid? CoverMediaAssetId { get; set; }
    public string CardImageUrl { get; set; } = string.Empty;
    public Guid? CardMediaAssetId { get; set; }
    public string CoverAltText { get; set; } = string.Empty;
    public string Season { get; set; } = string.Empty;
    public bool IsEditorPick { get; set; }
    public bool IsFeaturedHome { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsPublished { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? DeletedAtUtc { get; set; }

    public Store? Store { get; set; }
    public ICollection<CollectionProduct> CollectionProducts { get; set; } = new List<CollectionProduct>();
}

public sealed class CollectionProduct
{
    public Guid CollectionId { get; init; }
    public Guid ProductId { get; init; }
    public int SortOrder { get; set; }
    public DateTimeOffset AddedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public Collection Collection { get; set; } = null!;
    public Product Product { get; set; } = null!;
}

public sealed class ProductModerationRecord
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ProductId { get; init; }
    public ModerationStatus PreviousStatus { get; init; }
    public ModerationStatus NewStatus { get; init; }
    public string Reason { get; init; } = string.Empty;
    public Guid ReviewerUserId { get; init; }
    public string ReviewerName { get; init; } = string.Empty;
    public string CorrelationId { get; init; } = string.Empty;
    public DateTimeOffset OccurredAtUtc { get; init; } = DateTimeOffset.UtcNow;
}

public sealed class StoreModerationRecord
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid StoreId { get; init; }
    public ModerationStatus PreviousStatus { get; init; }
    public ModerationStatus NewStatus { get; init; }
    public string Reason { get; init; } = string.Empty;
    public Guid ReviewerUserId { get; init; }
    public string ReviewerName { get; init; } = string.Empty;
    public string CorrelationId { get; init; } = string.Empty;
    public DateTimeOffset OccurredAtUtc { get; init; } = DateTimeOffset.UtcNow;
}

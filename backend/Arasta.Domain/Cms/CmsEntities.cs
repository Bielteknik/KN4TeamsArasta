namespace Arasta.Domain.Cms;

public sealed class ContentItem
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public CmsContentType ContentType { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public CmsContentStatus Status { get; set; } = CmsContentStatus.Draft;
    public string? CoverImageId { get; set; }
    public string? Category { get; set; }
    public string TagsJson { get; set; } = "[]";
    public string MetadataJson { get; set; } = "{}";
    public int CurrentRevisionNumber { get; set; } = 1;
    public Guid? PublishedRevisionId { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public Guid CreatedBy { get; init; }
    public Guid UpdatedBy { get; set; }
    public DateTimeOffset? PublishedAtUtc { get; set; }
    public DateTimeOffset? ScheduledAtUtc { get; set; }
    public uint RowVersion { get; set; }

    public ICollection<ContentRevision> Revisions { get; set; } = new List<ContentRevision>();
    public ICollection<ContentPublication> Publications { get; set; } = new List<ContentPublication>();
}

public sealed class ContentRevision
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ContentItemId { get; init; }
    public int RevisionNumber { get; init; }
    public string Title { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public string? CoverImageId { get; set; }
    public string MetadataJson { get; set; } = "{}";
    public CmsContentStatus StatusAtRevision { get; set; }
    public string ChangeNote { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public Guid CreatedBy { get; init; }
    public string CreatedByName { get; init; } = string.Empty;

    public ContentItem ContentItem { get; set; } = null!;
}

public sealed class ContentPublication
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid ContentItemId { get; init; }
    public Guid RevisionId { get; init; }
    public string Action { get; init; } = string.Empty;
    public DateTimeOffset? ScheduledAtUtc { get; set; }
    public DateTimeOffset? PublishedAtUtc { get; set; }
    public Guid ActorUserId { get; init; }
    public string ActorName { get; init; } = string.Empty;
    public string Note { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public ContentItem ContentItem { get; set; } = null!;
    public ContentRevision Revision { get; set; } = null!;
}

public sealed class ContentPage
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public CmsContentStatus Status { get; set; } = CmsContentStatus.Draft;
    public Guid? ContentItemId { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public Guid CreatedBy { get; init; }
    public Guid UpdatedBy { get; set; }
    public DateTimeOffset? PublishedAtUtc { get; set; }
    public DateTimeOffset? ScheduledAtUtc { get; set; }
    public uint RowVersion { get; set; }

    public ContentItem? ContentItem { get; set; }
    public ICollection<ContentSection> Sections { get; set; } = new List<ContentSection>();
}

public sealed class ContentSection
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid PageId { get; init; }
    public CmsSectionType SectionType { get; set; }
    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public string SettingsJson { get; set; } = "{}";
    public string ContentDataJson { get; set; } = "{}";
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    public ContentPage Page { get; set; } = null!;
}

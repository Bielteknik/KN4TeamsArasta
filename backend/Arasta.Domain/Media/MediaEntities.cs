namespace Arasta.Domain.Media;

public sealed class MediaFolder
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid? ParentFolderId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public Guid CreatedBy { get; init; }

    public MediaFolder? ParentFolder { get; set; }
    public ICollection<MediaFolder> Children { get; set; } = new List<MediaFolder>();
    public ICollection<MediaAsset> Assets { get; set; } = new List<MediaAsset>();
}

public sealed class MediaAsset
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid? FolderId { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string OriginalFileName { get; set; } = string.Empty;
    public string StorageProvider { get; set; } = string.Empty;
    public string StorageKey { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long FileSize { get; set; }
    public int? Width { get; set; }
    public int? Height { get; set; }
    public string Format { get; set; } = string.Empty;
    public string Checksum { get; set; } = string.Empty;
    public string AltText { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public MediaAssetStatus Status { get; set; } = MediaAssetStatus.Pending;
    public string? ProcessingError { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public Guid CreatedBy { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ArchivedAtUtc { get; set; }
    public uint RowVersion { get; set; }

    public MediaFolder? Folder { get; set; }
    public ICollection<MediaVariant> Variants { get; set; } = new List<MediaVariant>();
    public ICollection<MediaUsage> Usages { get; set; } = new List<MediaUsage>();
    public ICollection<MediaUploadSession> UploadSessions { get; set; } = new List<MediaUploadSession>();
}

public sealed class MediaVariant
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid MediaAssetId { get; init; }
    public MediaVariantKind VariantKind { get; set; }
    public string StorageKey { get; set; } = string.Empty;
    public string Format { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public int Width { get; set; }
    public int Height { get; set; }
    public long FileSize { get; set; }
    public bool IsGenerated { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public MediaAsset MediaAsset { get; set; } = null!;
}

public sealed class MediaUsage
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid MediaAssetId { get; init; }
    public MediaUsageTargetType TargetType { get; set; }
    public Guid TargetId { get; init; }
    public string FieldName { get; set; } = string.Empty;
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;

    public MediaAsset MediaAsset { get; set; } = null!;
}

public sealed class MediaUploadSession
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public Guid MediaAssetId { get; init; }
    public string StorageProvider { get; set; } = string.Empty;
    public string StorageKey { get; set; } = string.Empty;
    public string ExpectedContentType { get; set; } = string.Empty;
    public long ExpectedFileSize { get; set; }
    public string UploadUrl { get; set; } = string.Empty;
    public DateTimeOffset ExpiresAtUtc { get; set; }
    public bool IsCompleted { get; set; }
    public DateTimeOffset? CompletedAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; } = DateTimeOffset.UtcNow;
    public Guid CreatedBy { get; init; }

    public MediaAsset MediaAsset { get; set; } = null!;
}

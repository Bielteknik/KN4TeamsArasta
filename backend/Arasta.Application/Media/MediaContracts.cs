using Arasta.Domain.Media;

namespace Arasta.Application.Media;

public sealed record MediaVariantDto(
    Guid Id,
    string VariantKind,
    string StorageKey,
    string Format,
    string ContentType,
    int Width,
    int Height,
    long FileSize,
    bool IsGenerated,
    string? DownloadUrl);

public sealed record MediaUsageDto(
    Guid Id,
    string TargetType,
    Guid TargetId,
    string FieldName,
    DateTimeOffset CreatedAtUtc);

public sealed record MediaAssetSummaryDto(
    Guid Id,
    Guid? FolderId,
    string FileName,
    string OriginalFileName,
    string StorageProvider,
    string StorageKey,
    string ContentType,
    long FileSize,
    int? Width,
    int? Height,
    string Format,
    string AltText,
    string Title,
    string Status,
    int UsageCount,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc);

public sealed record MediaAssetDetailDto(
    Guid Id,
    Guid? FolderId,
    string FileName,
    string OriginalFileName,
    string StorageProvider,
    string StorageKey,
    string ContentType,
    long FileSize,
    int? Width,
    int? Height,
    string Format,
    string Checksum,
    string AltText,
    string Title,
    string Status,
    string? ProcessingError,
    DateTimeOffset CreatedAtUtc,
    Guid CreatedBy,
    DateTimeOffset UpdatedAtUtc,
    DateTimeOffset? ArchivedAtUtc,
    uint RowVersion,
    string? DownloadUrl,
    IReadOnlyList<MediaVariantDto> Variants,
    IReadOnlyList<MediaUsageDto> Usages);

public sealed record MediaFolderDto(
    Guid Id,
    Guid? ParentFolderId,
    string Name,
    string Slug,
    DateTimeOffset CreatedAtUtc);

public sealed record InitiateMediaUploadRequest(
    string FileName,
    string ContentType,
    long FileSize,
    string Scope,
    Guid? OwnerId,
    Guid? FolderId,
    string? Title,
    string? AltText);

public sealed record InitiateMediaUploadResponse(
    Guid AssetId,
    Guid SessionId,
    string StorageProvider,
    string StorageKey,
    bool UploadSupported,
    string UploadStatus,
    string? UploadUrl,
    DateTimeOffset ExpiresAtUtc,
    string? Detail);

public sealed record CompleteMediaUploadRequest(
    Guid SessionId,
    string? Checksum,
    int? Width,
    int? Height,
    string? Title,
    string? AltText);

public sealed record UpdateMediaMetadataRequest(
    string Title,
    string AltText,
    Guid? FolderId,
    uint? RowVersion);

public sealed record CreateMediaFolderRequest(
    Guid? ParentFolderId,
    string Name,
    string? Slug);

public sealed record RegisterMediaUsageRequest(
    MediaUsageTargetType TargetType,
    Guid TargetId,
    string FieldName);

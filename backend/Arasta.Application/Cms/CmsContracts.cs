using Arasta.Domain.Cms;

namespace Arasta.Application.Cms;

public sealed record ContentItemSummaryDto(
    Guid Id,
    string ContentType,
    string Title,
    string Slug,
    string Summary,
    string Status,
    string? CoverImageId,
    string? Category,
    int CurrentRevisionNumber,
    Guid? PublishedRevisionId,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    DateTimeOffset? PublishedAtUtc,
    DateTimeOffset? ScheduledAtUtc);

public sealed record ContentItemDetailDto(
    Guid Id,
    string ContentType,
    string Title,
    string Slug,
    string Summary,
    string Content,
    string Status,
    string? CoverImageId,
    string? Category,
    string TagsJson,
    string MetadataJson,
    int CurrentRevisionNumber,
    Guid? PublishedRevisionId,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    Guid CreatedBy,
    Guid UpdatedBy,
    DateTimeOffset? PublishedAtUtc,
    DateTimeOffset? ScheduledAtUtc,
    uint RowVersion);

public sealed record ContentRevisionDto(
    Guid Id,
    Guid ContentItemId,
    int RevisionNumber,
    string Title,
    string Summary,
    string Content,
    string? CoverImageId,
    string MetadataJson,
    string StatusAtRevision,
    string ChangeNote,
    DateTimeOffset CreatedAtUtc,
    Guid CreatedBy,
    string CreatedByName);

public sealed record ContentPublicationDto(
    Guid Id,
    Guid ContentItemId,
    Guid RevisionId,
    string Action,
    DateTimeOffset? ScheduledAtUtc,
    DateTimeOffset? PublishedAtUtc,
    Guid ActorUserId,
    string ActorName,
    string Note,
    DateTimeOffset CreatedAtUtc);

public sealed record ContentSectionDto(
    Guid Id,
    Guid PageId,
    string SectionType,
    string Title,
    int SortOrder,
    bool IsActive,
    string SettingsJson,
    string ContentDataJson,
    DateTimeOffset UpdatedAtUtc);

public sealed record ContentPageDto(
    Guid Id,
    string Slug,
    string Title,
    string Description,
    string Status,
    Guid? ContentItemId,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    DateTimeOffset? PublishedAtUtc,
    DateTimeOffset? ScheduledAtUtc,
    uint RowVersion,
    IReadOnlyList<ContentSectionDto> Sections);

public sealed record PublicContentItemDto(
    Guid Id,
    string ContentType,
    string Title,
    string Slug,
    string Summary,
    string Content,
    string? CoverImageId,
    string? Category,
    string TagsJson,
    string MetadataJson,
    DateTimeOffset? PublishedAtUtc);

public sealed record PublicContentSectionDto(
    Guid Id,
    string SectionType,
    string Title,
    int SortOrder,
    string SettingsJson,
    string ContentDataJson);

public sealed record PublicContentPageDto(
    Guid Id,
    string Slug,
    string Title,
    string Description,
    DateTimeOffset? PublishedAtUtc,
    IReadOnlyList<PublicContentSectionDto> Sections);

public sealed record CreateContentItemRequest(
    CmsContentType ContentType,
    string Title,
    string? Slug,
    string? Summary,
    string Content,
    string? CoverImageId,
    string? Category,
    string? TagsJson,
    string? MetadataJson,
    string? ChangeNote);

public sealed record UpdateContentItemRequest(
    string Title,
    string? Slug,
    string? Summary,
    string Content,
    string? CoverImageId,
    string? Category,
    string? TagsJson,
    string? MetadataJson,
    string? ChangeNote,
    uint? RowVersion);

public sealed record TransitionContentStatusRequest(
    CmsContentStatus NextStatus,
    string? Reason,
    DateTimeOffset? ScheduledAtUtc);

public sealed record RollbackContentRevisionRequest(
    Guid RevisionId,
    string? Reason);

public sealed record UpsertContentSectionRequest(
    Guid? Id,
    CmsSectionType SectionType,
    string Title,
    int SortOrder,
    bool IsActive,
    string SettingsJson,
    string ContentDataJson);

public sealed record CreateContentPageRequest(
    string Title,
    string? Slug,
    string? Description,
    Guid? ContentItemId,
    IReadOnlyList<UpsertContentSectionRequest>? Sections);

public sealed record UpdateContentPageRequest(
    string Title,
    string? Slug,
    string? Description,
    Guid? ContentItemId,
    uint? RowVersion);

public sealed record ReplacePageSectionsRequest(
    IReadOnlyList<UpsertContentSectionRequest> Sections);

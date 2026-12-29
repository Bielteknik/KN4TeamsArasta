using System.Security.Claims;
using Arasta.Application.Cms;
using Arasta.Domain.Cms;
using Arasta.Domain.Identity;

namespace Arasta.Api.Controllers;

internal static class CmsControllerHelper
{
    public static (Guid UserId, string UserName, string RoleId) GetActor(ClaimsPrincipal user)
    {
        var idStr = user.FindFirstValue(ClaimTypes.NameIdentifier) ?? user.FindFirstValue("sub");
        _ = Guid.TryParse(idStr, out var userId);
        var name = user.FindFirstValue("full_name")
                   ?? user.FindFirstValue(ClaimTypes.Name)
                   ?? user.FindFirstValue(ClaimTypes.Email)
                   ?? "Bilinmeyen Yönetici";
        var roleId = user.FindFirstValue("admin_role") ?? user.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
        return (userId, name, roleId);
    }

    public static string GetRequiredActionForTransition(CmsContentStatus nextStatus) => nextStatus switch
    {
        CmsContentStatus.Approved or CmsContentStatus.Published or CmsContentStatus.Scheduled => AdminPermissionActions.Approve,
        CmsContentStatus.Rejected => AdminPermissionActions.Reject,
        CmsContentStatus.Archived => AdminPermissionActions.Delete,
        _ => AdminPermissionActions.Edit
    };

    public static ContentItemSummaryDto ToSummaryDto(ContentItem c) => new(
        c.Id,
        c.ContentType.ToString(),
        c.Title,
        c.Slug,
        c.Summary,
        c.Status.ToString(),
        c.CoverImageId,
        c.Category,
        c.CurrentRevisionNumber,
        c.PublishedRevisionId,
        c.CreatedAtUtc,
        c.UpdatedAtUtc,
        c.PublishedAtUtc,
        c.ScheduledAtUtc);

    public static ContentItemDetailDto ToDetailDto(ContentItem c) => new(
        c.Id,
        c.ContentType.ToString(),
        c.Title,
        c.Slug,
        c.Summary,
        c.Content,
        c.Status.ToString(),
        c.CoverImageId,
        c.Category,
        c.TagsJson,
        c.MetadataJson,
        c.CurrentRevisionNumber,
        c.PublishedRevisionId,
        c.CreatedAtUtc,
        c.UpdatedAtUtc,
        c.CreatedBy,
        c.UpdatedBy,
        c.PublishedAtUtc,
        c.ScheduledAtUtc,
        c.RowVersion);

    public static ContentRevisionDto ToRevisionDto(ContentRevision r) => new(
        r.Id,
        r.ContentItemId,
        r.RevisionNumber,
        r.Title,
        r.Summary,
        r.Content,
        r.CoverImageId,
        r.MetadataJson,
        r.StatusAtRevision.ToString(),
        r.ChangeNote,
        r.CreatedAtUtc,
        r.CreatedBy,
        r.CreatedByName);

    public static ContentPageDto ToPageDto(ContentPage p) => new(
        p.Id,
        p.Slug,
        p.Title,
        p.Description,
        p.Status.ToString(),
        p.ContentItemId,
        p.CreatedAtUtc,
        p.UpdatedAtUtc,
        p.PublishedAtUtc,
        p.ScheduledAtUtc,
        p.RowVersion,
        p.Sections
            .OrderBy(s => s.SortOrder)
            .ThenBy(s => s.Title)
            .Select(s => new ContentSectionDto(
                s.Id,
                s.PageId,
                s.SectionType.ToString(),
                s.Title,
                s.SortOrder,
                s.IsActive,
                s.SettingsJson,
                s.ContentDataJson,
                s.UpdatedAtUtc))
            .ToList());
}

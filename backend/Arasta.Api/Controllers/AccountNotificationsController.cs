using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Application.Account;
using Arasta.Domain.Account;
using Arasta.Domain.Common;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/account/notifications")]
[Authorize]
public sealed class AccountNotificationsController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(
        [FromQuery] bool onlyUnread = false,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var paged = new PagedQuery(page, pageSize);
        var baseQuery = dbContext.UserNotifications
            .AsNoTracking()
            .Where(n => n.UserId == userId);

        var unreadCount = await baseQuery.CountAsync(n => !n.IsRead, cancellationToken);
        var filtered = onlyUnread ? baseQuery.Where(n => !n.IsRead) : baseQuery;

        var totalCount = await filtered.CountAsync(cancellationToken);
        var items = await filtered
            .OrderByDescending(n => n.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var totalPages = (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        return Ok(new
        {
            unreadCount,
            emailDeliveryNote = "E-posta gönderici yapılandırılmadığı için bildirimler uygulama içi (in_app_only) olarak sunulmaktadır; SMS kapalıdır.",
            items = items.Select(MapDto).ToList(),
            page = paged.NormalizedPage,
            pageSize = paged.NormalizedPageSize,
            totalCount,
            totalPages
        });
    }

    [HttpPost("{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var notif = await dbContext.UserNotifications
            .FirstOrDefaultAsync(n => n.Id == id, cancellationToken);

        if (notif is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Bildirim bulunamadı", $"'{id}' kimliğine sahip bildirim bulunamadı.", "not-found");
        }

        if (!AccountRules.CanAccessNotification(notif, userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Başka bir kullanıcının bildirimini okundu işaretleyemezsiniz.", "forbidden");
        }

        if (!notif.IsRead)
        {
            notif.IsRead = true;
            notif.ReadAtUtc = DateTimeOffset.UtcNow;
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return Ok(MapDto(notif));
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllRead(CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var unread = await dbContext.UserNotifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ToListAsync(cancellationToken);

        var now = DateTimeOffset.UtcNow;
        foreach (var n in unread)
        {
            n.IsRead = true;
            n.ReadAtUtc = now;
        }

        if (unread.Count > 0)
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return Ok(new { markedCount = unread.Count });
    }

    private bool TryGetUserId(out Guid userId)
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }

    private static UserNotificationDto MapDto(UserNotification n) => new(
        n.Id, n.Category, n.CategoryLabel, n.Title, n.Message,
        n.TargetKind, n.TargetValue, n.Priority, n.IsRead,
        n.ReadAtUtc, n.EmailDispatchStatus, n.CreatedAtUtc);
}

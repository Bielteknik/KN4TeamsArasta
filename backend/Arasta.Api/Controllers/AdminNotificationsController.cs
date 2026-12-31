using System.Security.Claims;
using Arasta.Domain.Common;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/admin/notifications")]
[Authorize(Policy = "Arasta.Permission.genel-bakis.view")]
public sealed class AdminNotificationsController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();

        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.UserNotifications.AsNoTracking()
            .Where(n => n.UserId == userId);

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(n => n.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .Select(n => new
            {
                n.Id,
                n.Category,
                n.Title,
                body = n.Message,
                n.IsRead,
                n.TargetKind,
                n.TargetValue,
                deliveryChannel = n.EmailDispatchStatus,
                n.CreatedAtUtc
            })
            .ToListAsync(cancellationToken);

        return Ok(new
        {
            items,
            unreadCount = await dbContext.UserNotifications.CountAsync(n => n.UserId == userId && !n.IsRead, cancellationToken),
            totalCount,
            emailDeliveryConfigured = false,
            smsEnabled = false
        });
    }

    [HttpPost("{id:guid}/read")]
    public async Task<IActionResult> MarkRead(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();

        var notif = await dbContext.UserNotifications
            .FirstOrDefaultAsync(n => n.Id == id && n.UserId == userId, cancellationToken);
        if (notif is null) return NotFound();

        if (!notif.IsRead)
        {
            notif.IsRead = true;
            notif.ReadAtUtc = DateTimeOffset.UtcNow;
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllRead(CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();

        var now = DateTimeOffset.UtcNow;
        await dbContext.UserNotifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ExecuteUpdateAsync(
                s => s.SetProperty(n => n.IsRead, true).SetProperty(n => n.ReadAtUtc, now),
                cancellationToken);

        return NoContent();
    }

    private bool TryGetUserId(out Guid userId)
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }
}

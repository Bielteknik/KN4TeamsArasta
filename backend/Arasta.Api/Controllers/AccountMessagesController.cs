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
[Route("api/v1/account/messages")]
[Authorize]
public sealed class AccountMessagesController(ArastaDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> ListThreads(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.MessageThreads
            .AsNoTracking()
            .Where(t => t.CustomerUserId == userId || t.VendorUserId == userId);

        var totalCount = await query.CountAsync(cancellationToken);
        var threads = await query
            .OrderByDescending(t => t.LastMessageAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var storeIds = threads.Select(t => t.StoreId).Distinct().ToList();
        var storeNames = storeIds.Count == 0
            ? new Dictionary<Guid, string>()
            : await dbContext.Stores
                .AsNoTracking()
                .Where(s => storeIds.Contains(s.Id))
                .ToDictionaryAsync(s => s.Id, s => s.StoreName, cancellationToken);

        var dtos = threads.Select(t => new MessageThreadSummaryDto(
            t.Id,
            t.StoreId,
            storeNames.GetValueOrDefault(t.StoreId, "Mağaza"),
            t.OrderNumber,
            t.SubOrderNumber,
            t.ProductTitle,
            t.CustomerUserId == userId ? t.CustomerUnreadCount : t.VendorUnreadCount,
            t.LastMessageAtUtc)).ToList();

        var totalPages = (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        return Ok(new PagedResponse<MessageThreadSummaryDto>(
            dtos, paged.NormalizedPage, paged.NormalizedPageSize, totalCount, totalPages));
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetThread(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var thread = await dbContext.MessageThreads
            .AsNoTracking()
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (thread is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mesaj dizisi bulunamadı", $"'{id}' mesaj dizisi bulunamadı.", "not-found");
        }

        if (!AccountRules.CanAccessThread(thread, userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Başka bir kullanıcının mesaj dizisini görüntüleyemezsiniz.", "forbidden");
        }

        var storeName = await dbContext.Stores
            .AsNoTracking()
            .Where(s => s.Id == thread.StoreId)
            .Select(s => s.StoreName)
            .FirstOrDefaultAsync(cancellationToken) ?? "Mağaza";

        return Ok(MapDetail(thread, storeName, userId));
    }

    [HttpPost]
    public async Task<IActionResult> StartThread(
        [FromBody] StartMessageThreadRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.InitialMessage))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Mesaj metni zorunlu", "Mesaj içeriği boş olamaz.", "validation-error");
        }

        var store = await dbContext.Stores
            .AsNoTracking()
            .Include(s => s.Vendor)
            .FirstOrDefaultAsync(s => s.Id == request.StoreId, cancellationToken);

        if (store is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mağaza bulunamadı", "Mesaj gönderilecek mağaza bulunamadı.", "not-found");
        }

        var now = DateTimeOffset.UtcNow;
        var senderName = User.FindFirstValue("full_name") ?? User.FindFirstValue(ClaimTypes.Email) ?? "Müşteri";

        var thread = new MessageThread
        {
            Id = Guid.NewGuid(),
            CustomerUserId = userId,
            VendorUserId = store.Vendor.UserId,
            StoreId = store.Id,
            OrderNumber = request.OrderNumber?.Trim(),
            SubOrderNumber = request.SubOrderNumber?.Trim(),
            ProductTitle = request.ProductTitle?.Trim(),
            CustomerUnreadCount = 0,
            VendorUnreadCount = 1,
            LastMessageAtUtc = now,
            CreatedAtUtc = now
        };

        var msg = new MessageEntry
        {
            Id = Guid.NewGuid(),
            ThreadId = thread.Id,
            SenderUserId = userId,
            SenderRole = "customer",
            SenderName = senderName,
            Body = request.InitialMessage.Trim(),
            IsRead = false,
            CreatedAtUtc = now
        };
        thread.Messages.Add(msg);
        dbContext.MessageThreads.Add(thread);

        dbContext.UserNotifications.Add(new UserNotification
        {
            Id = Guid.NewGuid(),
            UserId = store.Vendor.UserId,
            Category = "mesajlar",
            CategoryLabel = "Üretici Mesajları",
            Title = $"Yeni müşteri mesajı ({store.StoreName})",
            Message = request.InitialMessage.Trim().Length > 120
                ? request.InitialMessage.Trim()[..120] + "..."
                : request.InitialMessage.Trim(),
            TargetKind = "thread",
            TargetValue = thread.Id.ToString(),
            Priority = "normal",
            EmailDispatchStatus = "in_app_only",
            CreatedAtUtc = now
        });

        await dbContext.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetThread), new { id = thread.Id }, MapDetail(thread, store.StoreName, userId));
    }

    [HttpPost("{id:guid}/reply")]
    public async Task<IActionResult> Reply(
        Guid id,
        [FromBody] ReplyMessageRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.Body))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Mesaj metni zorunlu", "Mesaj içeriği boş olamaz.", "validation-error");
        }

        var thread = await dbContext.MessageThreads
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (thread is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mesaj dizisi bulunamadı", $"'{id}' mesaj dizisi bulunamadı.", "not-found");
        }

        if (!AccountRules.CanAccessThread(thread, userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Başka bir kullanıcının mesaj dizisine yanıt yazamazsınız.", "forbidden");
        }

        var now = DateTimeOffset.UtcNow;
        var isCustomer = thread.CustomerUserId == userId;
        var senderName = User.FindFirstValue("full_name") ?? User.FindFirstValue(ClaimTypes.Email) ?? (isCustomer ? "Müşteri" : "Üretici");

        var msg = new MessageEntry
        {
            Id = Guid.NewGuid(),
            ThreadId = thread.Id,
            SenderUserId = userId,
            SenderRole = isCustomer ? "customer" : "vendor",
            SenderName = senderName,
            Body = request.Body.Trim(),
            IsRead = false,
            CreatedAtUtc = now
        };
        dbContext.MessageEntries.Add(msg);
        thread.LastMessageAtUtc = now;

        if (isCustomer)
        {
            thread.VendorUnreadCount += 1;
        }
        else
        {
            thread.CustomerUnreadCount += 1;
        }

        var recipientId = isCustomer ? thread.VendorUserId : thread.CustomerUserId;
        dbContext.UserNotifications.Add(new UserNotification
        {
            Id = Guid.NewGuid(),
            UserId = recipientId,
            Category = "mesajlar",
            CategoryLabel = "Mesaj Bildirimi",
            Title = $"{senderName} size yeni mesaj gönderdi",
            Message = request.Body.Trim().Length > 120 ? request.Body.Trim()[..120] + "..." : request.Body.Trim(),
            TargetKind = "thread",
            TargetValue = thread.Id.ToString(),
            Priority = "normal",
            EmailDispatchStatus = "in_app_only",
            CreatedAtUtc = now
        });

        await dbContext.SaveChangesAsync(cancellationToken);

        var storeName = await dbContext.Stores
            .AsNoTracking()
            .Where(s => s.Id == thread.StoreId)
            .Select(s => s.StoreName)
            .FirstOrDefaultAsync(cancellationToken) ?? "Mağaza";

        return Ok(MapDetail(thread, storeName, userId));
    }

    [HttpPost("{id:guid}/read")]
    public async Task<IActionResult> MarkThreadRead(Guid id, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
            return Unauthorized();

        var thread = await dbContext.MessageThreads
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (thread is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Mesaj dizisi bulunamadı", $"'{id}' mesaj dizisi bulunamadı.", "not-found");
        }

        if (!AccountRules.CanAccessThread(thread, userId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Başka bir kullanıcının mesaj dizisini okundu işaretleyemezsiniz.", "forbidden");
        }

        var now = DateTimeOffset.UtcNow;
        foreach (var m in thread.Messages.Where(m => m.SenderUserId != userId && !m.IsRead))
        {
            m.IsRead = true;
            m.ReadAtUtc = now;
        }

        if (thread.CustomerUserId == userId)
            thread.CustomerUnreadCount = 0;
        else
            thread.VendorUnreadCount = 0;

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(new { threadId = thread.Id, unreadCount = 0 });
    }

    private bool TryGetUserId(out Guid userId)
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        return Guid.TryParse(raw, out userId);
    }

    private static MessageThreadDetailDto MapDetail(MessageThread t, string storeName, Guid viewerUserId) => new(
        t.Id,
        t.StoreId,
        storeName,
        t.OrderNumber,
        t.SubOrderNumber,
        t.ProductTitle,
        t.CustomerUserId == viewerUserId ? t.CustomerUnreadCount : t.VendorUnreadCount,
        t.LastMessageAtUtc,
        t.Messages
            .OrderBy(m => m.CreatedAtUtc)
            .Select(m => new MessageEntryDto(
                m.Id, m.SenderUserId, m.SenderRole, m.SenderName,
                m.Body, m.IsRead, m.ReadAtUtc, m.CreatedAtUtc))
            .ToList());
}

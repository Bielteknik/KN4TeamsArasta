using System.Security.Claims;
using System.Text.Json;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Audit;
using Arasta.Domain.Account;
using Arasta.Domain.Admin;
using Arasta.Domain.Audit;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

public sealed record CreateSupportTicketRequest(
    string Subject,
    string Category,
    string Priority,
    string Message,
    Guid? SubOrderId = null,
    Guid? StoreId = null);

public sealed record UpdateSupportTicketRequest(
    string Status,
    string Priority,
    Guid? AssignedToUserId = null,
    string? AssignedToName = null);

public sealed record ReplySupportTicketRequest(string Body);

public sealed record SupportTicketMessageDto(
    Guid Id,
    Guid SenderUserId,
    string SenderRole,
    string SenderName,
    string Body,
    DateTimeOffset CreatedAtUtc);

public sealed record SupportTicketDto(
    Guid Id,
    string TicketNumber,
    Guid CustomerUserId,
    string CustomerEmail,
    string CustomerName,
    Guid? SubOrderId,
    Guid? StoreId,
    string Subject,
    string Category,
    string Priority,
    string Status,
    Guid? AssignedToUserId,
    string? AssignedToName,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    DateTimeOffset? ResolvedAtUtc,
    IReadOnlyList<SupportTicketMessageDto> Messages);

[ApiController]
[Authorize]
public sealed class AdminSupportController(
    ArastaDbContext dbContext,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet("api/v1/admin/support/tickets")]
    [Authorize(Policy = "Arasta.Permission.mesajlar-destek.view")]
    public async Task<IActionResult> AdminList(
        [FromQuery] string? status = null,
        [FromQuery] string? priority = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize);
        var query = dbContext.SupportTickets.AsNoTracking()
            .Include(t => t.Messages)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<SupportTicketStatus>(status, true, out var st))
        {
            query = query.Where(t => t.Status == st);
        }

        if (!string.IsNullOrWhiteSpace(priority) && Enum.TryParse<SupportTicketPriority>(priority, true, out var pr))
        {
            query = query.Where(t => t.Priority == pr);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);
        var items = await query
            .OrderByDescending(t => t.UpdatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        return Ok(new PagedResponse<SupportTicketDto>(
            items.Select(MapDto).ToList(),
            paged.NormalizedPage,
            paged.NormalizedPageSize,
            totalCount,
            totalPages));
    }

    [HttpPut("api/v1/admin/support/tickets/{id:guid}")]
    [Authorize(Policy = "Arasta.Permission.mesajlar-destek.edit")]
    public async Task<IActionResult> AdminUpdate(
        Guid id,
        [FromBody] UpdateSupportTicketRequest request,
        CancellationToken cancellationToken)
    {
        var ticket = await dbContext.SupportTickets
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (ticket is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Talep bulunamadı", "Destek talebi bulunamadı.", "not-found");
        }

        if (!Enum.TryParse<SupportTicketStatus>(request.Status, true, out var status) ||
            !Enum.TryParse<SupportTicketPriority>(request.Priority, true, out var priority))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz durum veya öncelik", "Destek talebi durumu ve önceliği geçerli olmalıdır.", "validation-error");
        }

        var now = DateTimeOffset.UtcNow;
        ticket.Status = status;
        ticket.Priority = priority;
        ticket.AssignedToUserId = request.AssignedToUserId;
        ticket.AssignedToName = request.AssignedToName?.Trim();
        ticket.UpdatedAtUtc = now;
        if (status is SupportTicketStatus.Resolved or SupportTicketStatus.Closed)
        {
            ticket.ResolvedAtUtc ??= now;
        }

        var (actorId, actorName, roleId) = GetActor();
        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, roleId, AdminPermissionActions.Edit, AdminModuleIds.MesajlarDestek,
                "SupportTicket", ticket.Id.ToString(), "Destek talebi güncellendi",
                null, JsonSerializer.Serialize(new { ticket.Status, ticket.Priority, ticket.AssignedToName }),
                corrId, AuditResult.Success),
            cancellationToken);

        dbContext.UserNotifications.Add(new UserNotification
        {
            Id = Guid.NewGuid(),
            UserId = ticket.CustomerUserId,
            Category = "sistem",
            CategoryLabel = "Destek Talebi",
            Title = $"{ticket.TicketNumber} destek talebi güncellendi",
            Message = $"Talebinizin durumu '{ticket.Status}' olarak güncellendi.",
            TargetKind = "account",
            TargetValue = "destek",
            Priority = "normal",
            EmailDispatchStatus = "in_app_only",
            CreatedAtUtc = now
        });

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(ticket));
    }

    [HttpPost("api/v1/admin/support/tickets/{id:guid}/reply")]
    [Authorize(Policy = "Arasta.Permission.mesajlar-destek.edit")]
    public async Task<IActionResult> AdminReply(
        Guid id,
        [FromBody] ReplySupportTicketRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Body))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Yanıt boş olamaz", "Destek yanıtı boş olamaz.", "validation-error");
        }

        var ticket = await dbContext.SupportTickets
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (ticket is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Talep bulunamadı", "Destek talebi bulunamadı.", "not-found");
        }

        var (actorId, actorName, roleId) = GetActor();
        var now = DateTimeOffset.UtcNow;
        dbContext.SupportTicketMessages.Add(new SupportTicketMessage
        {
            Id = Guid.NewGuid(),
            TicketId = ticket.Id,
            SenderUserId = actorId,
            SenderRole = "admin",
            SenderName = actorName,
            Body = request.Body.Trim(),
            CreatedAtUtc = now
        });

        if (ticket.Status == SupportTicketStatus.Open)
        {
            ticket.Status = SupportTicketStatus.InProgress;
        }
        ticket.UpdatedAtUtc = now;

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorId, actorName, roleId, AdminPermissionActions.Edit, AdminModuleIds.MesajlarDestek,
                "SupportTicket", ticket.Id.ToString(), "Destek talebine yanıt verildi",
                null, JsonSerializer.Serialize(new { ticket.Status }),
                corrId, AuditResult.Success),
            cancellationToken);

        dbContext.UserNotifications.Add(new UserNotification
        {
            Id = Guid.NewGuid(),
            UserId = ticket.CustomerUserId,
            Category = "sistem",
            CategoryLabel = "Destek Yanıtı",
            Title = $"{ticket.TicketNumber} talebinize yanıt geldi",
            Message = "Destek ekibimiz talebinize yeni bir yanıt ekledi.",
            TargetKind = "account",
            TargetValue = "destek",
            Priority = "high",
            EmailDispatchStatus = "in_app_only",
            CreatedAtUtc = now
        });

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(ticket));
    }

    // Customer-isolated endpoints
    [HttpGet("api/v1/account/support/tickets")]
    public async Task<IActionResult> CustomerList(CancellationToken cancellationToken)
    {
        var (userId, _, _) = GetActor();
        if (userId == Guid.Empty) return Unauthorized();

        var items = await dbContext.SupportTickets.AsNoTracking()
            .Include(t => t.Messages)
            .Where(t => t.CustomerUserId == userId)
            .OrderByDescending(t => t.UpdatedAtUtc)
            .ToListAsync(cancellationToken);

        return Ok(new { items = items.Select(MapDto).ToList() });
    }

    [HttpPost("api/v1/account/support/tickets")]
    public async Task<IActionResult> CustomerCreate(
        [FromBody] CreateSupportTicketRequest request,
        CancellationToken cancellationToken)
    {
        var (userId, userName, _) = GetActor();
        if (userId == Guid.Empty) return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.Subject) || string.IsNullOrWhiteSpace(request.Message))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Eksik talep bilgisi", "Konu ve mesaj alanları zorunludur.", "validation-error");
        }

        _ = Enum.TryParse<SupportTicketPriority>(request.Priority, true, out var priority);
        var now = DateTimeOffset.UtcNow;
        var ticket = new SupportTicket
        {
            Id = Guid.NewGuid(),
            TicketNumber = $"DST-{DateTimeOffset.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
            CustomerUserId = userId,
            CustomerEmail = User.FindFirstValue(ClaimTypes.Email) ?? string.Empty,
            CustomerName = userName,
            SubOrderId = request.SubOrderId,
            StoreId = request.StoreId,
            Subject = request.Subject.Trim(),
            Category = string.IsNullOrWhiteSpace(request.Category) ? "genel" : request.Category.Trim(),
            Priority = priority,
            Status = SupportTicketStatus.Open,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        ticket.Messages.Add(new SupportTicketMessage
        {
            Id = Guid.NewGuid(),
            TicketId = ticket.Id,
            SenderUserId = userId,
            SenderRole = "customer",
            SenderName = userName,
            Body = request.Message.Trim(),
            CreatedAtUtc = now
        });

        dbContext.SupportTickets.Add(ticket);
        await dbContext.SaveChangesAsync(cancellationToken);
        return Created($"/api/v1/account/support/tickets/{ticket.Id}", MapDto(ticket));
    }

    [HttpGet("api/v1/account/support/tickets/{id:guid}")]
    public async Task<IActionResult> CustomerDetail(Guid id, CancellationToken cancellationToken)
    {
        var (userId, _, _) = GetActor();
        if (userId == Guid.Empty) return Unauthorized();

        var ticket = await dbContext.SupportTickets.AsNoTracking()
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (ticket is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Talep bulunamadı", "Destek talebi bulunamadı.", "not-found");
        }

        if (ticket.CustomerUserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Yalnızca kendi destek taleplerinizi görüntüleyebilirsiniz.", "forbidden");
        }

        return Ok(MapDto(ticket));
    }

    [HttpPost("api/v1/account/support/tickets/{id:guid}/reply")]
    public async Task<IActionResult> CustomerReply(
        Guid id,
        [FromBody] ReplySupportTicketRequest request,
        CancellationToken cancellationToken)
    {
        var (userId, userName, _) = GetActor();
        if (userId == Guid.Empty) return Unauthorized();

        if (string.IsNullOrWhiteSpace(request.Body))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Mesaj boş olamaz", "Destek talebi yanıtı boş olamaz.", "validation-error");
        }

        var ticket = await dbContext.SupportTickets
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (ticket is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Talep bulunamadı", "Destek talebi bulunamadı.", "not-found");
        }

        if (ticket.CustomerUserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Yalnızca kendi destek taleplerinize yanıt yazabilirsiniz.", "forbidden");
        }

        if (ticket.Status == SupportTicketStatus.Closed)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Kapalı talep", "Kapatılmış destek taleplerine yeni yanıt eklenemez; lütfen yeni bir talep açın.", "business-rule-violation");
        }

        if (ticket.Status == SupportTicketStatus.Resolved)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Çözümlenen talep", "Çözümlenmiş talebe yanıt eklemek için önce talebi yeniden açmalısınız.", "business-rule-violation");
        }

        var now = DateTimeOffset.UtcNow;
        dbContext.SupportTicketMessages.Add(new SupportTicketMessage
        {
            Id = Guid.NewGuid(),
            TicketId = ticket.Id,
            SenderUserId = userId,
            SenderRole = "customer",
            SenderName = userName,
            Body = request.Body.Trim(),
            CreatedAtUtc = now
        });

        if (ticket.Status == SupportTicketStatus.WaitingCustomer)
        {
            ticket.Status = SupportTicketStatus.InProgress;
        }
        ticket.UpdatedAtUtc = now;

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(ticket));
    }

    [HttpPost("api/v1/account/support/tickets/{id:guid}/reopen")]
    public async Task<IActionResult> CustomerReopen(
        Guid id,
        [FromBody] ReplySupportTicketRequest? request,
        CancellationToken cancellationToken)
    {
        var (userId, userName, _) = GetActor();
        if (userId == Guid.Empty) return Unauthorized();

        var ticket = await dbContext.SupportTickets
            .Include(t => t.Messages)
            .FirstOrDefaultAsync(t => t.Id == id, cancellationToken);

        if (ticket is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Talep bulunamadı", "Destek talebi bulunamadı.", "not-found");
        }

        if (ticket.CustomerUserId != userId)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Erişim reddedildi", "Yalnızca kendi destek taleplerinizi yeniden açabilirsiniz.", "forbidden");
        }

        if (ticket.Status == SupportTicketStatus.Closed)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Kapalı talep yeniden açılamaz", "Kalıcı olarak kapatılmış destek talepleri yeniden açılamaz; lütfen yeni bir talep oluşturun.", "business-rule-violation");
        }

        if (ticket.Status != SupportTicketStatus.Resolved)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Talep zaten açık", "Yalnızca çözümlenmiş (Resolved) durumundaki destek talepleri yeniden açılabilir.", "business-rule-violation");
        }

        var now = DateTimeOffset.UtcNow;
        if (ticket.ResolvedAtUtc is { } resolvedAt && (now - resolvedAt).TotalDays > 14)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 422, ApiErrorCodes.BusinessRuleViolation,
                "Yeniden açma süresi doldu", "Çözümlenmesinin üzerinden 14 günden fazla geçmiş talepler yeniden açılamaz.", "business-rule-violation");
        }

        ticket.Status = SupportTicketStatus.Open;
        ticket.ResolvedAtUtc = null;
        ticket.UpdatedAtUtc = now;

        if (!string.IsNullOrWhiteSpace(request?.Body))
        {
            dbContext.SupportTicketMessages.Add(new SupportTicketMessage
            {
                Id = Guid.NewGuid(),
                TicketId = ticket.Id,
                SenderUserId = userId,
                SenderRole = "customer",
                SenderName = userName,
                Body = request.Body.Trim(),
                CreatedAtUtc = now
            });
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return Ok(MapDto(ticket));
    }

    private (Guid UserId, string UserName, string RoleId) GetActor()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        _ = Guid.TryParse(raw, out var uid);
        var name = User.FindFirstValue("full_name") ?? User.FindFirstValue(ClaimTypes.Email) ?? "kullanıcı";
        var role = User.FindFirstValue("admin_role") ?? string.Empty;
        return (uid, name, role);
    }

    private static SupportTicketDto MapDto(SupportTicket t) => new(
        t.Id, t.TicketNumber, t.CustomerUserId, t.CustomerEmail, t.CustomerName,
        t.SubOrderId, t.StoreId, t.Subject, t.Category, t.Priority.ToString(), t.Status.ToString(),
        t.AssignedToUserId, t.AssignedToName, t.CreatedAtUtc, t.UpdatedAtUtc, t.ResolvedAtUtc,
        t.Messages.OrderBy(m => m.CreatedAtUtc).Select(m => new SupportTicketMessageDto(
            m.Id, m.SenderUserId, m.SenderRole, m.SenderName, m.Body, m.CreatedAtUtc)).ToList());
}

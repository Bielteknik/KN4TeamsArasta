using System.Security.Claims;
using Arasta.Api.Common;
using Arasta.Api.Middleware;
using Arasta.Application.Admin;
using Arasta.Application.Audit;
using Arasta.Domain.Audit;
using Arasta.Domain.Common;
using Arasta.Domain.Identity;
using Arasta.Infrastructure.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Arasta.Api.Controllers;

[ApiController]
[Route("api/v1/admin")]
[Authorize]
public sealed class AdminController(
    UserManager<ApplicationUser> userManager,
    IAuditLogService auditLogService) : ControllerBase
{
    [HttpGet("permissions")]
    [Authorize(Policy = "Arasta.Permission.yetki-yonetimi.view")]
    public IActionResult GetPermissions()
    {
        var roles = RbacMatrix.Roles.Values
            .OrderByDescending(r => r.HierarchyLevel)
            .Select(r => new AdminRoleDto(
                r.Id,
                r.Name,
                r.ShortName,
                r.AspNetPolicyName,
                r.HierarchyLevel,
                r.Permissions))
            .ToList();

        return Ok(new AdminPermissionsResponse(
            AdminModuleIds.All,
            AdminPermissionActions.All,
            roles));
    }

    [HttpGet("users")]
    [Authorize(Policy = "Arasta.Permission.yetki-yonetimi.view")]
    public async Task<IActionResult> GetUsers(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null,
        CancellationToken cancellationToken = default)
    {
        var paged = new PagedQuery(page, pageSize, search);
        var query = userManager.Users.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(paged.Search))
        {
            var term = paged.Search.Trim().ToLowerInvariant();
            query = query.Where(u =>
                u.FullName.ToLower().Contains(term) ||
                (u.Email != null && u.Email.ToLower().Contains(term)));
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var totalPages = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)paged.NormalizedPageSize);

        var users = await query
            .OrderByDescending(u => u.CreatedAtUtc)
            .Skip((paged.NormalizedPage - 1) * paged.NormalizedPageSize)
            .Take(paged.NormalizedPageSize)
            .ToListAsync(cancellationToken);

        var items = users.Select(u =>
        {
            string? roleName = null;
            if (!string.IsNullOrWhiteSpace(u.AdminRoleId) &&
                RbacMatrix.Roles.TryGetValue(u.AdminRoleId, out var roleSpec))
            {
                roleName = roleSpec.Name;
            }

            return new AdminUserListItemDto(
                u.Id,
                u.FullName,
                u.Email ?? string.Empty,
                u.UserType.ToString(),
                u.AdminRoleId,
                roleName,
                u.Department,
                u.EmailConfirmed,
                u.SmsEnabled,
                u.IsActive,
                u.AccountStatus.ToString(),
                u.CreatedAtUtc,
                u.LastLoginAtUtc);
        }).ToList();

        return Ok(new PagedResponse<AdminUserListItemDto>(
            items, paged.NormalizedPage, paged.NormalizedPageSize, totalCount, totalPages));
    }

    [HttpPut("users/{userId:guid}/role")]
    [Authorize(Policy = "Arasta.Permission.yetki-yonetimi.edit")]
    public async Task<IActionResult> AssignRole(
        Guid userId,
        [FromBody] AssignAdminRoleRequest request,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.RoleId) || !RbacMatrix.Roles.ContainsKey(request.RoleId))
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Geçersiz rol", "Belirtilen yönetici rolü sistemde tanımlı değil.", "validation-error");
        }

        if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length < 8)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 400, ApiErrorCodes.ValidationError,
                "Gerekçe zorunlu", "Rol değişikliği için en az 8 karakterlik gerekçe girilmelidir.", "validation-error");
        }

        var actorIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var actorRoleId = User.FindFirstValue("admin_role") ?? User.FindFirstValue(ClaimTypes.Role);
        var actorName = User.FindFirstValue("full_name") ?? "admin";
        _ = Guid.TryParse(actorIdStr, out var actorUserId);

        if (!RbacMatrix.CanAssignAdminRole(actorRoleId, actorUserId, userId, request.RoleId))
        {
            var correlationId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
            await auditLogService.WriteAsync(
                AuditLogEntry.Create(
                    actorUserId, actorName, actorRoleId, "edit", AdminModuleIds.YetkiYonetimi,
                    "AdminUserRole", userId.ToString(), request.Reason.Trim(),
                    null, $"{{\"targetRoleId\":\"{request.RoleId}\"}}",
                    correlationId, AuditResult.Rejected, AuditSeverity.Critical),
                cancellationToken);

            return ApiProblemDetailsHelper.Create(
                HttpContext, 403, ApiErrorCodes.Forbidden,
                "Yetki hiyerarşisi ihlali",
                "Bu rolü atama veya kendi yetkinizi yükseltme izniniz bulunmuyor.",
                "forbidden");
        }

        var targetUser = await userManager.FindByIdAsync(userId.ToString());
        if (targetUser is null)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 404, ApiErrorCodes.NotFound,
                "Kullanıcı bulunamadı", "Rol atanacak kullanıcı bulunamadı.", "not-found");
        }

        var previousRole = targetUser.AdminRoleId;
        targetUser.UserType = UserType.Admin;
        targetUser.AdminRoleId = request.RoleId;
        targetUser.UpdatedAtUtc = DateTimeOffset.UtcNow;

        var updateResult = await userManager.UpdateAsync(targetUser);
        if (!updateResult.Succeeded)
        {
            return ApiProblemDetailsHelper.Create(
                HttpContext, 500, ApiErrorCodes.InternalError,
                "Rol güncellenemedi", "Kullanıcı rolü kaydedilirken hata oluştu.", "internal-error");
        }

        var corrId = HttpContext.Items[CorrelationIdMiddleware.HeaderName]?.ToString() ?? string.Empty;
        await auditLogService.WriteAsync(
            AuditLogEntry.Create(
                actorUserId, actorName, actorRoleId, "edit", AdminModuleIds.YetkiYonetimi,
                "AdminUserRole", targetUser.Id.ToString(), request.Reason.Trim(),
                $"{{\"roleId\":\"{previousRole ?? "none"}\"}}",
                $"{{\"roleId\":\"{request.RoleId}\"}}",
                corrId, AuditResult.Success, AuditSeverity.Critical),
            cancellationToken);

        return Ok(new
        {
            userId = targetUser.Id,
            previousRoleId = previousRole,
            roleId = targetUser.AdminRoleId,
            updatedAtUtc = targetUser.UpdatedAtUtc
        });
    }
}

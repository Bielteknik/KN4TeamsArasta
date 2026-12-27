using System.Security.Claims;
using Arasta.Domain.Identity;
using Microsoft.AspNetCore.Authorization;

namespace Arasta.Api.Authorization;

public sealed class AdminPermissionRequirement(string moduleId, string action) : IAuthorizationRequirement
{
    public string ModuleId { get; } = moduleId;
    public string Action { get; } = action;
}

public sealed class AdminRolePolicyRequirement(string minimumOrExactRoleId) : IAuthorizationRequirement
{
    public string RoleId { get; } = minimumOrExactRoleId;
}

public sealed class AdminRbacAuthorizationHandler :
    AuthorizationHandler<AdminPermissionRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        AdminPermissionRequirement requirement)
    {
        if (!IsActiveAdminPrincipal(context.User, out var roleId))
        {
            return Task.CompletedTask;
        }

        if (RbacMatrix.HasPermission(roleId, requirement.ModuleId, requirement.Action))
        {
            context.Succeed(requirement);
        }

        return Task.CompletedTask;
    }

    internal static bool IsActiveAdminPrincipal(ClaimsPrincipal user, out string? roleId)
    {
        roleId = null;
        if (user.Identity?.IsAuthenticated != true) return false;

        var userType = user.FindFirstValue("user_type");
        var isActive = user.FindFirstValue("is_active");
        var accountStatus = user.FindFirstValue("account_status");
        roleId = user.FindFirstValue("admin_role") ?? user.FindFirstValue(ClaimTypes.Role);

        return string.Equals(userType, nameof(UserType.Admin), StringComparison.OrdinalIgnoreCase)
            && string.Equals(isActive, "true", StringComparison.OrdinalIgnoreCase)
            && string.Equals(accountStatus, nameof(AccountStatus.Active), StringComparison.OrdinalIgnoreCase)
            && !string.IsNullOrWhiteSpace(roleId);
    }
}

public sealed class AdminRolePolicyAuthorizationHandler :
    AuthorizationHandler<AdminRolePolicyRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        AdminRolePolicyRequirement requirement)
    {
        if (!AdminRbacAuthorizationHandler.IsActiveAdminPrincipal(context.User, out var roleId))
        {
            return Task.CompletedTask;
        }

        if (string.Equals(roleId, requirement.RoleId, StringComparison.Ordinal) ||
            string.Equals(roleId, AdminRoleIds.PlatformOwner, StringComparison.Ordinal))
        {
            context.Succeed(requirement);
        }

        return Task.CompletedTask;
    }
}

public static class RbacPolicyRegistration
{
    public static void AddArastaRbacPolicies(this AuthorizationOptions options)
    {
        foreach (var role in RbacMatrix.Roles.Values)
        {
            options.AddPolicy(role.AspNetPolicyName, policy =>
                policy.Requirements.Add(new AdminRolePolicyRequirement(role.Id)));
        }

        foreach (var moduleId in AdminModuleIds.All)
        {
            foreach (var action in AdminPermissionActions.All)
            {
                var policyName = RbacMatrix.GetPermissionPolicyName(moduleId, action);
                options.AddPolicy(policyName, policy =>
                    policy.Requirements.Add(new AdminPermissionRequirement(moduleId, action)));
            }
        }
    }
}

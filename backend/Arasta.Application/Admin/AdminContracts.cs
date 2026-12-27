namespace Arasta.Application.Admin;

public sealed record AdminRoleDto(
    string Id,
    string Name,
    string ShortName,
    string AspNetPolicyName,
    int HierarchyLevel,
    IReadOnlyDictionary<string, IReadOnlyList<string>> Permissions);

public sealed record AdminPermissionsResponse(
    IReadOnlyList<string> Modules,
    IReadOnlyList<string> Actions,
    IReadOnlyList<AdminRoleDto> Roles);

public sealed record AdminUserListItemDto(
    Guid Id,
    string FullName,
    string Email,
    string UserType,
    string? RoleId,
    string? RoleName,
    string? Department,
    bool EmailVerified,
    bool SmsEnabled,
    bool IsActive,
    string AccountStatus,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset? LastLoginAtUtc);

public sealed record AssignAdminRoleRequest(
    string RoleId,
    string Reason);

using Arasta.Domain.Audit;
using Arasta.Domain.Identity;

namespace Arasta.UnitTests;

public sealed class RbacAndAuditUnitTests
{
    [Fact]
    public void RbacMatrix_ContainsAll9Roles_And14Modules()
    {
        Assert.Equal(9, RbacMatrix.Roles.Count);
        Assert.Equal(14, AdminModuleIds.All.Count);
        Assert.Equal(8, AdminPermissionActions.All.Count);

        Assert.True(RbacMatrix.Roles.ContainsKey(AdminRoleIds.PlatformOwner));
        Assert.True(RbacMatrix.Roles.ContainsKey(AdminRoleIds.SuperAdmin));
        Assert.True(RbacMatrix.Roles.ContainsKey(AdminRoleIds.OperationsManager));
        Assert.True(RbacMatrix.Roles.ContainsKey(AdminRoleIds.VendorApprover));
        Assert.True(RbacMatrix.Roles.ContainsKey(AdminRoleIds.ProductModerator));
        Assert.True(RbacMatrix.Roles.ContainsKey(AdminRoleIds.FinanceManager));
        Assert.True(RbacMatrix.Roles.ContainsKey(AdminRoleIds.CustomerSupport));
        Assert.True(RbacMatrix.Roles.ContainsKey(AdminRoleIds.ContentEditor));
        Assert.True(RbacMatrix.Roles.ContainsKey(AdminRoleIds.ReportingAnalyst));
    }

    [Fact]
    public void SuperAdmin_CannotDeleteOrApprove_SystemSettingsOrPermissions()
    {
        Assert.True(RbacMatrix.HasPermission(AdminRoleIds.SuperAdmin, AdminModuleIds.YetkiYonetimi, AdminPermissionActions.View));
        Assert.True(RbacMatrix.HasPermission(AdminRoleIds.SuperAdmin, AdminModuleIds.YetkiYonetimi, AdminPermissionActions.Edit));
        Assert.False(RbacMatrix.HasPermission(AdminRoleIds.SuperAdmin, AdminModuleIds.YetkiYonetimi, AdminPermissionActions.Delete));
        Assert.False(RbacMatrix.HasPermission(AdminRoleIds.SuperAdmin, AdminModuleIds.YetkiYonetimi, AdminPermissionActions.Approve));
        Assert.False(RbacMatrix.HasPermission(AdminRoleIds.SuperAdmin, AdminModuleIds.SistemAyarlari, AdminPermissionActions.Delete));
    }

    [Fact]
    public void RoleAssignmentHierarchy_PreventsSelfElevation_AndEnforcesPlatformOwnerBoundary()
    {
        var actorId = Guid.NewGuid();
        var targetId = Guid.NewGuid();

        // Self-assignment is always forbidden
        Assert.False(RbacMatrix.CanAssignAdminRole(AdminRoleIds.PlatformOwner, actorId, actorId, AdminRoleIds.PlatformOwner));
        Assert.False(RbacMatrix.CanAssignAdminRole(AdminRoleIds.SuperAdmin, actorId, actorId, AdminRoleIds.PlatformOwner));

        // PlatformOwner can assign any role to another user
        Assert.True(RbacMatrix.CanAssignAdminRole(AdminRoleIds.PlatformOwner, actorId, targetId, AdminRoleIds.SuperAdmin));
        Assert.True(RbacMatrix.CanAssignAdminRole(AdminRoleIds.PlatformOwner, actorId, targetId, AdminRoleIds.PlatformOwner));

        // SuperAdmin can assign specialist roles (< 90), but NOT SuperAdmin or PlatformOwner
        Assert.True(RbacMatrix.CanAssignAdminRole(AdminRoleIds.SuperAdmin, actorId, targetId, AdminRoleIds.OperationsManager));
        Assert.False(RbacMatrix.CanAssignAdminRole(AdminRoleIds.SuperAdmin, actorId, targetId, AdminRoleIds.SuperAdmin));
        Assert.False(RbacMatrix.CanAssignAdminRole(AdminRoleIds.SuperAdmin, actorId, targetId, AdminRoleIds.PlatformOwner));

        // Specialist roles cannot assign any role
        Assert.False(RbacMatrix.CanAssignAdminRole(AdminRoleIds.OperationsManager, actorId, targetId, AdminRoleIds.ReportingAnalyst));
    }

    [Fact]
    public void AuditLogEntry_Create_SetsUtcTimestampAndImmutableFields()
    {
        var actorId = Guid.NewGuid();
        var entry = AuditLogEntry.Create(
            actorId, "Selim Karahan", AdminRoleIds.PlatformOwner,
            "edit", AdminModuleIds.YetkiYonetimi, "AdminUserRole", "user-123",
            "Rol yükseltme onayı", "{\"roleId\":\"customer_support\"}", "{\"roleId\":\"operations_manager\"}",
            "corr-12345678", AuditResult.Success, AuditSeverity.Critical);

        Assert.NotEqual(Guid.Empty, entry.Id);
        Assert.Equal(actorId, entry.ActorUserId);
        Assert.Equal("corr-12345678", entry.CorrelationId);
        Assert.Equal(AuditResult.Success, entry.Result);
        Assert.Equal(AuditSeverity.Critical, entry.Severity);
        Assert.True(entry.TimestampUtc <= DateTimeOffset.UtcNow);
    }

    [Fact]
    public void AuditSnapshotSanitizer_MasksPiiAndRedactsSecrets()
    {
        var raw = "{\"email\":\"ayse.demir@arasta.org.tr\",\"phone\":\"05551234567\",\"password\":\"Secret123\",\"iban\":\"TR123456\"}";
        var sanitized = AuditSnapshotSanitizer.SanitizeJson(raw);

        Assert.NotNull(sanitized);
        Assert.DoesNotContain("ayse.demir@arasta.org.tr", sanitized);
        Assert.DoesNotContain("05551234567", sanitized);
        Assert.DoesNotContain("Secret123", sanitized);
        Assert.DoesNotContain("TR123456", sanitized);
        Assert.Contains("a***@arasta.org.tr", sanitized);
        Assert.Contains("[REDACTED]", sanitized);
    }
}

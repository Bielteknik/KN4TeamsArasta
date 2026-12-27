namespace Arasta.Domain.Identity;

public static class AdminRoleIds
{
    public const string PlatformOwner = "platform_owner";
    public const string SuperAdmin = "super_admin";
    public const string OperationsManager = "operations_manager";
    public const string FinanceManager = "finance_manager";
    public const string VendorApprover = "vendor_approver";
    public const string ProductModerator = "product_moderator";
    public const string CustomerSupport = "customer_support";
    public const string ContentEditor = "content_editor";
    public const string ReportingAnalyst = "reporting_analyst";
}

public static class AdminModuleIds
{
    public const string GenelBakis = "genel-bakis";
    public const string Ureticiler = "ureticiler";
    public const string Urunler = "urunler";
    public const string Siparisler = "siparisler";
    public const string Finans = "finans";
    public const string Musteriler = "musteriler";
    public const string Icerik = "icerik";
    public const string CarsiKoleksiyonlar = "carsi-koleksiyonlar";
    public const string Kampanyalar = "kampanyalar";
    public const string MesajlarDestek = "mesajlar-destek";
    public const string YetkiYonetimi = "yetki-yonetimi";
    public const string SistemAyarlari = "sistem-ayarlari";
    public const string DenetimKayitlari = "denetim-kayitlari";
    public const string Raporlar = "raporlar";

    public static readonly IReadOnlyList<string> All =
    [
        GenelBakis, Ureticiler, Urunler, Siparisler, Finans, Musteriler, Icerik,
        CarsiKoleksiyonlar, Kampanyalar, MesajlarDestek, YetkiYonetimi,
        SistemAyarlari, DenetimKayitlari, Raporlar
    ];
}

public static class AdminPermissionActions
{
    public const string View = "view";
    public const string Create = "create";
    public const string Edit = "edit";
    public const string Approve = "approve";
    public const string Reject = "reject";
    public const string Delete = "delete";
    public const string Export = "export";
    public const string FinancialAction = "financial_action";

    public static readonly IReadOnlyList<string> All =
    [
        View, Create, Edit, Approve, Reject, Delete, Export, FinancialAction
    ];
}

public sealed record AdminRoleSpec(
    string Id,
    string Name,
    string ShortName,
    string AspNetPolicyName,
    int HierarchyLevel,
    IReadOnlyDictionary<string, IReadOnlyList<string>> Permissions);

public static class RbacMatrix
{
    private static IReadOnlyDictionary<string, IReadOnlyList<string>> FullPermissions()
        => AdminModuleIds.All.ToDictionary(m => m, _ => AdminPermissionActions.All);

    private static IReadOnlyDictionary<string, IReadOnlyList<string>> BuildSuperAdminPermissions()
    {
        var dict = AdminModuleIds.All.ToDictionary(m => m, _ => AdminPermissionActions.All);
        dict[AdminModuleIds.SistemAyarlari] = [AdminPermissionActions.View, AdminPermissionActions.Edit, AdminPermissionActions.Export];
        dict[AdminModuleIds.YetkiYonetimi] = [AdminPermissionActions.View, AdminPermissionActions.Create, AdminPermissionActions.Edit, AdminPermissionActions.Export];
        return dict;
    }

    public static readonly IReadOnlyDictionary<string, AdminRoleSpec> Roles =
        new Dictionary<string, AdminRoleSpec>(StringComparer.Ordinal)
        {
            [AdminRoleIds.PlatformOwner] = new(
                AdminRoleIds.PlatformOwner, "Platform Sahibi", "Platform Sahibi",
                "Arasta.Policy.PlatformOwner", 100, FullPermissions()),
            [AdminRoleIds.SuperAdmin] = new(
                AdminRoleIds.SuperAdmin, "Süper Yönetici", "Süper Yönetici",
                "Arasta.Policy.SuperAdmin", 90, BuildSuperAdminPermissions()),
            [AdminRoleIds.OperationsManager] = new(
                AdminRoleIds.OperationsManager, "Operasyon Yöneticisi", "Operasyon Yön.",
                "Arasta.Policy.OperationsManager", 75,
                new Dictionary<string, IReadOnlyList<string>>
                {
                    [AdminModuleIds.GenelBakis] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                    [AdminModuleIds.Ureticiler] = [AdminPermissionActions.View, AdminPermissionActions.Edit, AdminPermissionActions.Approve, AdminPermissionActions.Reject, AdminPermissionActions.Export],
                    [AdminModuleIds.Urunler] = [AdminPermissionActions.View, AdminPermissionActions.Edit, AdminPermissionActions.Approve, AdminPermissionActions.Reject, AdminPermissionActions.Export],
                    [AdminModuleIds.Siparisler] = [AdminPermissionActions.View, AdminPermissionActions.Edit, AdminPermissionActions.Approve, AdminPermissionActions.Reject, AdminPermissionActions.Export],
                    [AdminModuleIds.Finans] = [AdminPermissionActions.View],
                    [AdminModuleIds.Musteriler] = [AdminPermissionActions.View, AdminPermissionActions.Edit],
                    [AdminModuleIds.CarsiKoleksiyonlar] = [AdminPermissionActions.View, AdminPermissionActions.Create, AdminPermissionActions.Edit],
                    [AdminModuleIds.Kampanyalar] = [AdminPermissionActions.View, AdminPermissionActions.Create, AdminPermissionActions.Edit],
                    [AdminModuleIds.MesajlarDestek] = [AdminPermissionActions.View, AdminPermissionActions.Create, AdminPermissionActions.Edit],
                    [AdminModuleIds.DenetimKayitlari] = [AdminPermissionActions.View],
                    [AdminModuleIds.Raporlar] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                }),
            [AdminRoleIds.FinanceManager] = new(
                AdminRoleIds.FinanceManager, "Finans Yöneticisi", "Finans Yön.",
                "Arasta.Policy.FinanceManager", 70,
                new Dictionary<string, IReadOnlyList<string>>
                {
                    [AdminModuleIds.GenelBakis] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                    [AdminModuleIds.Ureticiler] = [AdminPermissionActions.View],
                    [AdminModuleIds.Siparisler] = [AdminPermissionActions.View, AdminPermissionActions.Export, AdminPermissionActions.FinancialAction],
                    [AdminModuleIds.Finans] = [AdminPermissionActions.View, AdminPermissionActions.Edit, AdminPermissionActions.Approve, AdminPermissionActions.Export, AdminPermissionActions.FinancialAction],
                    [AdminModuleIds.Kampanyalar] = [AdminPermissionActions.View, AdminPermissionActions.Approve],
                    [AdminModuleIds.DenetimKayitlari] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                    [AdminModuleIds.Raporlar] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                }),
            [AdminRoleIds.VendorApprover] = new(
                AdminRoleIds.VendorApprover, "Üretici Onay Yetkilisi", "Üretici Onay",
                "Arasta.Policy.VendorApprover", 60,
                new Dictionary<string, IReadOnlyList<string>>
                {
                    [AdminModuleIds.GenelBakis] = [AdminPermissionActions.View],
                    [AdminModuleIds.Ureticiler] = [AdminPermissionActions.View, AdminPermissionActions.Edit, AdminPermissionActions.Approve, AdminPermissionActions.Reject, AdminPermissionActions.Export],
                    [AdminModuleIds.Urunler] = [AdminPermissionActions.View],
                    [AdminModuleIds.MesajlarDestek] = [AdminPermissionActions.View, AdminPermissionActions.Create],
                    [AdminModuleIds.DenetimKayitlari] = [AdminPermissionActions.View],
                }),
            [AdminRoleIds.ProductModerator] = new(
                AdminRoleIds.ProductModerator, "Ürün Moderatörü", "Ürün Moderatörü",
                "Arasta.Policy.ProductModerator", 55,
                new Dictionary<string, IReadOnlyList<string>>
                {
                    [AdminModuleIds.GenelBakis] = [AdminPermissionActions.View],
                    [AdminModuleIds.Ureticiler] = [AdminPermissionActions.View],
                    [AdminModuleIds.Urunler] = [AdminPermissionActions.View, AdminPermissionActions.Edit, AdminPermissionActions.Approve, AdminPermissionActions.Reject],
                    [AdminModuleIds.CarsiKoleksiyonlar] = [AdminPermissionActions.View],
                    [AdminModuleIds.DenetimKayitlari] = [AdminPermissionActions.View],
                }),
            [AdminRoleIds.CustomerSupport] = new(
                AdminRoleIds.CustomerSupport, "Müşteri Destek Yetkilisi", "Müşteri Destek",
                "Arasta.Policy.CustomerSupport", 50,
                new Dictionary<string, IReadOnlyList<string>>
                {
                    [AdminModuleIds.GenelBakis] = [AdminPermissionActions.View],
                    [AdminModuleIds.Ureticiler] = [AdminPermissionActions.View],
                    [AdminModuleIds.Urunler] = [AdminPermissionActions.View],
                    [AdminModuleIds.Siparisler] = [AdminPermissionActions.View, AdminPermissionActions.Edit],
                    [AdminModuleIds.Musteriler] = [AdminPermissionActions.View, AdminPermissionActions.Edit],
                    [AdminModuleIds.MesajlarDestek] = [AdminPermissionActions.View, AdminPermissionActions.Create, AdminPermissionActions.Edit],
                }),
            [AdminRoleIds.ContentEditor] = new(
                AdminRoleIds.ContentEditor, "İçerik Editörü", "İçerik Editörü",
                "Arasta.Policy.ContentEditor", 50,
                new Dictionary<string, IReadOnlyList<string>>
                {
                    [AdminModuleIds.GenelBakis] = [AdminPermissionActions.View],
                    [AdminModuleIds.Urunler] = [AdminPermissionActions.View],
                    [AdminModuleIds.Icerik] = [AdminPermissionActions.View, AdminPermissionActions.Create, AdminPermissionActions.Edit, AdminPermissionActions.Approve, AdminPermissionActions.Delete],
                    [AdminModuleIds.CarsiKoleksiyonlar] = [AdminPermissionActions.View, AdminPermissionActions.Create, AdminPermissionActions.Edit, AdminPermissionActions.Approve],
                    [AdminModuleIds.Kampanyalar] = [AdminPermissionActions.View, AdminPermissionActions.Create, AdminPermissionActions.Edit],
                }),
            [AdminRoleIds.ReportingAnalyst] = new(
                AdminRoleIds.ReportingAnalyst, "Raporlama Yetkilisi", "Raporlama",
                "Arasta.Policy.ReportingAnalyst", 40,
                new Dictionary<string, IReadOnlyList<string>>
                {
                    [AdminModuleIds.GenelBakis] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                    [AdminModuleIds.Ureticiler] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                    [AdminModuleIds.Urunler] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                    [AdminModuleIds.Siparisler] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                    [AdminModuleIds.Finans] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                    [AdminModuleIds.Musteriler] = [AdminPermissionActions.View],
                    [AdminModuleIds.DenetimKayitlari] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                    [AdminModuleIds.Raporlar] = [AdminPermissionActions.View, AdminPermissionActions.Export],
                }),
        };

    public static string GetPermissionPolicyName(string moduleId, string action)
        => $"Arasta.Permission.{moduleId}.{action}";

    public static bool HasPermission(string? roleId, string moduleId, string action)
    {
        if (string.IsNullOrWhiteSpace(roleId)) return false;
        if (!Roles.TryGetValue(roleId, out var role)) return false;
        return role.Permissions.TryGetValue(moduleId, out var actions) && actions.Contains(action);
    }

    public static bool CanAssignAdminRole(
        string? actorRoleId,
        Guid actorUserId,
        Guid targetUserId,
        string targetRoleId)
    {
        if (string.IsNullOrWhiteSpace(actorRoleId) || !Roles.ContainsKey(targetRoleId))
            return false;

        // Users cannot elevate or modify their own role
        if (actorUserId == targetUserId)
            return false;

        if (actorRoleId == AdminRoleIds.PlatformOwner)
            return true;

        if (actorRoleId == AdminRoleIds.SuperAdmin)
        {
            var targetSpec = Roles[targetRoleId];
            return targetSpec.HierarchyLevel < Roles[AdminRoleIds.SuperAdmin].HierarchyLevel;
        }

        return false;
    }
}

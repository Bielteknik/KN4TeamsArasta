import {
  AdminModuleId,
  AdminNavModuleItem,
  AdminPermissionAction,
  AdminPermissionKey,
  AdminRoleDefinition,
  AdminRoleId,
  AdminUserSession,
} from '../types/admin';

// ============================================================
// ACTION & MODULE CATALOGS
// ============================================================

export const ADMIN_ACTION_LABELS: Record<AdminPermissionAction, string> = {
  view: 'Görüntüleme',
  create: 'Oluşturma',
  edit: 'Düzenleme',
  approve: 'Onaylama',
  reject: 'Reddetme',
  delete: 'Silme',
  export: 'Dışa Aktarma',
  financial_action: 'Finansal İşlem',
};

export const ALL_ADMIN_ACTIONS: AdminPermissionAction[] = [
  'view',
  'create',
  'edit',
  'approve',
  'reject',
  'delete',
  'export',
  'financial_action',
];

export const ADMIN_NAVIGATION_MODULES: AdminNavModuleItem[] = [
  {
    id: 'genel-bakis',
    label: 'Genel Bakış',
    shortLabel: 'Genel Bakış',
    group: 'Operasyon',
    phaseStatus: 'active',
  },
  {
    id: 'ureticiler',
    label: 'Üreticiler',
    shortLabel: 'Üreticiler',
    group: 'Operasyon',
    phaseStatus: 'active',
    subItems: [
      { id: 'v-all', label: 'Üretici Listesi', moduleId: 'ureticiler', subView: 'tumu' },
      { id: 'v-pending', label: 'Başvuru Bekleyenler', moduleId: 'ureticiler', subView: 'bekleyenler' },
      { id: 'v-approved', label: 'Onaylananlar', moduleId: 'ureticiler', subView: 'onaylananlar' },
      { id: 'v-rejected', label: 'Reddedilenler', moduleId: 'ureticiler', subView: 'reddedilenler' },
      { id: 'v-suspended', label: 'Askıya Alınanlar', moduleId: 'ureticiler', subView: 'askiya-alinanlar' },
    ],
  },
  {
    id: 'urunler',
    label: 'Ürünler',
    shortLabel: 'Ürünler',
    group: 'Operasyon',
    phaseStatus: 'active',
    subItems: [
      { id: 'p-all', label: 'Tüm Ürünler', moduleId: 'urunler', subView: 'tumu' },
      { id: 'p-pending', label: 'Onay Bekleyenler', moduleId: 'urunler', subView: 'bekleyenler' },
      { id: 'p-approved', label: 'Yayındaki Ürünler', moduleId: 'urunler', subView: 'yayinda' },
      { id: 'p-rejected', label: 'Reddedilenler', moduleId: 'urunler', subView: 'reddedilenler' },
    ],
  },
  {
    id: 'siparisler',
    label: 'Siparişler',
    shortLabel: 'Siparişler',
    group: 'Operasyon',
    phaseStatus: 'active',
    subItems: [
      { id: 'o-master', label: 'Ana Siparişler', moduleId: 'siparisler', subView: 'ana-siparisler' },
      { id: 'o-sub', label: 'Üretici Alt Siparişleri', moduleId: 'siparisler', subView: 'alt-siparisler' },
      { id: 'o-returns', label: 'İptal ve İade Talepleri', moduleId: 'siparisler', subView: 'iptal-iade' },
    ],
  },
  {
    id: 'finans',
    label: 'Finans ve Hakedişler',
    shortLabel: 'Finans',
    group: 'Ticaret & İçerik',
    phaseStatus: 'active',
    subItems: [
      { id: 'f-overview', label: 'Finans Genel Bakış', moduleId: 'finans', subView: 'ozet' },
      { id: 'f-balances', label: 'Üretici Bakiyeleri', moduleId: 'finans', subView: 'bakiyeler' },
      { id: 'f-commissions', label: 'Komisyon Hareketleri', moduleId: 'finans', subView: 'komisyonlar' },
      { id: 'f-payouts', label: 'Hakediş Hareketleri', moduleId: 'finans', subView: 'hakedisler' },
      { id: 'f-periods', label: 'Ödeme Dönemleri', moduleId: 'finans', subView: 'donemler' },
      { id: 'f-deductions', label: 'İade ve Kesintiler', moduleId: 'finans', subView: 'kesintiler' },
      { id: 'f-recon', label: 'Mutabakat Listesi', moduleId: 'finans', subView: 'mutabakat' },
    ],
  },
  {
    id: 'musteriler',
    label: 'Müşteriler',
    shortLabel: 'Müşteriler',
    group: 'Ticaret & İçerik',
    phaseStatus: 'active',
  },
  {
    id: 'icerik',
    label: 'İçerik Yönetimi',
    shortLabel: 'İçerik',
    group: 'Ticaret & İçerik',
    phaseStatus: 'active',
    subItems: [
      { id: 'c-all', label: 'Tüm İçerikler', moduleId: 'icerik', subView: 'tumu' },
      { id: 'c-stories', label: 'Hikâyeler & Editoryal', moduleId: 'icerik', subView: 'hikayeler' },
      { id: 'c-guides', label: 'Atölyeler & Rehberler', moduleId: 'icerik', subView: 'rehberler' },
      { id: 'c-showcases', label: 'Özel Vitrin & Seçkiler', moduleId: 'icerik', subView: 'vitrinler' },
    ],
  },
  {
    id: 'carsi-koleksiyonlar',
    label: 'Çarşı ve Koleksiyonlar',
    shortLabel: 'Çarşı & Koleksiyon',
    group: 'Ticaret & İçerik',
    phaseStatus: 'active',
    subItems: [
      { id: 'b-cats', label: 'Kategori Yönetimi', moduleId: 'carsi-koleksiyonlar', subView: 'kategoriler' },
      { id: 'b-cols', label: 'Koleksiyon Yönetimi', moduleId: 'carsi-koleksiyonlar', subView: 'koleksiyonlar' },
      { id: 'b-showcase', label: 'Ana Sayfa Vitrin Sırası', moduleId: 'carsi-koleksiyonlar', subView: 'vitrin-sirasi' },
    ],
  },
  {
    id: 'kampanyalar',
    label: 'Kampanyalar',
    shortLabel: 'Kampanyalar',
    group: 'Ticaret & İçerik',
    phaseStatus: 'active',
    subItems: [
      { id: 'k-coupons', label: 'Kupon Listesi', moduleId: 'kampanyalar', subView: 'kuponlar' },
      { id: 'k-usage', label: 'Kullanım Geçmişi', moduleId: 'kampanyalar', subView: 'kullanim-gecmisi' },
    ],
  },
  {
    id: 'mesajlar-destek',
    label: 'Mesajlar ve Destek',
    shortLabel: 'Mesajlar & Destek',
    group: 'Ticaret & İçerik',
    phaseStatus: 'active',
    subItems: [
      { id: 's-all', label: 'Tüm Talepler', moduleId: 'mesajlar-destek', subView: 'tumu' },
      { id: 's-open', label: 'Açık & İşlemde', moduleId: 'mesajlar-destek', subView: 'acik' },
      { id: 's-disputes', label: 'Şikâyet & Anlaşmazlık', moduleId: 'mesajlar-destek', subView: 'anlasmazlik' },
    ],
  },
  {
    id: 'yetki-yonetimi',
    label: 'Kullanıcı ve Yetki Yönetimi',
    shortLabel: 'Yetki Yönetimi',
    group: 'Yönetişim & Sistem',
    phaseStatus: 'read_only_preview',
  },
  {
    id: 'sistem-ayarlari',
    label: 'Sistem Ayarları',
    shortLabel: 'Sistem Ayarları',
    group: 'Yönetişim & Sistem',
    phaseStatus: 'read_only_preview',
  },
  {
    id: 'denetim-kayitlari',
    label: 'Denetim Kayıtları',
    shortLabel: 'Denetim Kayıtları',
    group: 'Yönetişim & Sistem',
    phaseStatus: 'active',
  },
  {
    id: 'raporlar',
    label: 'Raporlar',
    shortLabel: 'Raporlar',
    group: 'Yönetişim & Sistem',
    phaseStatus: 'active',
    subItems: [
      { id: 'r-sales', label: 'Satış Raporu', moduleId: 'raporlar', subView: 'sales' },
      { id: 'r-orders', label: 'Sipariş Raporu', moduleId: 'raporlar', subView: 'orders' },
      { id: 'r-vendors', label: 'Üretici Performansı', moduleId: 'raporlar', subView: 'vendors' },
      { id: 'r-products', label: 'Ürün Performansı', moduleId: 'raporlar', subView: 'products' },
      { id: 'r-comm', label: 'Komisyon Raporu', moduleId: 'raporlar', subView: 'commission' },
      { id: 'r-returns', label: 'İade & İptal Raporu', moduleId: 'raporlar', subView: 'returns' },
      { id: 'r-camp', label: 'Kampanya Kullanımı', moduleId: 'raporlar', subView: 'campaigns' },
    ],
  },
];

export const ALL_ADMIN_MODULES: AdminModuleId[] = ADMIN_NAVIGATION_MODULES.map(
  (m) => m.id
);

const FULL_PERMISSIONS: Partial<Record<AdminModuleId, AdminPermissionAction[]>> =
  Object.fromEntries(
    ALL_ADMIN_MODULES.map((m) => [m, [...ALL_ADMIN_ACTIONS]])
  );

const SUPER_ADMIN_PERMISSIONS: Partial<
  Record<AdminModuleId, AdminPermissionAction[]>
> = {
  ...FULL_PERMISSIONS,
  'sistem-ayarlari': ['view', 'edit', 'export'],
  'yetki-yonetimi': ['view', 'create', 'edit', 'export'],
};

// ============================================================
// 9 PLATFORM ADMIN ROLES (SEPARATE ROLE & PERMISSION ARCHITECTURE)
// ============================================================

export const ADMIN_ROLES: Record<AdminRoleId, AdminRoleDefinition> = {
  platform_owner: {
    id: 'platform_owner',
    name: 'Platform Sahibi',
    shortName: 'Platform Sahibi',
    description:
      'Tüm modüllerde tam yetki, sistem politikaları, rol atama ve finansal onay yetkisi.',
    aspnetPolicyName: 'Arasta.Policy.PlatformOwner',
    hierarchyLevel: 100,
    permissions: FULL_PERMISSIONS,
  },
  super_admin: {
    id: 'super_admin',
    name: 'Süper Yönetici',
    shortName: 'Süper Yönetici',
    description:
      'Operasyon, üretici, ürün, sipariş, finans ve kullanıcı yetki yönetiminde geniş kapsamlı yönetim yetkisi.',
    aspnetPolicyName: 'Arasta.Policy.SuperAdmin',
    hierarchyLevel: 90,
    permissions: SUPER_ADMIN_PERMISSIONS,
  },
  operations_manager: {
    id: 'operations_manager',
    name: 'Operasyon Yöneticisi',
    shortName: 'Operasyon Yön.',
    description:
      'Üretici başvuruları, ürün moderasyonu, sipariş/teslimat takibi ve müşteri destek operasyonlarını yönetir.',
    aspnetPolicyName: 'Arasta.Policy.OperationsManager',
    hierarchyLevel: 75,
    permissions: {
      'genel-bakis': ['view', 'export'],
      ureticiler: ['view', 'edit', 'approve', 'reject', 'export'],
      urunler: ['view', 'edit', 'approve', 'reject', 'export'],
      siparisler: ['view', 'edit', 'approve', 'reject', 'export'],
      finans: ['view'],
      musteriler: ['view', 'edit'],
      'carsi-koleksiyonlar': ['view', 'create', 'edit'],
      kampanyalar: ['view', 'create', 'edit'],
      'mesajlar-destek': ['view', 'create', 'edit'],
      'denetim-kayitlari': ['view'],
      raporlar: ['view', 'export'],
    },
  },
  vendor_approver: {
    id: 'vendor_approver',
    name: 'Üretici Onay Yetkilisi',
    shortName: 'Üretici Onay',
    description:
      'Üretici başvurularını inceler, belge doğrulaması yapar; üreticileri onaylar, reddeder veya askıya alır.',
    aspnetPolicyName: 'Arasta.Policy.VendorApprover',
    hierarchyLevel: 60,
    permissions: {
      'genel-bakis': ['view'],
      ureticiler: ['view', 'edit', 'approve', 'reject', 'export'],
      urunler: ['view'],
      'mesajlar-destek': ['view', 'create'],
      'denetim-kayitlari': ['view'],
    },
  },
  product_moderator: {
    id: 'product_moderator',
    name: 'Ürün Moderatörü',
    shortName: 'Ürün Moderatörü',
    description:
      'El emeği ürün listelemelerini kalite, görsel ve içerik standartlarına göre onaylar veya gerekçeli reddeder.',
    aspnetPolicyName: 'Arasta.Policy.ProductModerator',
    hierarchyLevel: 55,
    permissions: {
      'genel-bakis': ['view'],
      ureticiler: ['view'],
      urunler: ['view', 'edit', 'approve', 'reject'],
      'carsi-koleksiyonlar': ['view'],
      'denetim-kayitlari': ['view'],
    },
  },
  finance_manager: {
    id: 'finance_manager',
    name: 'Finans Yöneticisi',
    shortName: 'Finans Yön.',
    description:
      'Komisyon gelirleri, üretici hakedişleri, iade mahsuplaşmaları ve finansal dışa aktarımları yönetir.',
    aspnetPolicyName: 'Arasta.Policy.FinanceManager',
    hierarchyLevel: 70,
    permissions: {
      'genel-bakis': ['view', 'export'],
      ureticiler: ['view'],
      siparisler: ['view', 'export', 'financial_action'],
      finans: ['view', 'edit', 'approve', 'export', 'financial_action'],
      kampanyalar: ['view', 'approve'],
      'denetim-kayitlari': ['view', 'export'],
      raporlar: ['view', 'export'],
    },
  },
  customer_support: {
    id: 'customer_support',
    name: 'Müşteri Destek Yetkilisi',
    shortName: 'Müşteri Destek',
    description:
      'Sipariş takibi, iptal/iade kayıtları, müşteri profilleri ve mesajlaşma/destek taleplerini yürütür.',
    aspnetPolicyName: 'Arasta.Policy.CustomerSupport',
    hierarchyLevel: 50,
    permissions: {
      'genel-bakis': ['view'],
      ureticiler: ['view'],
      urunler: ['view'],
      siparisler: ['view', 'edit'],
      musteriler: ['view', 'edit'],
      'mesajlar-destek': ['view', 'create', 'edit'],
    },
  },
  content_editor: {
    id: 'content_editor',
    name: 'İçerik Editörü',
    shortName: 'İçerik Editörü',
    description:
      'ARASTA Dergi hikâyeleri, Atölyeler/Öğrenme rehberleri, özel vitrinler ve koleksiyon kürasyonunu yönetir.',
    aspnetPolicyName: 'Arasta.Policy.ContentEditor',
    hierarchyLevel: 50,
    permissions: {
      'genel-bakis': ['view'],
      urunler: ['view'],
      icerik: ['view', 'create', 'edit', 'approve', 'delete'],
      'carsi-koleksiyonlar': ['view', 'create', 'edit', 'approve'],
      kampanyalar: ['view', 'create', 'edit'],
    },
  },
  reporting_analyst: {
    id: 'reporting_analyst',
    name: 'Raporlama Yetkilisi',
    shortName: 'Raporlama',
    description:
      'Salt okunur analitik, finansal özetler, sipariş metrikleri ve CSV/rapor dışa aktarım yetkisine sahiptir.',
    aspnetPolicyName: 'Arasta.Policy.ReportingAnalyst',
    hierarchyLevel: 40,
    permissions: {
      'genel-bakis': ['view', 'export'],
      ureticiler: ['view', 'export'],
      urunler: ['view', 'export'],
      siparisler: ['view', 'export'],
      finans: ['view', 'export'],
      musteriler: ['view'],
      'denetim-kayitlari': ['view', 'export'],
      raporlar: ['view', 'export'],
    },
  },
};

export const ADMIN_ROLE_LIST: AdminRoleDefinition[] = Object.values(ADMIN_ROLES).sort(
  (a, b) => b.hierarchyLevel - a.hierarchyLevel
);

// ============================================================
// PERMISSION EVALUATION & ACTION GUARD
// ============================================================

export function getRoleModuleActions(
  roleId: AdminRoleId,
  moduleId: AdminModuleId
): AdminPermissionAction[] {
  return ADMIN_ROLES[roleId]?.permissions[moduleId] ?? [];
}

export function roleHasPermission(
  roleId: AdminRoleId,
  moduleId: AdminModuleId,
  action: AdminPermissionAction
): boolean {
  return getRoleModuleActions(roleId, moduleId).includes(action);
}

export function hasAdminPermission(
  session: AdminUserSession | null | undefined,
  moduleId: AdminModuleId,
  action: AdminPermissionAction
): boolean {
  if (!session || !session.user.isActive) return false;
  return roleHasPermission(session.user.roleId, moduleId, action);
}

export function canAccessAdminModule(
  session: AdminUserSession | null | undefined,
  moduleId: AdminModuleId
): boolean {
  return hasAdminPermission(session, moduleId, 'view');
}

export function getAccessibleModules(
  session: AdminUserSession | null | undefined
): AdminNavModuleItem[] {
  if (!session || !session.user.isActive) return [];
  return ADMIN_NAVIGATION_MODULES.filter((mod) =>
    canAccessAdminModule(session, mod.id)
  );
}

export function buildPermissionKey(
  moduleId: AdminModuleId,
  action: AdminPermissionAction
): AdminPermissionKey {
  return `${moduleId}:${action}`;
}

export function getModuleLabel(moduleId: AdminModuleId): string {
  return (
    ADMIN_NAVIGATION_MODULES.find((m) => m.id === moduleId)?.label ?? moduleId
  );
}

/**
 * Action-layer RBAC guard (client-side prototype counterpart to ASP.NET Core [Authorize(Policy = "...")]).
 * Throws a structured Turkish authorization error if the active session lacks permission.
 */
export function assertAdminPermission(
  session: AdminUserSession | null | undefined,
  moduleId: AdminModuleId,
  action: AdminPermissionAction
): void {
  if (!session) {
    throw new Error(
      'Yetkisiz erişim: Bu işlem için yetkili ARASTA Platform Yönetim Merkezi oturumu gereklidir.'
    );
  }
  if (!session.user.isActive) {
    throw new Error(
      'Hesap pasif: Oturum açan yönetici hesabı devre dışı bırakılmıştır.'
    );
  }
  if (!roleHasPermission(session.user.roleId, moduleId, action)) {
    throw new Error(
      `Yetki kısıtı (${buildPermissionKey(moduleId, action)}): "${session.role.name}" rolü "${getModuleLabel(moduleId)}" modülünde "${ADMIN_ACTION_LABELS[action]}" işlemi yapamaz.`
    );
  }
}

export function isValidAdminModuleId(value: string): value is AdminModuleId {
  return ALL_ADMIN_MODULES.includes(value as AdminModuleId);
}

/**
 * Role-assignment hierarchy guard:
 * - Only platform_owner may assign or modify platform_owner / super_admin roles.
 * - super_admin may assign specialist roles strictly below hierarchyLevel 90.
 * - No other role may assign admin roles.
 */
export function canAssignAdminRole(
  actorRoleId: AdminRoleId,
  targetRoleId: AdminRoleId
): boolean {
  const actor = ADMIN_ROLES[actorRoleId];
  const target = ADMIN_ROLES[targetRoleId];
  if (!actor || !target) return false;

  if (actorRoleId === 'platform_owner') {
    return true;
  }
  if (actorRoleId === 'super_admin') {
    return (
      targetRoleId !== 'platform_owner' &&
      targetRoleId !== 'super_admin' &&
      target.hierarchyLevel < actor.hierarchyLevel
    );
  }
  return false;
}

export function assertCanAssignAdminRole(
  session: AdminUserSession | null | undefined,
  targetRoleId: AdminRoleId
): void {
  assertAdminPermission(session, 'yetki-yonetimi', 'edit');
  if (!session) return;
  if (!canAssignAdminRole(session.user.roleId, targetRoleId)) {
    throw new Error(
      `Rol hiyerarşisi kısıtı: "${session.role.name}" rolü "${ADMIN_ROLES[targetRoleId]?.name ?? targetRoleId}" rolünü atayamaz.`
    );
  }
}

export function getAspNetPolicyForPermission(
  moduleId: AdminModuleId,
  action: AdminPermissionAction
): string {
  return `Arasta.Permission.${moduleId}.${action}`;
}

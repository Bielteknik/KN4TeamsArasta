import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileSearch,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Percent,
  Settings,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdminAuditLogEntry,
  AdminCampaignCoupon,
  AdminCampaignUsageRecord,
  AdminCategoryConfig,
  AdminCmsContentItem,
  AdminCollectionRecord,
  AdminCommissionConfig,
  AdminContentStatus,
  AdminCustomerAccountStatus,
  AdminCustomerRecord,
  AdminFinancialLedgerEntry,
  AdminModuleId,
  AdminPayoutPeriod,
  AdminProductModerationRow,
  AdminReconciliationRecord,
  AdminReportResult,
  AdminRoleId,
  AdminSupportTicket,
  AdminSupportTicketStatus,
  AdminUserSession,
  AdminVendorBalanceSummary,
  AdminVendorViewRow,
} from '../../types/admin';
import {
  ArtisanStore,
  CustomerMessageThread,
  MasterOrder,
  OrderStatus,
  Product,
} from '../../types/mall';
import {
  ADMIN_NAVIGATION_MODULES,
  canAccessAdminModule,
  getModuleLabel,
} from '../../utils/adminRbac';
import { AdminAccessGate } from './AdminAccessGate';
import {
  AdminBackendCampaignsPanel,
  AdminBackendProductsPanel,
  AdminBackendReportsPanel,
  AdminBackendSupportPanel,
  AdminBackendVendorsPanel,
} from './AdminBackendOperationsPanels';
import { AdminBazaarCollectionsView } from './AdminBazaarCollectionsView';
import { AdminCampaignsView } from './AdminCampaignsView';
import { AdminContentView } from './AdminContentView';
import { AdminCustomersView } from './AdminCustomersView';
import { AdminFinanceView } from './AdminFinanceView';
import { AdminOrdersView } from './AdminOrdersView';
import { AdminOverviewView } from './AdminOverviewView';
import { AdminProductsView } from './AdminProductsView';
import { AdminReportsView } from './AdminReportsView';
import { AdminSecondaryModulesView } from './AdminSecondaryModulesView';
import { AdminSupportView } from './AdminSupportView';
import { AdminVendorsView } from './AdminVendorsView';
import { AdminStatusTag } from './shared/AdminPrimitives';

interface PlatformAdminCenterProps {
  session: AdminUserSession | null;
  activeModule: AdminModuleId;
  activeSubView?: string;
  requestedPath: string;
  // Core 08.1 datasets
  stores: ArtisanStore[];
  products: Product[];
  vendorRows: AdminVendorViewRow[];
  productRows: AdminProductModerationRow[];
  orders: MasterOrder[];
  auditLogs: AdminAuditLogEntry[];
  messageThreads: CustomerMessageThread[];
  // Phase 08.2 datasets
  commissionConfig: AdminCommissionConfig;
  financeLedgerEntries: AdminFinancialLedgerEntry[];
  vendorBalances: AdminVendorBalanceSummary[];
  payoutPeriods: AdminPayoutPeriod[];
  reconciliations: AdminReconciliationRecord[];
  customers: AdminCustomerRecord[];
  cmsContentItems: AdminCmsContentItem[];
  categoryConfigs: AdminCategoryConfig[];
  collectionRecords: AdminCollectionRecord[];
  campaigns: AdminCampaignCoupon[];
  campaignUsages: AdminCampaignUsageRecord[];
  supportTickets: AdminSupportTicket[];
  // Auth & Navigation
  onAuthenticate: (session: AdminUserSession) => void;
  onSignOut: () => void;
  onSwitchDemoRole: (roleId: AdminRoleId) => void;
  onNavigateAdmin: (moduleId: AdminModuleId, subView?: string) => void;
  onReturnToStorefront: () => void;
  // Core 08.1 handlers
  onApproveVendor: (storeId: string) => void;
  onRejectVendor: (storeId: string, reason: string) => void;
  onSuspendVendor: (storeId: string, reason: string) => void;
  onReactivateVendor: (storeId: string) => void;
  onApproveProduct: (productId: string) => void;
  onRejectProduct: (productId: string, reason: string) => void;
  onAdminUpdateSubOrderStatus: (
    orderId: string,
    subOrderId: string,
    nextStatus: OrderStatus,
    note?: string
  ) => void;
  onExportAuditCsv: () => void;
  // Phase 08.2 handlers
  onUpdateCommissionRate: (nextRatePercent: number, reason: string) => void;
  onApprovePayoutPeriodSimulation: (periodId: string, reason: string) => void;
  onUpdateCustomerStatus: (
    customerId: string,
    nextStatus: AdminCustomerAccountStatus,
    reason: string
  ) => void;
  onAddCustomerNote: (customerId: string, noteText: string) => void;
  onUpsertCmsContent: (
    draft: Omit<AdminCmsContentItem, 'updatedAt' | 'updatedBy' | 'isDemoRecord'>
  ) => void;
  onTransitionCmsStatus: (
    itemId: string,
    nextStatus: AdminContentStatus,
    reason?: string
  ) => void;
  onDeleteCmsContent: (itemId: string, reason: string) => void;
  onUpsertCategory: (draft: AdminCategoryConfig) => void;
  onReorderCategory: (categoryId: string, direction: 'up' | 'down') => void;
  onDeleteCategory: (categoryId: string, reason: string) => void;
  onUpsertCollection: (draft: AdminCollectionRecord) => void;
  onDeleteCollection: (
    collectionId: string,
    reason: string,
    forceUnlink: boolean
  ) => void;
  onUpsertCampaign: (
    draft: Omit<AdminCampaignCoupon, 'createdBy' | 'updatedAt' | 'isDemoCampaign'>
  ) => void;
  onDeleteCampaign: (campaignId: string, reason: string) => void;
  onUpdateSupportTicket: (params: {
    ticketId: string;
    nextStatus?: AdminSupportTicketStatus;
    assignedAdminId?: string;
    assignedAdminName?: string;
    resolutionNote?: string;
  }) => void;
  onAddSupportMessageOrNote: (params: {
    ticketId: string;
    text: string;
    isInternalNote: boolean;
  }) => void;
  onExportReportCsv: (report: AdminReportResult) => void;
}

const MODULE_ICONS: Record<AdminModuleId, React.ReactNode> = {
  'genel-bakis': <LayoutDashboard className="w-4 h-4 shrink-0" />,
  ureticiler: <Store className="w-4 h-4 shrink-0" />,
  urunler: <Package className="w-4 h-4 shrink-0" />,
  siparisler: <ShoppingBag className="w-4 h-4 shrink-0" />,
  finans: <Wallet className="w-4 h-4 shrink-0" />,
  musteriler: <Users className="w-4 h-4 shrink-0" />,
  icerik: <BookOpen className="w-4 h-4 shrink-0" />,
  'carsi-koleksiyonlar': <LayoutGrid className="w-4 h-4 shrink-0" />,
  kampanyalar: <Percent className="w-4 h-4 shrink-0" />,
  'mesajlar-destek': <MessageSquare className="w-4 h-4 shrink-0" />,
  'yetki-yonetimi': <Shield className="w-4 h-4 shrink-0" />,
  'sistem-ayarlari': <Settings className="w-4 h-4 shrink-0" />,
  'denetim-kayitlari': <FileSearch className="w-4 h-4 shrink-0" />,
  raporlar: <BarChart3 className="w-4 h-4 shrink-0" />,
};

const NAV_GROUPS: Array<'Operasyon' | 'Ticaret & İçerik' | 'Yönetişim & Sistem'> = [
  'Operasyon',
  'Ticaret & İçerik',
  'Yönetişim & Sistem',
];

export const PlatformAdminCenter: React.FC<PlatformAdminCenterProps> = ({
  session,
  activeModule,
  activeSubView,
  requestedPath,
  stores,
  products,
  vendorRows,
  productRows,
  orders,
  auditLogs,
  messageThreads,
  commissionConfig,
  financeLedgerEntries,
  vendorBalances,
  payoutPeriods,
  reconciliations,
  customers,
  cmsContentItems,
  categoryConfigs,
  collectionRecords,
  campaigns,
  campaignUsages,
  supportTickets,
  onAuthenticate,
  onSignOut,
  onSwitchDemoRole,
  onNavigateAdmin,
  onReturnToStorefront,
  onApproveVendor,
  onRejectVendor,
  onSuspendVendor,
  onReactivateVendor,
  onApproveProduct,
  onRejectProduct,
  onAdminUpdateSubOrderStatus,
  onExportAuditCsv,
  onUpdateCommissionRate,
  onApprovePayoutPeriodSimulation,
  onUpdateCustomerStatus,
  onAddCustomerNote,
  onUpsertCmsContent,
  onTransitionCmsStatus,
  onDeleteCmsContent,
  onUpsertCategory,
  onReorderCategory,
  onDeleteCategory,
  onUpsertCollection,
  onDeleteCollection,
  onUpsertCampaign,
  onDeleteCampaign,
  onUpdateSupportTicket,
  onAddSupportMessageOrNote,
  onExportReportCsv,
}) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedModules, setExpandedModules] = useState<
    Record<string, boolean>
  >({
    ureticiler: true,
    urunler: true,
    siparisler: true,
    finans: false,
  });

  const pendingVendorCount = useMemo(
    () => vendorRows.filter((v) => v.governance.status === 'pending').length,
    [vendorRows]
  );
  const pendingProductCount = useMemo(
    () => productRows.filter((p) => p.moderation.status === 'pending').length,
    [productRows]
  );
  const openSupportCount = useMemo(
    () => supportTickets.filter((t) => t.status !== 'Çözüldü').length,
    [supportTickets]
  );

  // Protected Route Guard: block unauthorized / unauthenticated visitors cleanly
  if (!session) {
    return (
      <AdminAccessGate
        requestedPath={requestedPath}
        onAuthenticate={onAuthenticate}
        onReturnToStorefront={onReturnToStorefront}
      />
    );
  }

  const hasCurrentModuleAccess = canAccessAdminModule(session, activeModule);

  const activeNavModule = ADMIN_NAVIGATION_MODULES.find(
    (m) => m.id === activeModule
  );
  const activeSubLabel = activeNavModule?.subItems?.find(
    (s) => s.subView === activeSubView
  )?.label;

  const toggleSubmenu = (moduleId: AdminModuleId) => {
    setExpandedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  const renderSidebarNav = (isMobileDrawer: boolean) => (
    <div className="h-full flex flex-col bg-[#0F172A] text-[#E2E8F0]">
      {/* Brand Header */}
      <div className="h-14 px-3.5 border-b border-[#1E293B] flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigateAdmin('genel-bakis');
            if (isMobileDrawer) setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          <div className="w-8 h-8 rounded-[8px] bg-[#1E293B] border border-[#334155] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#FFFFFF]" />
          </div>
          {(!sidebarCollapsed || isMobileDrawer) && (
            <div className="min-w-0">
              <p className="text-xs font-extrabold tracking-[0.14em] text-[#FFFFFF] uppercase truncate">
                ARASTA YÖNETİM
              </p>
              <p className="text-[10px] text-[#94A3B8] truncate">
                Platform Yönetim Merkezi
              </p>
            </div>
          )}
        </button>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Menüyü kapat"
            className="p-1.5 rounded-[8px] text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#FFFFFF]"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={
              sidebarCollapsed ? 'Sol menüyü genişlet' : 'Sol menüyü daralt'
            }
            className="p-1.5 rounded-[8px] text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#FFFFFF]"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Scrollable 14-Module Navigation */}
      <nav
        aria-label="Platform yönetim menüsü"
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4"
      >
        {NAV_GROUPS.map((group) => {
          const groupModules = ADMIN_NAVIGATION_MODULES.filter(
            (m) => m.group === group && canAccessAdminModule(session, m.id)
          );
          if (groupModules.length === 0) return null;

          return (
            <div key={group} className="space-y-1">
              {(!sidebarCollapsed || isMobileDrawer) && (
                <p className="px-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#64748B]">
                  {group}
                </p>
              )}

              {groupModules.map((mod) => {
                const isActive = activeModule === mod.id;
                const hasSub = Boolean(mod.subItems && mod.subItems.length > 0);
                const isExpanded = Boolean(expandedModules[mod.id]);
                const badgeCount =
                  mod.id === 'ureticiler'
                    ? pendingVendorCount
                    : mod.id === 'urunler'
                      ? pendingProductCount
                      : mod.id === 'mesajlar-destek'
                        ? openSupportCount
                        : 0;

                return (
                  <div key={mod.id}>
                    <div className="flex items-center">
                      <button
                        type="button"
                        title={mod.label}
                        onClick={() => {
                          onNavigateAdmin(
                            mod.id,
                            mod.subItems?.[0]?.subView
                          );
                          if (hasSub && !expandedModules[mod.id]) {
                            setExpandedModules((prev) => ({
                              ...prev,
                              [mod.id]: true,
                            }));
                          }
                          if (isMobileDrawer) setMobileMenuOpen(false);
                        }}
                        className={`flex-1 flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] text-xs font-semibold transition-colors ${
                          isActive
                            ? 'bg-[#1E293B] text-[#FFFFFF] border border-[#334155]'
                            : 'text-[#CBD5E1] hover:bg-[#1E293B]/60 hover:text-[#FFFFFF] border border-transparent'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {MODULE_ICONS[mod.id]}
                          {(!sidebarCollapsed || isMobileDrawer) && (
                            <span className="truncate">{mod.label}</span>
                          )}
                        </span>

                        {(!sidebarCollapsed || isMobileDrawer) &&
                          badgeCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-[4px] bg-[#D97706] text-[#FFFFFF] text-[10px] font-extrabold tabular-nums shrink-0">
                              {badgeCount}
                            </span>
                          )}
                      </button>

                      {hasSub && (!sidebarCollapsed || isMobileDrawer) && (
                        <button
                          type="button"
                          onClick={() => toggleSubmenu(mod.id)}
                          aria-label={`${mod.label} alt menüsünü aç veya kapat`}
                          className="p-1.5 ml-0.5 rounded-[6px] text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#FFFFFF]"
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    {hasSub &&
                      isExpanded &&
                      (!sidebarCollapsed || isMobileDrawer) && (
                        <div className="mt-1 ml-4 pl-2.5 border-l border-[#1E293B] space-y-0.5">
                          {mod.subItems!.map((sub) => {
                            const subActive =
                              isActive &&
                              (activeSubView === sub.subView ||
                                (!activeSubView &&
                                  sub.subView === mod.subItems![0].subView));
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  onNavigateAdmin(sub.moduleId, sub.subView);
                                  if (isMobileDrawer) setMobileMenuOpen(false);
                                }}
                                className={`w-full text-left px-2.5 py-1.5 rounded-[6px] text-[11px] font-medium transition-colors ${
                                  subActive
                                    ? 'bg-[#334155] text-[#FFFFFF] font-bold'
                                    : 'text-[#94A3B8] hover:text-[#FFFFFF] hover:bg-[#1E293B]/60'
                                }`}
                              >
                                {sub.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Bottom Workspace Boundary Footer */}
      <div className="p-2.5 border-t border-[#1E293B] space-y-1.5 shrink-0">
        <button
          type="button"
          onClick={onReturnToStorefront}
          className="w-full flex items-center justify-center gap-2 px-2.5 py-2 rounded-[8px] border border-[#334155] bg-[#1E293B] text-[11px] font-semibold text-[#E2E8F0] hover:bg-[#334155] transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          {(!sidebarCollapsed || isMobileDrawer) && (
            <span className="truncate">Müşteri Çarşısına Geç</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-workspace="platform-admin-center"
      className="h-screen w-full overflow-hidden flex bg-[#F4F5F7] text-[#0F172A]"
    >
      {/* Desktop Fixed & Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:block h-full shrink-0 border-r border-[#1E293B] transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[264px]'
        }`}
      >
        {renderSidebarNav(false)}
      </aside>

      {/* Mobile / Tablet Slide-over Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[75] lg:hidden flex bg-[#0F172A]/60"
          role="dialog"
          aria-modal="true"
          aria-label="Yönetim menüsü"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-[280px] max-w-[85vw] h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarNav(true)}
          </div>
        </div>
      )}

      {/* Right Column: Fixed Top Header + Independently Scrollable Content */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <header className="h-14 bg-[#FFFFFF] border-b border-[#E2E8F0] px-4 sm:px-5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Yönetim menüsünü aç"
              className="lg:hidden p-1.5 rounded-[8px] border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0 flex items-center gap-1.5 text-xs">
              <span className="text-[#64748B] font-semibold hidden sm:inline">
                Yönetim Merkezi
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline">/</span>
              <span className="font-extrabold text-[#0F172A] truncate">
                {getModuleLabel(activeModule)}
              </span>
              {activeSubLabel && (
                <>
                  <span className="text-[#CBD5E1] hidden md:inline">/</span>
                  <span className="text-[#475569] font-semibold truncate hidden md:inline">
                    {activeSubLabel}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block text-right">
              <p className="text-xs font-extrabold text-[#0F172A] leading-tight">
                {session.user.fullName}
              </p>
              <p className="text-[11px] text-[#64748B] leading-tight">
                {session.role.name}
              </p>
            </div>
            <AdminStatusTag
              label={session.role.shortName}
              tone="info"
              className="sm:hidden"
            />
            <button
              type="button"
              onClick={onSignOut}
              title="Yönetici oturumunu kapat"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-bold text-[#334155] hover:bg-[#FEF2F2] hover:text-[#991B1B] hover:border-[#FECACA] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>
          </div>
        </header>

        {/* Independently Scrollable Main Viewport */}
        <main
          id="admin-main-content"
          tabIndex={-1}
          className="flex-1 overflow-y-auto p-4 sm:p-5"
        >
          <div className="max-w-[1440px] mx-auto">
            {!hasCurrentModuleAccess ? (
              <div className="bg-[#FFFFFF] border border-[#FECACA] rounded-[8px] p-6 max-w-xl mx-auto mt-8 text-center space-y-3">
                <div className="w-10 h-10 rounded-[8px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" />
                </div>
                <h1 className="text-base font-extrabold text-[#0F172A]">
                  Bu Modüle Erişim Yetkiniz Bulunmuyor
                </h1>
                <p className="text-xs text-[#475569] leading-relaxed">
                  Aktif rolünüz (<strong>{session.role.name}</strong>) için{' '}
                  <strong>{getModuleLabel(activeModule)}</strong> modülünde{' '}
                  <code className="font-mono bg-[#F1F5F9] px-1 py-0.5 rounded-[4px]">
                    {activeModule}:view
                  </code>{' '}
                  yetkisi tanımlı değildir.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateAdmin('genel-bakis')}
                  className="px-4 py-2 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] text-xs font-bold hover:bg-[#1E293B]"
                >
                  Genel Bakışa Dön
                </button>
              </div>
            ) : activeModule === 'genel-bakis' ? (
              session.authMode === 'backend_jwt' ? (
                <AdminBackendReportsPanel />
              ) : (
                <AdminOverviewView
                  session={session}
                  vendorRows={vendorRows}
                  productRows={productRows}
                  orders={orders}
                  auditLogs={auditLogs}
                  onNavigateModule={onNavigateAdmin}
                />
              )
            ) : activeModule === 'ureticiler' ? (
              session.authMode === 'backend_jwt' ? (
                <AdminBackendVendorsPanel session={session} />
              ) : (
                <AdminVendorsView
                  session={session}
                  vendorRows={vendorRows}
                  activeSubView={activeSubView ?? 'tumu'}
                  onChangeSubView={(sub) => onNavigateAdmin('ureticiler', sub)}
                  onApproveVendor={onApproveVendor}
                  onRejectVendor={onRejectVendor}
                  onSuspendVendor={onSuspendVendor}
                  onReactivateVendor={onReactivateVendor}
                />
              )
            ) : activeModule === 'urunler' ? (
              session.authMode === 'backend_jwt' ? (
                <AdminBackendProductsPanel session={session} />
              ) : (
                <AdminProductsView
                  session={session}
                  productRows={productRows}
                  activeSubView={activeSubView ?? 'tumu'}
                  onChangeSubView={(sub) => onNavigateAdmin('urunler', sub)}
                  onApproveProduct={onApproveProduct}
                  onRejectProduct={onRejectProduct}
                />
              )
            ) : activeModule === 'siparisler' ? (
              <AdminOrdersView
                session={session}
                orders={orders}
                activeSubView={activeSubView ?? 'ana-siparisler'}
                onChangeSubView={(sub) => onNavigateAdmin('siparisler', sub)}
                onAdminUpdateSubOrderStatus={onAdminUpdateSubOrderStatus}
              />
            ) : activeModule === 'finans' ? (
              <AdminFinanceView
                session={session}
                activeSubView={activeSubView ?? 'ozet'}
                onChangeSubView={(sub) => onNavigateAdmin('finans', sub)}
                commissionConfig={commissionConfig}
                ledgerEntries={financeLedgerEntries}
                vendorBalances={vendorBalances}
                payoutPeriods={payoutPeriods}
                reconciliations={reconciliations}
                onUpdateCommissionRate={onUpdateCommissionRate}
                onApprovePayoutPeriodSimulation={onApprovePayoutPeriodSimulation}
              />
            ) : activeModule === 'musteriler' ? (
              <AdminCustomersView
                session={session}
                customers={customers}
                orders={orders}
                products={products}
                stores={stores}
                messageThreads={messageThreads}
                onUpdateCustomerStatus={onUpdateCustomerStatus}
                onAddCustomerNote={onAddCustomerNote}
              />
            ) : activeModule === 'icerik' ? (
              <AdminContentView
                session={session}
                activeSubView={activeSubView ?? 'tumu'}
                onChangeSubView={(sub) => onNavigateAdmin('icerik', sub)}
                contentItems={cmsContentItems}
                stores={stores}
                products={products}
                onUpsertContent={onUpsertCmsContent}
                onTransitionStatus={onTransitionCmsStatus}
                onDeleteContent={onDeleteCmsContent}
              />
            ) : activeModule === 'carsi-koleksiyonlar' ? (
              <AdminBazaarCollectionsView
                session={session}
                activeSubView={activeSubView ?? 'kategoriler'}
                onChangeSubView={(sub) =>
                  onNavigateAdmin('carsi-koleksiyonlar', sub)
                }
                categories={categoryConfigs}
                collections={collectionRecords}
                products={products}
                stores={stores}
                onUpsertCategory={onUpsertCategory}
                onReorderCategory={onReorderCategory}
                onDeleteCategory={onDeleteCategory}
                onUpsertCollection={onUpsertCollection}
                onDeleteCollection={onDeleteCollection}
              />
            ) : activeModule === 'kampanyalar' ? (
              session.authMode === 'backend_jwt' ? (
                <AdminBackendCampaignsPanel session={session} />
              ) : (
                <AdminCampaignsView
                  session={session}
                  activeSubView={activeSubView ?? 'kuponlar'}
                  onChangeSubView={(sub) => onNavigateAdmin('kampanyalar', sub)}
                  campaigns={campaigns}
                  campaignUsages={campaignUsages}
                  stores={stores}
                  products={products}
                  onUpsertCampaign={onUpsertCampaign}
                  onDeleteCampaign={onDeleteCampaign}
                />
              )
            ) : activeModule === 'mesajlar-destek' ? (
              session.authMode === 'backend_jwt' ? (
                <AdminBackendSupportPanel session={session} />
              ) : (
                <AdminSupportView
                  session={session}
                  activeSubView={activeSubView ?? 'tumu'}
                  onChangeSubView={(sub) =>
                    onNavigateAdmin('mesajlar-destek', sub)
                  }
                  tickets={supportTickets}
                  onUpdateTicket={onUpdateSupportTicket}
                  onAddTicketMessageOrNote={onAddSupportMessageOrNote}
                />
              )
            ) : activeModule === 'raporlar' ? (
              session.authMode === 'backend_jwt' ? (
                <AdminBackendReportsPanel />
              ) : (
                <AdminReportsView
                  session={session}
                  activeSubView={activeSubView ?? 'sales'}
                  onChangeSubView={(sub) => onNavigateAdmin('raporlar', sub)}
                  orders={orders}
                  stores={stores}
                  products={products}
                  ledgerEntries={financeLedgerEntries}
                  campaignUsages={campaignUsages}
                  onExportReportCsv={onExportReportCsv}
                />
              )
            ) : (
              <AdminSecondaryModulesView
                moduleId={activeModule}
                session={session}
                auditLogs={auditLogs}
                commissionConfig={commissionConfig}
                onSwitchDemoRole={onSwitchDemoRole}
                onExportAuditCsv={onExportAuditCsv}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

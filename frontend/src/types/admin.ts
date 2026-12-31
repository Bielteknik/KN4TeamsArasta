import {
  ArtisanStore,
  CategorySlug,
  Collection,
  MasterOrder,
  OrderStatus,
  Product,
} from './mall';

// ============================================================
// PLATFORM YÖNETİM MERKEZİ — PHASE 08.1 + 08.2 DOMAIN & RBAC TYPES
// ASP.NET Core (.NET 10) + EF Core + PostgreSQL Ready Contracts
// ============================================================

export type AdminModuleId =
  | 'genel-bakis'
  | 'ureticiler'
  | 'urunler'
  | 'siparisler'
  | 'finans'
  | 'musteriler'
  | 'icerik'
  | 'carsi-koleksiyonlar'
  | 'kampanyalar'
  | 'mesajlar-destek'
  | 'yetki-yonetimi'
  | 'sistem-ayarlari'
  | 'denetim-kayitlari'
  | 'raporlar';

export type AdminRoleId =
  | 'platform_owner'
  | 'super_admin'
  | 'operations_manager'
  | 'vendor_approver'
  | 'product_moderator'
  | 'finance_manager'
  | 'customer_support'
  | 'content_editor'
  | 'reporting_analyst';

export type AdminPermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'approve'
  | 'reject'
  | 'delete'
  | 'export'
  | 'financial_action';

export type AdminPermissionKey = `${AdminModuleId}:${AdminPermissionAction}`;

export interface AdminRoleDefinition {
  id: AdminRoleId;
  name: string;
  shortName: string;
  description: string;
  aspnetPolicyName: string;
  hierarchyLevel: number;
  permissions: Partial<Record<AdminModuleId, AdminPermissionAction[]>>;
}

export interface AdminUserAccount {
  id: string;
  fullName: string;
  email: string;
  roleId: AdminRoleId;
  department: string;
  emailVerified: boolean;
  isActive: boolean;
  lastLoginAt: string;
  isDemoAccount: boolean;
}

export interface AdminUserSession {
  user: AdminUserAccount;
  role: AdminRoleDefinition;
  sessionId?: string;
  authenticatedAt: string;
  authenticatedAtUtc?: string;
  expiresAtUtc?: string;
  authMode: 'client_demo_session' | 'backend_jwt';
  verificationChannel: 'email';
}

export interface AdminSubMenuItem {
  id: string;
  label: string;
  moduleId: AdminModuleId;
  subView: string;
}

export interface AdminNavModuleItem {
  id: AdminModuleId;
  label: string;
  shortLabel: string;
  group: 'Operasyon' | 'Ticaret & İçerik' | 'Yönetişim & Sistem';
  phaseStatus: 'active' | 'read_only_preview';
  subItems?: AdminSubMenuItem[];
}

// ============================================================
// VENDOR GOVERNANCE MODEL
// ============================================================

export type AdminVendorStatus = 'approved' | 'pending' | 'rejected' | 'suspended';

export interface AdminVendorDocumentCheck {
  label: string;
  verified: boolean;
  note?: string;
}

export interface AdminVendorGovernanceRecord {
  storeId: string;
  status: AdminVendorStatus;
  applicationNumber: string;
  appliedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
  suspensionReason?: string;
  taxNumberMasked: string;
  contactEmail: string;
  applicationNote: string;
  documents: AdminVendorDocumentCheck[];
  applicantProfile?: ArtisanStore;
  isDemoRecord: boolean;
}

export interface AdminVendorViewRow {
  store: ArtisanStore;
  governance: AdminVendorGovernanceRecord;
  productCount: number;
  activeProductCount: number;
  subOrderCount: number;
  grossSalesKurus: number;
  netPayoutKurus: number;
}

// ============================================================
// PRODUCT MODERATION MODEL
// ============================================================

export type AdminProductModerationStatus = 'pending' | 'approved' | 'rejected';

export interface AdminProductModerationRecord {
  productId: string;
  status: AdminProductModerationStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
  qualityScoreNote?: string;
  demoProduct?: Product;
  isDemoRecord: boolean;
}

export interface AdminProductModerationRow {
  product: Product;
  moderation: AdminProductModerationRecord;
}

// ============================================================
// PHASE 08.2 — FINANCE & PAYOUTS MODEL (KURUŞ-EXACT)
// ============================================================

export interface AdminCommissionConfig {
  defaultRatePercent: number;
  categoryOverrides: Partial<Record<CategorySlug, number>>;
  updatedAt: string;
  updatedBy: string;
  lastChangeReason?: string;
}

export interface AdminFinancialLedgerEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  subOrderId: string;
  subOrderNumber: string;
  orderDate: string;
  storeId: string;
  storeName: string;
  artisanName: string;
  paymentCode: 'verified' | 'pending' | 'failed';
  subOrderStatus: OrderStatus;
  originalSubtotalKurus: number;
  discountShareKurus: number;
  shippingFeeKurus: number;
  cancelledAmountKurus: number;
  refundedAmountKurus: number;
  partialReturnItemCount: number;
  adjustedNetProductKurus: number;
  commissionRatePercent: number;
  platformCommissionKurus: number;
  vendorNetPayoutKurus: number;
  adjustedPayableTotalKurus: number;
  isEligibleForPayout: boolean;
}

export interface AdminVendorBalanceSummary {
  storeId: string;
  storeName: string;
  artisanName: string;
  city: string;
  subOrderCount: number;
  grossProductKurus: number;
  discountTotalKurus: number;
  shippingTotalKurus: number;
  cancelledAndRefundedKurus: number;
  commissionTotalKurus: number;
  netPayableBalanceKurus: number;
  pendingHoldBalanceKurus: number;
  deliveredEligibleBalanceKurus: number;
  ledgerEntries: AdminFinancialLedgerEntry[];
}

export type AdminPayoutPeriodStatus =
  | 'Açık Dönem'
  | 'Simülasyon Onaylandı (Demo)'
  | 'Beklemede';

export interface AdminPayoutPeriod {
  id: string;
  periodCode: string;
  label: string;
  dateRange: string;
  vendorCount: number;
  grossTotalKurus: number;
  commissionTotalKurus: number;
  deductionTotalKurus: number;
  netPayoutTotalKurus: number;
  status: AdminPayoutPeriodStatus;
  lastActionBy?: string;
  lastActionAt?: string;
  simulationNote: string;
  isDemoSimulation: true;
}

export type AdminReconciliationStatus =
  | 'Eşleşti (Demo)'
  | 'İnceleme Bekliyor'
  | 'Fark Tespit Edildi';

export interface AdminReconciliationRecord {
  id: string;
  orderNumber: string;
  subOrderNumber: string;
  storeName: string;
  expectedNetPayoutKurus: number;
  recordedLedgerKurus: number;
  varianceKurus: number;
  status: AdminReconciliationStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  note?: string;
}

// ============================================================
// PHASE 08.2 — CUSTOMER MANAGEMENT MODEL
// ============================================================

export type AdminCustomerAccountStatus = 'active' | 'suspended';

export interface AdminCustomerNote {
  id: string;
  createdAt: string;
  authorName: string;
  authorRole: string;
  text: string;
}

export interface AdminCustomerHistoryEvent {
  id: string;
  timestamp: string;
  actorName: string;
  actionLabel: string;
  reason?: string;
}

export interface AdminCustomerRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  joinedAt: string;
  emailVerified: boolean;
  smsEnabled: false;
  accountStatus: AdminCustomerAccountStatus;
  suspensionReason?: string;
  isLiveActiveCustomer: boolean;
  favoriteProductIds: string[];
  followedStoreIds: string[];
  adminNotes: AdminCustomerNote[];
  actionHistory: AdminCustomerHistoryEvent[];
  isDemoRecord: boolean;
}

// ============================================================
// PHASE 08.2 — CONTENT MANAGEMENT (CMS) MODEL
// ============================================================

export type AdminContentType =
  | 'story'
  | 'artisan_editorial'
  | 'workshop'
  | 'learning_guide'
  | 'craft_technique'
  | 'home_showcase'
  | 'editorial_pick';

export type AdminContentStatus =
  | 'Taslak'
  | 'İncelemede'
  | 'Onaylandı'
  | 'Yayında'
  | 'Zamanlandı'
  | 'Arşivlendi';

export interface AdminCmsContentItem {
  id: string;
  slug: string;
  contentType: AdminContentType;
  /** Links to existing EditorialStory.id or CraftLearningItem.id without duplicating structures */
  linkedSourceId?: string;
  title: string;
  shortDescription: string;
  bodyContent: string;
  coverImage: string;
  category: string;
  tags: string[];
  relatedStoreId?: string;
  relatedProductIds: string[];
  status: AdminContentStatus;
  publishDate: string;
  authorName: string;
  updatedAt: string;
  updatedBy: string;
  isDemoRecord: boolean;
}

// ============================================================
// PHASE 08.2 — BAZAAR & COLLECTIONS MANAGEMENT MODEL
// ============================================================

export interface AdminCategoryConfig {
  id: string;
  slug: CategorySlug;
  name: string;
  subtitle: string;
  subCategories: string[];
  displayOrder: number;
  isActive: boolean;
  image: string;
}

export interface AdminCollectionRecord extends Collection {
  productIds: string[];
  isFeatured: boolean;
  showcaseOrder: number;
  seasonalTag?: string;
  isActive: boolean;
  coverMediaAssetId?: string | null;
  cardImage?: string;
  cardMediaAssetId?: string | null;
  coverAltText?: string;
}

// ============================================================
// PHASE 08.2 — CAMPAIGNS & COUPONS MODEL
// ============================================================

export type AdminCampaignDiscountType = 'percentage' | 'fixed_kurus';
export type AdminCampaignScopeType = 'all' | 'category' | 'store' | 'product';

export interface AdminCampaignCoupon {
  id: string;
  code: string;
  title: string;
  description: string;
  isActive: boolean;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  discountType: AdminCampaignDiscountType;
  /** Percentage (1..80) when percentage, or kuruş integer when fixed_kurus */
  discountValue: number;
  minCartKurus: number;
  maxDiscountKurus?: number;
  usageLimit: number;
  usedCount: number;
  perUserLimit: number;
  scopeType: AdminCampaignScopeType;
  scopeIds: string[];
  createdBy: string;
  updatedAt: string;
  isDemoCampaign: true;
}

export interface AdminCampaignUsageRecord {
  id: string;
  campaignId: string;
  campaignCode: string;
  orderNumber: string;
  customerName: string;
  discountAppliedKurus: number;
  usedAt: string;
  source: 'order_history' | 'demo_seed';
}

// ============================================================
// PHASE 08.2 — MESSAGES & SUPPORT TICKETS MODEL
// ============================================================

export type AdminSupportTicketStatus =
  | 'Açık'
  | 'İşlemde'
  | 'Yanıt Bekliyor'
  | 'Çözüldü';

export type AdminSupportPriority = 'Düşük' | 'Normal' | 'Yüksek' | 'Acil';

export type AdminSupportCategory =
  | 'Sipariş'
  | 'İade & Anlaşmazlık'
  | 'Ödeme'
  | 'Üretici Şikâyeti'
  | 'Hesap'
  | 'Genel';

export interface AdminSupportInternalNote {
  id: string;
  authorName: string;
  authorRole: string;
  timestamp: string;
  text: string;
}

export interface AdminSupportMessageItem {
  id: string;
  senderRole: 'customer' | 'admin' | 'vendor';
  senderName: string;
  timestamp: string;
  text: string;
  channelNote?: string;
}

export interface AdminSupportTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  category: AdminSupportCategory;
  priority: AdminSupportPriority;
  status: AdminSupportTicketStatus;
  isDispute: boolean;
  customerId: string;
  customerName: string;
  customerEmail: string;
  linkedOrderNumber?: string;
  linkedStoreId?: string;
  linkedStoreName?: string;
  linkedThreadId?: string;
  assignedAdminId?: string;
  assignedAdminName?: string;
  createdAt: string;
  updatedAt: string;
  messages: AdminSupportMessageItem[];
  internalNotes: AdminSupportInternalNote[];
  resolutionNote?: string;
  isDemoRecord: true;
}

// ============================================================
// PHASE 08.2 — REPORTING MODEL
// ============================================================

export type AdminReportType =
  | 'sales'
  | 'orders'
  | 'vendors'
  | 'products'
  | 'commission'
  | 'returns'
  | 'campaigns';

export interface AdminReportFilter {
  dateFrom?: string;
  dateTo?: string;
  storeId: string;
  categorySlug: string;
  status: string;
}

export interface AdminReportResult {
  type: AdminReportType;
  title: string;
  generatedAt: string;
  summaryMetrics: Array<{ label: string; value: string }>;
  headers: string[];
  rows: Array<Record<string, string | number>>;
  columnKeys: string[];
}

// ============================================================
// AUDIT TRAIL MODEL
// ============================================================

export type AdminAuditSeverity = 'info' | 'warning' | 'critical';

export type AdminAuditResult = 'success' | 'rejected' | 'error';

export type AdminAuditSnapshot = Record<string, unknown>;

export interface AdminAuditLogEntry {
  id: string;
  timestamp: string;
  timestampUtc?: string;
  correlationId?: string;
  actorId: string;
  actorName: string;
  actorRoleId: AdminRoleId;
  actorRoleName: string;
  moduleId: AdminModuleId;
  action: AdminPermissionAction;
  targetType:
    | 'vendor'
    | 'product'
    | 'order'
    | 'finance'
    | 'customer'
    | 'content'
    | 'bazaar'
    | 'campaign'
    | 'support'
    | 'report'
    | 'session'
    | 'system'
    | 'export';
  targetId: string;
  targetLabel: string;
  summary: string;
  reason?: string;
  beforeSnapshot?: AdminAuditSnapshot;
  afterSnapshot?: AdminAuditSnapshot;
  result?: AdminAuditResult;
  severity: AdminAuditSeverity;
  source: 'demo_client_session' | 'backend_api';
}

// ============================================================
// APPEND-ONLY FINANCIAL LEDGER TRANSACTION CONTRACT
// ============================================================

export type AdminLedgerTransactionType =
  | 'ORDER_CAPTURE'
  | 'SHIPPING_FEE'
  | 'COUPON_DISCOUNT'
  | 'PLATFORM_COMMISSION'
  | 'PARTIAL_CANCEL_REVERSAL'
  | 'PARTIAL_RETURN_REFUND'
  | 'COMMISSION_REFUND_CREDIT'
  | 'PAYOUT_BATCH_DEBIT';

export interface AdminAppendOnlyLedgerTransaction {
  id: string;
  idempotencyKey: string;
  sequenceNumber: number;
  occurredAtUtc: string;
  masterOrderId: string;
  masterOrderNumber: string;
  subOrderId: string;
  subOrderNumber: string;
  storeId: string;
  storeName: string;
  transactionType: AdminLedgerTransactionType;
  direction: 'credit' | 'debit';
  amountKurus: number;
  commissionRateDecimal: number;
  sourceEntityType: 'sub_order' | 'order_item' | 'after_sales_request' | 'payout_period';
  sourceEntityId: string;
  reversalOfTransactionId?: string;
  payoutPeriodId?: string;
  description: string;
}

// ============================================================
// PLATFORM SETTINGS & CHANNEL POLICY
// ============================================================

export interface AdminPlatformSettings {
  commissionRatePercent: number;
  freeShippingThresholdTRY: number;
  notificationChannels: {
    email: {
      enabled: true;
      mode: 'demo_placeholder';
      senderAddress: string;
      verificationFlow: 'E-posta Doğrulama ve Bildirim (Aktif Kanal)';
    };
    sms: {
      enabled: false;
      lockedDisabled: true;
      reason: 'SMS doğrulama ve bildirim kanalı platform politikası gereği tamamen devre dışıdır.';
    };
  };
  targetBackendArchitecture: {
    runtime: 'ASP.NET Core (.NET 10)';
    orm: 'Entity Framework Core 10';
    database: 'PostgreSQL 17';
    authMechanism: 'JWT Bearer + ASP.NET Core Authorization Policies (RBAC)';
    currentClientPersistence: 'localStorage (Demo / Ön Yüz Prototip Katmanı)';
  };
}

// ============================================================
// ASP.NET CORE + EF CORE + POSTGRESQL SERVICE CONTRACTS
// ============================================================

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'BUSINESS_RULE_VIOLATION'
  | 'NOT_FOUND'
  | 'CONCURRENCY_CONFLICT'
  | 'DUPLICATE_IDEMPOTENCY_KEY'
  | 'INTERNAL_ERROR';

export interface ApiProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
  code: ApiErrorCode;
  correlationId: string;
  timestampUtc: string;
  errors?: Record<string, string[]>;
}

export interface PagedQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface MutationRequestMeta {
  idempotencyKey?: string;
  expectedRowVersion?: string;
  correlationId?: string;
}

export interface AdminMutationResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  problem?: ApiProblemDetails;
  auditEntry?: AdminAuditLogEntry;
  rowVersion?: string;
}

/**
 * Future ASP.NET Core .NET 10 + EF Core + PostgreSQL API client contract.
 * Currently fulfilled by client-side demo service layer (adminOperations.ts & adminSecondaryServices.ts).
 */
export interface IAdminBackendService {
  // 1. Auth & Session
  authenticateAdmin(email: string, passwordOrToken: string): Promise<AdminMutationResult<AdminUserSession>>;
  getCurrentSession(): Promise<AdminUserSession | null>;
  signOut(): Promise<void>;

  // 2. Vendor Governance
  getVendorGovernanceList(query?: PagedQuery): Promise<AdminVendorGovernanceRecord[]>;
  approveVendor(storeId: string, note?: string, meta?: MutationRequestMeta): Promise<AdminMutationResult>;
  rejectVendor(storeId: string, reason: string, meta?: MutationRequestMeta): Promise<AdminMutationResult>;
  suspendVendor(storeId: string, reason: string, meta?: MutationRequestMeta): Promise<AdminMutationResult>;
  reactivateVendor(storeId: string, note?: string, meta?: MutationRequestMeta): Promise<AdminMutationResult>;

  // 3. Product Moderation
  getProductModerationList(query?: PagedQuery): Promise<AdminProductModerationRecord[]>;
  approveProduct(productId: string, note?: string, meta?: MutationRequestMeta): Promise<AdminMutationResult>;
  rejectProduct(productId: string, reason: string, meta?: MutationRequestMeta): Promise<AdminMutationResult>;

  // 4. Orders & Sub-Orders
  getOrders(query?: PagedQuery): Promise<MasterOrder[]>;
  updateSubOrderStatus(
    orderId: string,
    subOrderId: string,
    nextStatus: OrderStatus,
    note?: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<MasterOrder>>;

  // 5. Finance & Payouts
  getCommissionConfig(): Promise<AdminCommissionConfig>;
  updateCommissionRate(
    ratePercent: number,
    reason: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminCommissionConfig>>;
  getPayoutPeriods(): Promise<AdminPayoutPeriod[]>;
  approvePayoutPeriodSimulation(
    periodId: string,
    reason: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminPayoutPeriod>>;
  getLedgerTransactions?(query?: PagedQuery): Promise<AdminAppendOnlyLedgerTransaction[]>;

  // 6. Customers
  getCustomers(query?: PagedQuery): Promise<AdminCustomerRecord[]>;
  updateCustomerStatus(
    customerId: string,
    status: AdminCustomerAccountStatus,
    reason: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminCustomerRecord>>;
  addCustomerNote(
    customerId: string,
    noteText: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminCustomerRecord>>;

  // 7. CMS Content
  getContentItems(query?: PagedQuery): Promise<AdminCmsContentItem[]>;
  upsertContentItem(
    item: AdminCmsContentItem,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminCmsContentItem>>;
  updateContentStatus(
    itemId: string,
    status: AdminContentStatus,
    reason?: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminCmsContentItem>>;
  deleteContentItem(
    itemId: string,
    reason: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult>;

  // 8. Categories & Collections (Bazaar)
  getCategoryConfigs(): Promise<AdminCategoryConfig[]>;
  upsertCategoryConfig(
    category: AdminCategoryConfig,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminCategoryConfig>>;
  deleteCategoryConfig(
    categoryId: string,
    reason: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult>;
  getCollections(): Promise<AdminCollectionRecord[]>;
  upsertCollection(
    collection: AdminCollectionRecord,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminCollectionRecord>>;
  deleteCollection(
    collectionId: string,
    reason: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult>;

  // 9. Campaigns & Coupons
  getCampaigns(query?: PagedQuery): Promise<AdminCampaignCoupon[]>;
  upsertCampaign(
    campaign: AdminCampaignCoupon,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminCampaignCoupon>>;
  deleteCampaign(
    campaignId: string,
    reason: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult>;

  // 10. Support & Messages
  getSupportTickets(query?: PagedQuery): Promise<AdminSupportTicket[]>;
  updateSupportTicketStatus(
    ticketId: string,
    status: AdminSupportTicketStatus,
    note?: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminSupportTicket>>;
  addSupportReply(
    ticketId: string,
    text: string,
    isInternalNote: boolean,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminSupportTicket>>;

  // 11. Reporting & Audit & Settings & RBAC
  generateReport?(
    reportType: AdminReportType,
    filter: AdminReportFilter
  ): Promise<AdminReportResult>;
  exportReportCsv(
    reportType: AdminReportType,
    filter: AdminReportFilter
  ): Promise<AdminMutationResult<string>>;
  getAuditLogs(query?: PagedQuery): Promise<AdminAuditLogEntry[]>;
  getPlatformSettings?(): Promise<AdminPlatformSettings>;
  updatePlatformSettings?(
    patch: Partial<Pick<AdminPlatformSettings, 'commissionRatePercent' | 'freeShippingThresholdTRY'>>,
    reason: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminPlatformSettings>>;
  getRbacRoles?(): Promise<AdminRoleDefinition[]>;
  assignAdminRole?(
    userId: string,
    targetRoleId: AdminRoleId,
    reason: string,
    meta?: MutationRequestMeta
  ): Promise<AdminMutationResult<AdminUserAccount>>;
}

import {
  AdminAuditLogEntry,
  AdminModuleId,
  AdminPermissionAction,
  AdminProductModerationRecord,
  AdminProductModerationRow,
  AdminUserSession,
  AdminVendorGovernanceRecord,
  AdminVendorStatus,
  AdminVendorViewRow,
} from '../types/admin';
import {
  ArtisanStore,
  MasterOrder,
  OrderStatus,
  Product,
} from '../types/mall';
import { assertAdminPermission } from './adminRbac';
import {
  applyAuthorizedSubOrderStatusChange,
  formatTurkishDateTime,
  getOrderPaymentStatusInfo,
} from './commerce';

function createAuditEntry(params: {
  session: AdminUserSession;
  moduleId: AdminModuleId;
  action: AdminPermissionAction;
  targetType: AdminAuditLogEntry['targetType'];
  targetId: string;
  targetLabel: string;
  summary: string;
  reason?: string;
  beforeSnapshot?: AdminAuditLogEntry['beforeSnapshot'];
  afterSnapshot?: AdminAuditLogEntry['afterSnapshot'];
  result?: AdminAuditLogEntry['result'];
  correlationId?: string;
  severity?: AdminAuditLogEntry['severity'];
}): AdminAuditLogEntry {
  const now = new Date();
  return {
    id: `aud-${now.getTime()}-${Math.floor(1000 + Math.random() * 9000)}`,
    timestamp: formatTurkishDateTime(now),
    timestampUtc: now.toISOString(),
    correlationId:
      params.correlationId ??
      `corr-${now.getTime().toString(36)}-${Math.floor(1000 + Math.random() * 8999)}`,
    actorId: params.session.user.id,
    actorName: params.session.user.fullName,
    actorRoleId: params.session.user.roleId,
    actorRoleName: params.session.role.name,
    moduleId: params.moduleId,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    targetLabel: params.targetLabel,
    summary: params.summary,
    reason: params.reason,
    beforeSnapshot: params.beforeSnapshot,
    afterSnapshot: params.afterSnapshot,
    result: params.result ?? 'success',
    severity: params.severity ?? 'info',
    source: 'demo_client_session',
  };
}

// ============================================================
// VIEW-MODEL AGGREGATORS (LIVE STATE + GOVERNANCE OVERLAYS)
// ============================================================

export function buildAdminVendorRows(params: {
  stores: ArtisanStore[];
  products: Product[];
  orders: MasterOrder[];
  governanceRecords: AdminVendorGovernanceRecord[];
}): AdminVendorViewRow[] {
  const storeMap = new Map<string, ArtisanStore>();
  for (const s of params.stores) {
    storeMap.set(s.id, s);
  }

  const rows: AdminVendorViewRow[] = [];

  for (const gov of params.governanceRecords) {
    const store = storeMap.get(gov.storeId) ?? gov.applicantProfile;
    if (!store) continue;

    const storeProducts = params.products.filter((p) => p.storeId === store.id);
    const activeProductCount = storeProducts.filter(
      (p) => p.listingStatus !== 'Taslak'
    ).length;

    let subOrderCount = 0;
    let grossSalesKurus = 0;
    let netPayoutKurus = 0;

    for (const order of params.orders) {
      const payFailed = getOrderPaymentStatusInfo(order).code === 'failed';
      for (const sub of order.subOrders) {
        if (sub.storeId !== store.id) continue;
        subOrderCount += 1;
        if (!payFailed) {
          grossSalesKurus += sub.financials.adjustedPayableTotalKurus;
          netPayoutKurus += sub.financials.adjustedVendorNetPayoutKurus;
        }
      }
    }

    rows.push({
      store,
      governance: gov,
      productCount: storeProducts.length,
      activeProductCount,
      subOrderCount,
      grossSalesKurus,
      netPayoutKurus,
    });
  }

  return rows;
}

export function buildAdminProductRows(params: {
  products: Product[];
  moderationRecords: AdminProductModerationRecord[];
}): AdminProductModerationRow[] {
  const modMap = new Map<string, AdminProductModerationRecord>();
  for (const rec of params.moderationRecords) {
    modMap.set(rec.productId, rec);
  }

  const seen = new Set<string>();
  const rows: AdminProductModerationRow[] = [];

  // First include explicit pending / rejected moderation records (e.g. demo submissions)
  for (const rec of params.moderationRecords) {
    const liveProduct = params.products.find((p) => p.id === rec.productId);
    const product = liveProduct ?? rec.demoProduct;
    if (!product || seen.has(product.id)) continue;
    seen.add(product.id);
    rows.push({ product, moderation: rec });
  }

  // Ensure any newly created vendor products also appear in moderation
  for (const prod of params.products) {
    if (seen.has(prod.id)) continue;
    seen.add(prod.id);
    rows.push({
      product: prod,
      moderation: {
        productId: prod.id,
        status: prod.listingStatus === 'Taslak' ? 'pending' : 'approved',
        submittedAt: 'Mevcut Katalog',
        isDemoRecord: true,
      },
    });
  }

  return rows;
}

// ============================================================
// RBAC-GUARDED VENDOR GOVERNANCE MUTATIONS
// ============================================================

export function executeVendorStatusMutation(params: {
  session: AdminUserSession | null;
  storeId: string;
  operation: 'approve' | 'reject' | 'suspend' | 'reactivate';
  reason?: string;
  governanceRecords: AdminVendorGovernanceRecord[];
  stores: ArtisanStore[];
}): {
  governanceRecords: AdminVendorGovernanceRecord[];
  stores: ArtisanStore[];
  auditEntry: AdminAuditLogEntry;
  targetName: string;
} {
  const requiredAction: AdminPermissionAction =
    params.operation === 'approve' || params.operation === 'reactivate'
      ? 'approve'
      : 'reject';

  assertAdminPermission(params.session, 'ureticiler', requiredAction);
  const session = params.session!;

  if (
    (params.operation === 'reject' || params.operation === 'suspend') &&
    (!params.reason || params.reason.trim().length < 8)
  ) {
    throw new Error(
      'Red veya askıya alma işlemi için en az 8 karakter uzunluğunda gerekçe zorunludur.'
    );
  }

  const targetGov = params.governanceRecords.find(
    (g) => g.storeId === params.storeId
  );
  if (!targetGov) {
    throw new Error('İlgili üretici kaydı bulunamadı.');
  }

  const existingStore = params.stores.find((s) => s.id === params.storeId);
  const targetStore = existingStore ?? targetGov.applicantProfile;
  const targetName = targetStore?.storeName ?? params.storeId;
  const nowLabel = formatTurkishDateTime(new Date());

  const nextStatus: AdminVendorStatus =
    params.operation === 'approve' || params.operation === 'reactivate'
      ? 'approved'
      : params.operation === 'reject'
        ? 'rejected'
        : 'suspended';

  const updatedGovernance: AdminVendorGovernanceRecord[] =
    params.governanceRecords.map((g) => {
      if (g.storeId !== params.storeId) return g;
      return {
        ...g,
        status: nextStatus,
        reviewedAt: nowLabel,
        reviewedBy: session.user.fullName,
        rejectionReason:
          params.operation === 'reject'
            ? params.reason?.trim()
            : nextStatus === 'approved'
              ? undefined
              : g.rejectionReason,
        suspensionReason:
          params.operation === 'suspend'
            ? params.reason?.trim()
            : nextStatus === 'approved'
              ? undefined
              : g.suspensionReason,
      };
    });

  // If approving a brand-new demo applicant not yet in live stores, publish into live stores list
  let nextStores = params.stores;
  if (nextStatus === 'approved' && !existingStore && targetGov.applicantProfile) {
    nextStores = [
      ...params.stores,
      {
        ...targetGov.applicantProfile,
        responseTime: 'Ortalama 2 saat',
        isNew: true,
      },
    ];
  }

  const summaryMap = {
    approve: `Üretici başvurusu (${targetGov.applicationNumber}) onaylandı.`,
    reactivate: `Üretici hesabı tekrar onaylanarak aktifleştirildi.`,
    reject: `Üretici başvurusu (${targetGov.applicationNumber}) reddedildi.`,
    suspend: `Üretici hesabı geçici olarak askıya alındı.`,
  };

  const auditEntry = createAuditEntry({
    session,
    moduleId: 'ureticiler',
    action: requiredAction,
    targetType: 'vendor',
    targetId: params.storeId,
    targetLabel: targetName,
    summary: summaryMap[params.operation],
    reason: params.reason?.trim(),
    beforeSnapshot: {
      status: targetGov.status,
      reviewedBy: targetGov.reviewedBy ?? null,
    },
    afterSnapshot: {
      status: nextStatus,
      reviewedBy: session.user.fullName,
      reviewedAt: nowLabel,
    },
    severity:
      params.operation === 'suspend'
        ? 'critical'
        : params.operation === 'reject'
          ? 'warning'
          : 'info',
  });

  return {
    governanceRecords: updatedGovernance,
    stores: nextStores,
    auditEntry,
    targetName,
  };
}

// ============================================================
// RBAC-GUARDED PRODUCT MODERATION MUTATIONS
// ============================================================

export function executeProductModerationMutation(params: {
  session: AdminUserSession | null;
  productId: string;
  operation: 'approve' | 'reject';
  reason?: string;
  moderationRecords: AdminProductModerationRecord[];
  products: Product[];
}): {
  moderationRecords: AdminProductModerationRecord[];
  products: Product[];
  auditEntry: AdminAuditLogEntry;
  targetTitle: string;
} {
  assertAdminPermission(params.session, 'urunler', params.operation);
  const session = params.session!;

  if (
    params.operation === 'reject' &&
    (!params.reason || params.reason.trim().length < 8)
  ) {
    throw new Error(
      'Ürün reddi için en az 8 karakter uzunluğunda gerekçe zorunludur.'
    );
  }

  const existingRec = params.moderationRecords.find(
    (r) => r.productId === params.productId
  );
  const liveProd = params.products.find((p) => p.id === params.productId);
  const targetProd = liveProd ?? existingRec?.demoProduct;
  if (!targetProd) {
    throw new Error('Moderasyon yapılacak ürün bulunamadı.');
  }

  const nowLabel = formatTurkishDateTime(new Date());
  const nextStatus = params.operation === 'approve' ? 'approved' : 'rejected';

  const updatedModeration: AdminProductModerationRecord[] = existingRec
    ? params.moderationRecords.map((r) =>
        r.productId !== params.productId
          ? r
          : {
              ...r,
              status: nextStatus,
              reviewedAt: nowLabel,
              reviewedBy: session.user.fullName,
              rejectionReason:
                params.operation === 'reject' ? params.reason?.trim() : undefined,
            }
      )
    : [
        {
          productId: params.productId,
          status: nextStatus,
          submittedAt: nowLabel,
          reviewedAt: nowLabel,
          reviewedBy: session.user.fullName,
          rejectionReason:
            params.operation === 'reject' ? params.reason?.trim() : undefined,
          isDemoRecord: true,
        },
        ...params.moderationRecords,
      ];

  let nextProducts = params.products;
  if (params.operation === 'approve') {
    if (liveProd) {
      nextProducts = params.products.map((p) =>
        p.id === params.productId ? { ...p, listingStatus: 'Yayında' } : p
      );
    } else if (existingRec?.demoProduct) {
      nextProducts = [
        { ...existingRec.demoProduct, listingStatus: 'Yayında' },
        ...params.products,
      ];
    }
  } else if (liveProd) {
    nextProducts = params.products.map((p) =>
      p.id === params.productId ? { ...p, listingStatus: 'Taslak' } : p
    );
  }

  const auditEntry = createAuditEntry({
    session,
    moduleId: 'urunler',
    action: params.operation,
    targetType: 'product',
    targetId: params.productId,
    targetLabel: targetProd.title,
    summary:
      params.operation === 'approve'
        ? 'Ürün moderasyondan onaylandı ve yayına alındı.'
        : 'Ürün moderasyon reddi ile yayından çekildi.',
    reason: params.reason?.trim(),
    beforeSnapshot: {
      moderationStatus: existingRec?.status ?? 'pending',
      listingStatus: targetProd.listingStatus ?? 'Taslak',
    },
    afterSnapshot: {
      moderationStatus: nextStatus,
      listingStatus: params.operation === 'approve' ? 'Yayında' : 'Taslak',
      reviewedBy: session.user.fullName,
    },
    severity: params.operation === 'reject' ? 'warning' : 'info',
  });

  return {
    moderationRecords: updatedModeration,
    products: nextProducts,
    auditEntry,
    targetTitle: targetProd.title,
  };
}

// ============================================================
// RBAC-GUARDED ADMIN ORDER STATUS MUTATION
// ============================================================

export function executeAdminOrderStatusMutation(params: {
  session: AdminUserSession | null;
  order: MasterOrder;
  subOrderId: string;
  nextStatus: OrderStatus;
  note?: string;
}): {
  updatedOrder: MasterOrder;
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'siparisler', 'edit');
  const session = params.session!;

  const sub = params.order.subOrders.find((s) => s.id === params.subOrderId);
  if (!sub) {
    throw new Error('İlgili alt sipariş bulunamadı.');
  }

  const updatedOrder = applyAuthorizedSubOrderStatusChange(
    params.order,
    params.subOrderId,
    params.nextStatus,
    'admin',
    params.note ||
      `Platform Yöneticisi (${session.user.fullName}) tarafından “${params.nextStatus}” durumuna güncellendi.`
  );

  const auditEntry = createAuditEntry({
    session,
    moduleId: 'siparisler',
    action: 'edit',
    targetType: 'order',
    targetId: sub.subOrderNumber,
    targetLabel: `${params.order.orderNumber} / ${sub.storeName}`,
    summary: `Alt sipariş durumu “${sub.status}” → “${params.nextStatus}” olarak güncellendi.`,
    reason: params.note,
    beforeSnapshot: {
      status: sub.status,
      productionStatus: sub.productionStatus,
      shippingStatus: sub.shippingStatus,
      adjustedPayableTotalKurus: sub.financials.adjustedPayableTotalKurus,
    },
    afterSnapshot: {
      status: params.nextStatus,
      adjustedPayableTotalKurus:
        updatedOrder.subOrders.find((s) => s.id === params.subOrderId)?.financials
          .adjustedPayableTotalKurus ?? sub.financials.adjustedPayableTotalKurus,
    },
    severity:
      params.nextStatus.includes('İptal') || params.nextStatus.includes('İade')
        ? 'warning'
        : 'info',
  });

  return { updatedOrder, auditEntry };
}

// ============================================================
// AUDIT CSV EXPORT (GUARDED BY denetim-kayitlari:export)
// ============================================================

export function buildAuditLogCsv(
  session: AdminUserSession | null,
  logs: AdminAuditLogEntry[]
): string {
  assertAdminPermission(session, 'denetim-kayitlari', 'export');
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const header = [
    'ID',
    'Zaman',
    'ZamanUTC',
    'CorrelationId',
    'Yönetici',
    'Rol',
    'Modül',
    'İşlem',
    'Sonuç',
    'Hedef',
    'Özet',
    'Gerekçe',
  ];
  const lines = [
    header.map(escapeCsv).join(','),
    ...logs.map((l) =>
      [
        l.id,
        l.timestamp,
        l.timestampUtc ?? '',
        l.correlationId ?? '',
        l.actorName,
        l.actorRoleName,
        l.moduleId,
        l.action,
        l.result ?? 'success',
        l.targetLabel,
        l.summary,
        l.reason ?? '',
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];
  return lines.join('\n');
}

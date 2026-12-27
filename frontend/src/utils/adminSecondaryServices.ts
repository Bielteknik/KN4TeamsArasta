import {
  AdminAppendOnlyLedgerTransaction,
  AdminAuditLogEntry,
  AdminCampaignCoupon,
  AdminCampaignUsageRecord,
  AdminCategoryConfig,
  AdminCmsContentItem,
  AdminContentStatus,
  AdminCollectionRecord,
  AdminCommissionConfig,
  AdminCustomerAccountStatus,
  AdminCustomerRecord,
  AdminFinancialLedgerEntry,
  AdminModuleId,
  AdminPayoutPeriod,
  AdminPermissionAction,
  AdminReconciliationRecord,
  AdminReportFilter,
  AdminReportResult,
  AdminReportType,
  AdminSupportTicket,
  AdminSupportTicketStatus,
  AdminUserSession,
  AdminVendorBalanceSummary,
} from '../types/admin';
import {
  ArtisanStore,
  CraftLearningItem,
  EditorialStory,
  MasterOrder,
  Product,
} from '../types/mall';
import { assertAdminPermission } from './adminRbac';
import {
  allocateProportionalKurus,
  formatKurusTRY,
  formatTurkishDateTime,
  getOrderItemQuantityBreakdown,
  getOrderPaymentStatusInfo,
  setRuntimeCampaignRules,
  setRuntimeCommissionRate,
} from './commerce';

function makeAudit(params: {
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
// 1. FINANCE & PAYOUTS SERVICE (KURUŞ-EXACT + PARTIAL RETURN)
// ============================================================

export function resolveCommissionRatePercent(
  config: AdminCommissionConfig,
  categorySlug?: string
): number {
  if (
    categorySlug &&
    typeof config.categoryOverrides[categorySlug as keyof typeof config.categoryOverrides] === 'number'
  ) {
    return config.categoryOverrides[categorySlug as keyof typeof config.categoryOverrides]!;
  }
  return config.defaultRatePercent;
}

/**
 * Penny-exact ledger builder linked to every MasterOrder & SubOrder.
 * Partial cancellations/returns affect ONLY the cancelled/returned items and quantities.
 */
export function buildFinanceLedgerFromOrders(
  orders: MasterOrder[],
  commissionConfig: AdminCommissionConfig,
  products: Product[] = []
): AdminFinancialLedgerEntry[] {
  const productCategoryMap = new Map<string, string>();
  for (const p of products) {
    productCategoryMap.set(p.id, p.categorySlug);
  }

  const entries: AdminFinancialLedgerEntry[] = [];

  for (const order of orders) {
    const payInfo = getOrderPaymentStatusInfo(order);

    for (const sub of order.subOrders) {
      let activeNetProductKurus = 0;
      let cancelledAmountKurus = 0;
      let refundedAmountKurus = 0;
      let partialReturnItemCount = 0;
      let weightedCommissionKurus = 0;

      for (const item of sub.items) {
        const qb = getOrderItemQuantityBreakdown(item);
        const [itemActiveKurus, itemCancelKurus, itemReturnKurus] =
          allocateProportionalKurus(item.netRevenueKurus, [
            qb.activeQty,
            qb.cancelledQty,
            qb.returnedQty,
          ]);

        cancelledAmountKurus += itemCancelKurus;
        refundedAmountKurus += itemReturnKurus;
        if (qb.returnedQty > 0) {
          partialReturnItemCount += qb.returnedQty;
        }
        activeNetProductKurus += itemActiveKurus;

        const catSlug = productCategoryMap.get(item.productId);
        const ratePct = resolveCommissionRatePercent(commissionConfig, catSlug);
        weightedCommissionKurus += Math.round((itemActiveKurus * ratePct) / 100);
      }

      const effectiveRatePct =
        activeNetProductKurus > 0
          ? Number(((weightedCommissionKurus * 100) / activeNetProductKurus).toFixed(2))
          : commissionConfig.defaultRatePercent;

      const isFailed = payInfo.code === 'failed';
      const platformCommissionKurus = isFailed ? 0 : weightedCommissionKurus;
      const vendorNetPayoutKurus = isFailed
        ? 0
        : Math.max(0, activeNetProductKurus - platformCommissionKurus);

      const shippingFeeKurus = isFailed
        ? 0
        : sub.financials.adjustedShippingFeeKurus;
      const adjustedPayableTotalKurus = isFailed
        ? 0
        : activeNetProductKurus + shippingFeeKurus;

      const isEligibleForPayout =
        payInfo.code === 'verified' &&
        (sub.status === 'Teslim edildi' ||
          sub.status === 'Kargoya verildi' ||
          sub.status === 'Dağıtımda') &&
        vendorNetPayoutKurus > 0;

      entries.push({
        id: `led-${order.id}-${sub.id}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        subOrderId: sub.id,
        subOrderNumber: sub.subOrderNumber,
        orderDate: order.createdAt,
        storeId: sub.storeId,
        storeName: sub.storeName,
        artisanName: sub.artisanName,
        paymentCode: payInfo.code,
        subOrderStatus: sub.status,
        originalSubtotalKurus: sub.financials.subtotalKurus,
        discountShareKurus: sub.financials.discountShareKurus,
        shippingFeeKurus,
        cancelledAmountKurus,
        refundedAmountKurus,
        partialReturnItemCount,
        adjustedNetProductKurus: isFailed ? 0 : activeNetProductKurus,
        commissionRatePercent: effectiveRatePct,
        platformCommissionKurus,
        vendorNetPayoutKurus,
        adjustedPayableTotalKurus,
        isEligibleForPayout,
      });
    }
  }

  return entries;
}

export function buildVendorBalances(
  stores: ArtisanStore[],
  ledgerEntries: AdminFinancialLedgerEntry[]
): AdminVendorBalanceSummary[] {
  const byStore = new Map<string, AdminFinancialLedgerEntry[]>();
  for (const entry of ledgerEntries) {
    const arr = byStore.get(entry.storeId) ?? [];
    arr.push(entry);
    byStore.set(entry.storeId, arr);
  }

  return stores.map((store) => {
    const entries = byStore.get(store.id) ?? [];
    let grossProductKurus = 0;
    let discountTotalKurus = 0;
    let shippingTotalKurus = 0;
    let cancelledAndRefundedKurus = 0;
    let commissionTotalKurus = 0;
    let netPayableBalanceKurus = 0;
    let pendingHoldBalanceKurus = 0;
    let deliveredEligibleBalanceKurus = 0;

    for (const e of entries) {
      if (e.paymentCode === 'failed') continue;
      grossProductKurus += e.originalSubtotalKurus;
      discountTotalKurus += e.discountShareKurus;
      shippingTotalKurus += e.shippingFeeKurus;
      cancelledAndRefundedKurus += e.cancelledAmountKurus + e.refundedAmountKurus;
      commissionTotalKurus += e.platformCommissionKurus;
      netPayableBalanceKurus += e.vendorNetPayoutKurus;
      if (e.isEligibleForPayout) {
        deliveredEligibleBalanceKurus += e.vendorNetPayoutKurus;
      } else {
        pendingHoldBalanceKurus += e.vendorNetPayoutKurus;
      }
    }

    return {
      storeId: store.id,
      storeName: store.storeName,
      artisanName: store.artisanName,
      city: store.city,
      subOrderCount: entries.length,
      grossProductKurus,
      discountTotalKurus,
      shippingTotalKurus,
      cancelledAndRefundedKurus,
      commissionTotalKurus,
      netPayableBalanceKurus,
      pendingHoldBalanceKurus,
      deliveredEligibleBalanceKurus,
      ledgerEntries: entries,
    };
  });
}

export function buildReconciliationRecords(
  orders: MasterOrder[],
  ledgerEntries: AdminFinancialLedgerEntry[],
  previousReviews: Record<string, { reviewedBy: string; reviewedAt: string; note?: string }> = {}
): AdminReconciliationRecord[] {
  const subMap = new Map<string, number>();
  for (const o of orders) {
    for (const s of o.subOrders) {
      subMap.set(
        `${o.id}-${s.id}`,
        o.paymentGateway.status === 'demo_failed'
          ? 0
          : s.financials.adjustedVendorNetPayoutKurus
      );
    }
  }

  return ledgerEntries.map((entry) => {
    const key = `${entry.orderId}-${entry.subOrderId}`;
    const expected = subMap.get(key) ?? entry.vendorNetPayoutKurus;
    const variance = entry.vendorNetPayoutKurus - expected;
    const rev = previousReviews[entry.id];

    return {
      id: entry.id,
      orderNumber: entry.orderNumber,
      subOrderNumber: entry.subOrderNumber,
      storeName: entry.storeName,
      expectedNetPayoutKurus: expected,
      recordedLedgerKurus: entry.vendorNetPayoutKurus,
      varianceKurus: variance,
      status:
        variance === 0
          ? 'Eşleşti (Demo)'
          : rev
            ? 'Eşleşti (Demo)'
            : 'Fark Tespit Edildi',
      reviewedBy: rev?.reviewedBy,
      reviewedAt: rev?.reviewedAt,
      note: rev?.note,
    };
  });
}

/**
 * Generates immutable append-only ledger transaction entries from MasterOrders.
 * Every order capture, shipping fee, coupon allocation, commission, partial cancellation,
 * partial return, and proportional commission refund becomes a distinct idempotent event.
 */
export function buildAppendOnlyLedgerTransactionsFromOrders(
  orders: MasterOrder[]
): AdminAppendOnlyLedgerTransaction[] {
  const txs: AdminAppendOnlyLedgerTransaction[] = [];
  let seq = 1;
  const nowUtc = new Date().toISOString();

  for (const order of orders) {
    const payInfo = getOrderPaymentStatusInfo(order);
    if (payInfo.code === 'failed') continue;

    for (const sub of order.subOrders) {
      const rateDecimal = sub.financials.platformCommissionRate;
      const pushTx = (
        partial: Omit<AdminAppendOnlyLedgerTransaction, 'id' | 'sequenceNumber' | 'occurredAtUtc'>
      ) => {
        if (partial.amountKurus <= 0) return;
        txs.push({
          ...partial,
          id: `ltx-${order.id}-${sub.id}-${seq}`,
          sequenceNumber: seq++,
          occurredAtUtc: nowUtc,
        });
      };

      pushTx({
        idempotencyKey: `ledtx:${order.id}:${sub.id}:ORDER_CAPTURE`,
        masterOrderId: order.id,
        masterOrderNumber: order.orderNumber,
        subOrderId: sub.id,
        subOrderNumber: sub.subOrderNumber,
        storeId: sub.storeId,
        storeName: sub.storeName,
        transactionType: 'ORDER_CAPTURE',
        direction: 'credit',
        amountKurus: sub.financials.subtotalKurus,
        commissionRateDecimal: rateDecimal,
        sourceEntityType: 'sub_order',
        sourceEntityId: sub.id,
        description: `${sub.subOrderNumber} brüt ürün tahsilat kaydı`,
      });

      pushTx({
        idempotencyKey: `ledtx:${order.id}:${sub.id}:SHIPPING_FEE`,
        masterOrderId: order.id,
        masterOrderNumber: order.orderNumber,
        subOrderId: sub.id,
        subOrderNumber: sub.subOrderNumber,
        storeId: sub.storeId,
        storeName: sub.storeName,
        transactionType: 'SHIPPING_FEE',
        direction: 'credit',
        amountKurus: sub.financials.shippingFeeKurus,
        commissionRateDecimal: 0,
        sourceEntityType: 'sub_order',
        sourceEntityId: sub.id,
        description: `${sub.subOrderNumber} kargo bedeli tahsilatı`,
      });

      pushTx({
        idempotencyKey: `ledtx:${order.id}:${sub.id}:COUPON_DISCOUNT`,
        masterOrderId: order.id,
        masterOrderNumber: order.orderNumber,
        subOrderId: sub.id,
        subOrderNumber: sub.subOrderNumber,
        storeId: sub.storeId,
        storeName: sub.storeName,
        transactionType: 'COUPON_DISCOUNT',
        direction: 'debit',
        amountKurus: sub.financials.discountShareKurus,
        commissionRateDecimal: 0,
        sourceEntityType: 'sub_order',
        sourceEntityId: sub.id,
        description: `${sub.subOrderNumber} kupon/kampanya indirim payı`,
      });

      const originalCommissionTxId = `ltx-${order.id}-${sub.id}-${seq}`;
      pushTx({
        idempotencyKey: `ledtx:${order.id}:${sub.id}:PLATFORM_COMMISSION`,
        masterOrderId: order.id,
        masterOrderNumber: order.orderNumber,
        subOrderId: sub.id,
        subOrderNumber: sub.subOrderNumber,
        storeId: sub.storeId,
        storeName: sub.storeName,
        transactionType: 'PLATFORM_COMMISSION',
        direction: 'debit',
        amountKurus: sub.financials.platformCommissionKurus,
        commissionRateDecimal: rateDecimal,
        sourceEntityType: 'sub_order',
        sourceEntityId: sub.id,
        description: `${sub.subOrderNumber} başlangıç platform komisyon kesintisi`,
      });

      pushTx({
        idempotencyKey: `ledtx:${order.id}:${sub.id}:PARTIAL_CANCEL_REVERSAL`,
        masterOrderId: order.id,
        masterOrderNumber: order.orderNumber,
        subOrderId: sub.id,
        subOrderNumber: sub.subOrderNumber,
        storeId: sub.storeId,
        storeName: sub.storeName,
        transactionType: 'PARTIAL_CANCEL_REVERSAL',
        direction: 'debit',
        amountKurus: sub.financials.cancelledAmountKurus,
        commissionRateDecimal: rateDecimal,
        sourceEntityType: 'after_sales_request',
        sourceEntityId: sub.id,
        description: `${sub.subOrderNumber} iptal edilen kalem/kargo ters kaydı`,
      });

      pushTx({
        idempotencyKey: `ledtx:${order.id}:${sub.id}:PARTIAL_RETURN_REFUND`,
        masterOrderId: order.id,
        masterOrderNumber: order.orderNumber,
        subOrderId: sub.id,
        subOrderNumber: sub.subOrderNumber,
        storeId: sub.storeId,
        storeName: sub.storeName,
        transactionType: 'PARTIAL_RETURN_REFUND',
        direction: 'debit',
        amountKurus: sub.financials.refundedAmountKurus,
        commissionRateDecimal: rateDecimal,
        sourceEntityType: 'after_sales_request',
        sourceEntityId: sub.id,
        description: `${sub.subOrderNumber} iade edilen kalem/kargo iade kaydı`,
      });

      const commissionRefundKurus = Math.max(
        0,
        sub.financials.platformCommissionKurus - sub.financials.adjustedPlatformCommissionKurus
      );
      pushTx({
        idempotencyKey: `ledtx:${order.id}:${sub.id}:COMMISSION_REFUND_CREDIT`,
        masterOrderId: order.id,
        masterOrderNumber: order.orderNumber,
        subOrderId: sub.id,
        subOrderNumber: sub.subOrderNumber,
        storeId: sub.storeId,
        storeName: sub.storeName,
        transactionType: 'COMMISSION_REFUND_CREDIT',
        direction: 'credit',
        amountKurus: commissionRefundKurus,
        commissionRateDecimal: rateDecimal,
        sourceEntityType: 'after_sales_request',
        sourceEntityId: sub.id,
        reversalOfTransactionId: originalCommissionTxId,
        description: `${sub.subOrderNumber} iptal/iade sonrası komisyon iade kredisi`,
      });
    }
  }

  return txs;
}

export function executeUpdateCommissionConfig(params: {
  session: AdminUserSession | null;
  currentConfig: AdminCommissionConfig;
  nextDefaultRatePercent: number;
  categoryOverrides?: AdminCommissionConfig['categoryOverrides'];
  reason: string;
}): {
  config: AdminCommissionConfig;
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'finans', 'financial_action');
  const session = params.session!;

  if (
    !Number.isFinite(params.nextDefaultRatePercent) ||
    params.nextDefaultRatePercent < 1 ||
    params.nextDefaultRatePercent > 35
  ) {
    throw new Error('Komisyon oranı %1 ile %35 arasında geçerli bir değer olmalıdır.');
  }
  if (params.reason.trim().length < 8) {
    throw new Error('Komisyon değişikliği için en az 8 karakter gerekçe zorunludur.');
  }

  const nowLabel = formatTurkishDateTime(new Date());
  const nextConfig: AdminCommissionConfig = {
    defaultRatePercent: Number(params.nextDefaultRatePercent.toFixed(2)),
    categoryOverrides:
      params.categoryOverrides ?? params.currentConfig.categoryOverrides,
    updatedAt: nowLabel,
    updatedBy: session.user.fullName,
    lastChangeReason: params.reason.trim(),
  };

  setRuntimeCommissionRate(nextConfig.defaultRatePercent / 100);

  const auditEntry = makeAudit({
    session,
    moduleId: 'finans',
    action: 'financial_action',
    targetType: 'finance',
    targetId: 'commission-config',
    targetLabel: `Platform Komisyon Oranı (%${nextConfig.defaultRatePercent})`,
    summary: `Varsayılan komisyon oranı %${params.currentConfig.defaultRatePercent} → %${nextConfig.defaultRatePercent} olarak güncellendi (Demo).`,
    reason: params.reason.trim(),
    beforeSnapshot: {
      defaultRatePercent: params.currentConfig.defaultRatePercent,
      categoryOverrides: params.currentConfig.categoryOverrides,
    },
    afterSnapshot: {
      defaultRatePercent: nextConfig.defaultRatePercent,
      categoryOverrides: nextConfig.categoryOverrides,
    },
    severity: 'warning',
  });

  return { config: nextConfig, auditEntry };
}

export function executeSimulatePayoutPeriodApproval(params: {
  session: AdminUserSession | null;
  periods: AdminPayoutPeriod[];
  periodId: string;
  reason: string;
}): {
  periods: AdminPayoutPeriod[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'finans', 'financial_action');
  const session = params.session!;

  if (params.reason.trim().length < 8) {
    throw new Error('Ödeme dönemi simülasyon onayı için en az 8 karakter gerekçe giriniz.');
  }

  const target = params.periods.find((p) => p.id === params.periodId);
  if (!target) {
    throw new Error('İlgili ödeme dönemi bulunamadı.');
  }

  const nowLabel = formatTurkishDateTime(new Date());
  const nextPeriods = params.periods.map((p) =>
    p.id !== params.periodId
      ? p
      : {
          ...p,
          status: 'Simülasyon Onaylandı (Demo)' as const,
          lastActionBy: session.user.fullName,
          lastActionAt: nowLabel,
          simulationNote: `Simülasyon onayı kaydedildi (${nowLabel}). Gerçek banka transferi yapılmamıştır.`,
        }
  );

  const auditEntry = makeAudit({
    session,
    moduleId: 'finans',
    action: 'financial_action',
    targetType: 'finance',
    targetId: target.periodCode,
    targetLabel: `${target.label} (${formatKurusTRY(target.netPayoutTotalKurus)})`,
    summary:
      'Ödeme dönemi simülasyon onayı kaydedildi (Demo — gerçek banka aktarımı yapılmadı).',
    reason: params.reason.trim(),
    beforeSnapshot: {
      periodCode: target.periodCode,
      status: target.status,
      netPayoutTotalKurus: target.netPayoutTotalKurus,
    },
    afterSnapshot: {
      periodCode: target.periodCode,
      status: 'Simülasyon Onaylandı (Demo)',
      netPayoutTotalKurus: target.netPayoutTotalKurus,
    },
    severity: 'warning',
  });

  return { periods: nextPeriods, auditEntry };
}

// ============================================================
// 2. CUSTOMER MANAGEMENT SERVICE (RBAC + MANDATORY REASON)
// ============================================================

export function executeCustomerStatusMutation(params: {
  session: AdminUserSession | null;
  customers: AdminCustomerRecord[];
  customerId: string;
  nextStatus: AdminCustomerAccountStatus;
  reason: string;
}): {
  customers: AdminCustomerRecord[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'musteriler', 'edit');
  const session = params.session!;

  if (params.reason.trim().length < 8) {
    throw new Error(
      'Müşteri hesabını askıya alma veya yeniden etkinleştirme işleminde en az 8 karakter gerekçe zorunludur.'
    );
  }

  const target = params.customers.find((c) => c.id === params.customerId);
  if (!target) {
    throw new Error('Müşteri kaydı bulunamadı.');
  }

  const nowLabel = formatTurkishDateTime(new Date());
  const actionLabel =
    params.nextStatus === 'suspended'
      ? 'Hesap askıya alındı'
      : 'Hesap yeniden etkinleştirildi';

  const nextCustomers = params.customers.map((c) =>
    c.id !== params.customerId
      ? c
      : {
          ...c,
          accountStatus: params.nextStatus,
          suspensionReason:
            params.nextStatus === 'suspended' ? params.reason.trim() : undefined,
          actionHistory: [
            {
              id: `ch-${Date.now()}`,
              timestamp: nowLabel,
              actorName: session.user.fullName,
              actionLabel,
              reason: params.reason.trim(),
            },
            ...c.actionHistory,
          ],
        }
  );

  const auditEntry = makeAudit({
    session,
    moduleId: 'musteriler',
    action: 'edit',
    targetType: 'customer',
    targetId: target.id,
    targetLabel: `${target.fullName} (${target.email})`,
    summary: `${actionLabel}.`,
    reason: params.reason.trim(),
    beforeSnapshot: { accountStatus: target.accountStatus },
    afterSnapshot: { accountStatus: params.nextStatus },
    severity: params.nextStatus === 'suspended' ? 'critical' : 'info',
  });

  return { customers: nextCustomers, auditEntry };
}

export function executeAddCustomerAdminNote(params: {
  session: AdminUserSession | null;
  customers: AdminCustomerRecord[];
  customerId: string;
  noteText: string;
}): {
  customers: AdminCustomerRecord[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'musteriler', 'edit');
  const session = params.session!;

  const trimmed = params.noteText.trim();
  if (trimmed.length < 4) {
    throw new Error('Yönetici notu en az 4 karakter olmalıdır.');
  }
  const target = params.customers.find((c) => c.id === params.customerId);
  if (!target) {
    throw new Error('Müşteri kaydı bulunamadı.');
  }

  const nowLabel = formatTurkishDateTime(new Date());
  const nextCustomers = params.customers.map((c) =>
    c.id !== params.customerId
      ? c
      : {
          ...c,
          adminNotes: [
            {
              id: `cn-${Date.now()}`,
              createdAt: nowLabel,
              authorName: session.user.fullName,
              authorRole: session.role.name,
              text: trimmed,
            },
            ...c.adminNotes,
          ],
          actionHistory: [
            {
              id: `ch-note-${Date.now()}`,
              timestamp: nowLabel,
              actorName: session.user.fullName,
              actionLabel: 'Yönetici notu eklendi',
            },
            ...c.actionHistory,
          ],
        }
  );

  const auditEntry = makeAudit({
    session,
    moduleId: 'musteriler',
    action: 'edit',
    targetType: 'customer',
    targetId: target.id,
    targetLabel: target.fullName,
    summary: 'Müşteri profiline yönetici iç notu eklendi.',
    severity: 'info',
  });

  return { customers: nextCustomers, auditEntry };
}

// ============================================================
// 3. CONTENT MANAGEMENT (CMS) SERVICE + STOREFRONT SYNC
// ============================================================

export function executeUpsertCmsContent(params: {
  session: AdminUserSession | null;
  items: AdminCmsContentItem[];
  draft: Omit<AdminCmsContentItem, 'updatedAt' | 'updatedBy' | 'isDemoRecord'>;
}): {
  items: AdminCmsContentItem[];
  savedItem: AdminCmsContentItem;
  auditEntry: AdminAuditLogEntry;
} {
  const isExisting = params.items.some((i) => i.id === params.draft.id);
  assertAdminPermission(
    params.session,
    'icerik',
    isExisting ? 'edit' : 'create'
  );
  const session = params.session!;

  if (params.draft.title.trim().length < 4) {
    throw new Error('İçerik başlığı en az 4 karakter olmalıdır.');
  }
  if (params.draft.shortDescription.trim().length < 8) {
    throw new Error('Kısa açıklama en az 8 karakter olmalıdır.');
  }
  if (params.draft.bodyContent.trim().length < 12) {
    throw new Error('Gövde içeriği en az 12 karakter olmalıdır.');
  }

  const nowLabel = formatTurkishDateTime(new Date());
  const savedItem: AdminCmsContentItem = {
    ...params.draft,
    title: params.draft.title.trim(),
    shortDescription: params.draft.shortDescription.trim(),
    bodyContent: params.draft.bodyContent.trim(),
    updatedAt: nowLabel,
    updatedBy: session.user.fullName,
    isDemoRecord: true,
  };

  const nextItems = isExisting
    ? params.items.map((i) => (i.id === savedItem.id ? savedItem : i))
    : [savedItem, ...params.items];

  const existingBefore = isExisting
    ? params.items.find((i) => i.id === savedItem.id)
    : undefined;

  const auditEntry = makeAudit({
    session,
    moduleId: 'icerik',
    action: isExisting ? 'edit' : 'create',
    targetType: 'content',
    targetId: savedItem.id,
    targetLabel: savedItem.title,
    summary: isExisting
      ? `İçerik güncellendi (Durum: ${savedItem.status}).`
      : `Yeni editoryal içerik oluşturuldu (Durum: ${savedItem.status}).`,
    beforeSnapshot: existingBefore
      ? { status: existingBefore.status, title: existingBefore.title }
      : undefined,
    afterSnapshot: { status: savedItem.status, title: savedItem.title },
  });

  return { items: nextItems, savedItem, auditEntry };
}

export function executeCmsStatusTransition(params: {
  session: AdminUserSession | null;
  items: AdminCmsContentItem[];
  itemId: string;
  nextStatus: AdminContentStatus;
  reason?: string;
}): {
  items: AdminCmsContentItem[];
  auditEntry: AdminAuditLogEntry;
} {
  const requiresApproval =
    params.nextStatus === 'Onaylandı' ||
    params.nextStatus === 'Yayında' ||
    params.nextStatus === 'Zamanlandı';
  assertAdminPermission(
    params.session,
    'icerik',
    requiresApproval ? 'approve' : 'edit'
  );
  const session = params.session!;

  const target = params.items.find((i) => i.id === params.itemId);
  if (!target) {
    throw new Error('İçerik kaydı bulunamadı.');
  }

  const nowLabel = formatTurkishDateTime(new Date());
  const nextItems = params.items.map((i) =>
    i.id !== params.itemId
      ? i
      : {
          ...i,
          status: params.nextStatus,
          updatedAt: nowLabel,
          updatedBy: session.user.fullName,
        }
  );

  const auditEntry = makeAudit({
    session,
    moduleId: 'icerik',
    action: requiresApproval ? 'approve' : 'edit',
    targetType: 'content',
    targetId: target.id,
    targetLabel: target.title,
    summary: `İçerik yayın durumu “${target.status}” → “${params.nextStatus}” olarak güncellendi.`,
    reason: params.reason?.trim(),
    beforeSnapshot: { status: target.status },
    afterSnapshot: { status: params.nextStatus },
    severity: params.nextStatus === 'Arşivlendi' ? 'warning' : 'info',
  });

  return { items: nextItems, auditEntry };
}

export function executeDeleteCmsContent(params: {
  session: AdminUserSession | null;
  items: AdminCmsContentItem[];
  itemId: string;
  reason: string;
}): {
  items: AdminCmsContentItem[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'icerik', 'delete');
  const session = params.session!;
  if (params.reason.trim().length < 8) {
    throw new Error('İçerik silme işlemi için en az 8 karakter gerekçe zorunludur.');
  }
  const target = params.items.find((i) => i.id === params.itemId);
  if (!target) {
    throw new Error('Silinecek içerik bulunamadı.');
  }
  const nextItems = params.items.filter((i) => i.id !== params.itemId);
  const auditEntry = makeAudit({
    session,
    moduleId: 'icerik',
    action: 'delete',
    targetType: 'content',
    targetId: target.id,
    targetLabel: target.title,
    summary: 'İçerik kaydı CMS listesinden silindi.',
    reason: params.reason.trim(),
    beforeSnapshot: { id: target.id, status: target.status, title: target.title },
    severity: 'critical',
  });
  return { items: nextItems, auditEntry };
}

/**
 * Projects CMS publication state back onto customer-facing EditorialStory list cleanly:
 * - Archived / Draft / In-Review stories are hidden from storefront.
 * - Published edits reflect updated title, excerpt, coverImage, and body paragraphs.
 */
export function derivePublishedEditorialStories(
  baseStories: EditorialStory[],
  cmsItems: AdminCmsContentItem[]
): EditorialStory[] {
  const cmsByLinked = new Map<string, AdminCmsContentItem>();
  for (const c of cmsItems) {
    if (c.linkedSourceId) cmsByLinked.set(c.linkedSourceId, c);
  }

  const visibleBase = baseStories
    .filter((story) => {
      const cms = cmsByLinked.get(story.id);
      return !cms || cms.status === 'Yayında';
    })
    .map((story) => {
      const cms = cmsByLinked.get(story.id);
      if (!cms) return story;
      return {
        ...story,
        title: cms.title,
        excerpt: cms.shortDescription,
        image: cms.coverImage || story.image,
        bodyParagraphs: cms.bodyContent
          .split(/\n\n+/)
          .map((p) => p.trim())
          .filter(Boolean),
        relatedProductIds: cms.relatedProductIds,
      };
    });

  return visibleBase;
}

export function derivePublishedLearningItems(
  baseItems: CraftLearningItem[],
  cmsItems: AdminCmsContentItem[]
): CraftLearningItem[] {
  const cmsByLinked = new Map<string, AdminCmsContentItem>();
  for (const c of cmsItems) {
    if (c.linkedSourceId) cmsByLinked.set(c.linkedSourceId, c);
  }

  return baseItems
    .filter((item) => {
      const cms = cmsByLinked.get(item.id);
      return !cms || cms.status === 'Yayında';
    })
    .map((item) => {
      const cms = cmsByLinked.get(item.id);
      if (!cms) return item;
      return {
        ...item,
        title: cms.title,
        summary: cms.shortDescription,
        coverImage: cms.coverImage || item.coverImage,
        introParagraphs: cms.bodyContent
          .split(/\n\n+/)
          .map((p) => p.trim())
          .filter(Boolean),
        relatedProductIds: cms.relatedProductIds,
      };
    });
}

// ============================================================
// 4. BAZAAR & COLLECTIONS SERVICE (REFERENTIAL INTEGRITY)
// ============================================================

export function executeUpsertAdminCategory(params: {
  session: AdminUserSession | null;
  categories: AdminCategoryConfig[];
  draft: AdminCategoryConfig;
}): {
  categories: AdminCategoryConfig[];
  auditEntry: AdminAuditLogEntry;
} {
  const exists = params.categories.some((c) => c.id === params.draft.id);
  assertAdminPermission(
    params.session,
    'carsi-koleksiyonlar',
    exists ? 'edit' : 'create'
  );
  const session = params.session!;

  if (params.draft.name.trim().length < 2) {
    throw new Error('Kategori adı boş bırakılamaz.');
  }

  const nextCategories = exists
    ? params.categories.map((c) => (c.id === params.draft.id ? params.draft : c))
    : [...params.categories, params.draft];

  const auditEntry = makeAudit({
    session,
    moduleId: 'carsi-koleksiyonlar',
    action: exists ? 'edit' : 'create',
    targetType: 'bazaar',
    targetId: params.draft.id,
    targetLabel: params.draft.name,
    summary: exists
      ? `Kategori ve alt kategorileri güncellendi (${params.draft.subCategories.length} alt başlık).`
      : 'Yeni kategori yapılandırması eklendi.',
  });

  return { categories: nextCategories, auditEntry };
}

export function executeReorderCategories(params: {
  session: AdminUserSession | null;
  categories: AdminCategoryConfig[];
  categoryId: string;
  direction: 'up' | 'down';
}): {
  categories: AdminCategoryConfig[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'carsi-koleksiyonlar', 'edit');
  const session = params.session!;

  const sorted = [...params.categories].sort(
    (a, b) => a.displayOrder - b.displayOrder
  );
  const idx = sorted.findIndex((c) => c.id === params.categoryId);
  if (idx === -1) throw new Error('Kategori bulunamadı.');
  const swapIdx = params.direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) {
    return {
      categories: sorted,
      auditEntry: makeAudit({
        session,
        moduleId: 'carsi-koleksiyonlar',
        action: 'edit',
        targetType: 'bazaar',
        targetId: sorted[idx].id,
        targetLabel: sorted[idx].name,
        summary: 'Kategori sırası sınırda olduğu için değişmedi.',
      }),
    };
  }

  [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
  const renumbered = sorted.map((c, i) => ({ ...c, displayOrder: i + 1 }));

  const auditEntry = makeAudit({
    session,
    moduleId: 'carsi-koleksiyonlar',
    action: 'edit',
    targetType: 'bazaar',
    targetId: params.categoryId,
    targetLabel: renumbered[swapIdx].name,
    summary: `Kategori sıralaması güncellendi (Yeni sıra: ${swapIdx + 1}).`,
  });

  return { categories: renumbered, auditEntry };
}

/**
 * Referential integrity guard: blocks category deletion if any product is linked.
 */
export function executeDeleteAdminCategory(params: {
  session: AdminUserSession | null;
  categories: AdminCategoryConfig[];
  categoryId: string;
  products: Product[];
  reason: string;
}): {
  categories: AdminCategoryConfig[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'carsi-koleksiyonlar', 'delete');
  const session = params.session!;

  const target = params.categories.find((c) => c.id === params.categoryId);
  if (!target) throw new Error('Kategori bulunamadı.');

  const linkedProducts = params.products.filter(
    (p) => p.categorySlug === target.slug
  );
  if (linkedProducts.length > 0) {
    throw new Error(
      `Silme engellendi: "${target.name}" kategorisine bağlı ${linkedProducts.length} aktif ürün bulunuyor. Ürünler başka bir kategoriye taşınmadan kategori silinemez.`
    );
  }

  if (params.reason.trim().length < 8) {
    throw new Error('Kategori silme için en az 8 karakter gerekçe zorunludur.');
  }

  const nextCategories = params.categories
    .filter((c) => c.id !== params.categoryId)
    .map((c, idx) => ({ ...c, displayOrder: idx + 1 }));

  const auditEntry = makeAudit({
    session,
    moduleId: 'carsi-koleksiyonlar',
    action: 'delete',
    targetType: 'bazaar',
    targetId: target.id,
    targetLabel: target.name,
    summary: 'İlişkili ürünü bulunmayan kategori silindi.',
    reason: params.reason.trim(),
    severity: 'critical',
  });

  return { categories: nextCategories, auditEntry };
}

export function executeUpsertAdminCollection(params: {
  session: AdminUserSession | null;
  collections: AdminCollectionRecord[];
  draft: AdminCollectionRecord;
}): {
  collections: AdminCollectionRecord[];
  auditEntry: AdminAuditLogEntry;
} {
  const exists = params.collections.some((c) => c.id === params.draft.id);
  assertAdminPermission(
    params.session,
    'carsi-koleksiyonlar',
    exists ? 'edit' : 'create'
  );
  const session = params.session!;

  if (params.draft.title.trim().length < 3) {
    throw new Error('Koleksiyon başlığı en az 3 karakter olmalıdır.');
  }

  const normalized: AdminCollectionRecord = {
    ...params.draft,
    title: params.draft.title.trim(),
    itemCount: params.draft.productIds.length,
  };

  const nextCollections = exists
    ? params.collections.map((c) => (c.id === normalized.id ? normalized : c))
    : [normalized, ...params.collections];

  const auditEntry = makeAudit({
    session,
    moduleId: 'carsi-koleksiyonlar',
    action: exists ? 'edit' : 'create',
    targetType: 'bazaar',
    targetId: normalized.id,
    targetLabel: normalized.title,
    summary: exists
      ? `Koleksiyon güncellendi (${normalized.productIds.length} ürün, vitrin sırası #${normalized.showcaseOrder}).`
      : `Yeni koleksiyon oluşturuldu (${normalized.productIds.length} ürün).`,
  });

  return { collections: nextCollections, auditEntry };
}

export function executeDeleteAdminCollection(params: {
  session: AdminUserSession | null;
  collections: AdminCollectionRecord[];
  collectionId: string;
  reason: string;
  forceUnlinkProducts?: boolean;
}): {
  collections: AdminCollectionRecord[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'carsi-koleksiyonlar', 'delete');
  const session = params.session!;

  const target = params.collections.find((c) => c.id === params.collectionId);
  if (!target) throw new Error('Koleksiyon bulunamadı.');

  if (target.productIds.length > 0 && !params.forceUnlinkProducts) {
    throw new Error(
      `Koleksiyon koruma uyarısı: "${target.title}" koleksiyonunda ${target.productIds.length} ilişkili ürün bulunuyor. Ürünler silinmeden bağlantılarının kaldırılmasını onaylamalısınız.`
    );
  }
  if (params.reason.trim().length < 8) {
    throw new Error('Koleksiyon silme için en az 8 karakter gerekçe zorunludur.');
  }

  const nextCollections = params.collections
    .filter((c) => c.id !== params.collectionId)
    .map((c, idx) => ({ ...c, showcaseOrder: idx + 1 }));

  const auditEntry = makeAudit({
    session,
    moduleId: 'carsi-koleksiyonlar',
    action: 'delete',
    targetType: 'bazaar',
    targetId: target.id,
    targetLabel: target.title,
    summary: `Koleksiyon silindi (${target.productIds.length} ürün bağlantısı katalog ürünleri korunarak kaldırıldı).`,
    reason: params.reason.trim(),
    severity: 'critical',
  });

  return { collections: nextCollections, auditEntry };
}

// ============================================================
// 5. CAMPAIGNS & COUPONS SERVICE + RUNTIME COMMERCE SYNC
// ============================================================

export function syncCampaignsToCommerceEngine(
  campaigns: AdminCampaignCoupon[]
): void {
  setRuntimeCampaignRules(
    campaigns.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      isActive: c.isActive,
      startDate: c.startDate,
      endDate: c.endDate,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minCartKurus: c.minCartKurus,
      maxDiscountKurus: c.maxDiscountKurus,
      usageLimit: c.usageLimit,
      usedCount: c.usedCount,
      perUserLimit: c.perUserLimit,
      scopeType: c.scopeType,
      scopeIds: c.scopeIds,
    }))
  );
}

export function executeUpsertCampaign(params: {
  session: AdminUserSession | null;
  campaigns: AdminCampaignCoupon[];
  draft: Omit<AdminCampaignCoupon, 'createdBy' | 'updatedAt' | 'isDemoCampaign'>;
}): {
  campaigns: AdminCampaignCoupon[];
  savedCampaign: AdminCampaignCoupon;
  auditEntry: AdminAuditLogEntry;
} {
  const exists = params.campaigns.some((c) => c.id === params.draft.id);
  assertAdminPermission(
    params.session,
    'kampanyalar',
    exists ? 'edit' : 'create'
  );
  const session = params.session!;

  const cleanCode = params.draft.code.trim().toUpperCase().replace(/\s+/g, '');
  if (cleanCode.length < 3) {
    throw new Error('Kupon kodu en az 3 karakter olmalıdır.');
  }
  const duplicate = params.campaigns.find(
    (c) => c.code.toUpperCase() === cleanCode && c.id !== params.draft.id
  );
  if (duplicate) {
    throw new Error(`"${cleanCode}" kupon kodu zaten başka bir kampanyada tanımlı.`);
  }
  if (params.draft.startDate > params.draft.endDate) {
    throw new Error('Başlangıç tarihi bitiş tarihinden sonra olamaz.');
  }
  if (
    params.draft.discountType === 'percentage' &&
    (params.draft.discountValue <= 0 || params.draft.discountValue > 80)
  ) {
    throw new Error('Yüzde indirim oranı %1 ile %80 arasında olmalıdır.');
  }
  if (
    params.draft.discountType === 'fixed_kurus' &&
    params.draft.discountValue <= 0
  ) {
    throw new Error('Sabit indirim tutarı 0’dan büyük olmalıdır.');
  }
  if (params.draft.usageLimit < 0 || params.draft.perUserLimit < 0) {
    throw new Error('Kullanım limitleri negatif olamaz.');
  }

  const nowLabel = formatTurkishDateTime(new Date());
  const savedCampaign: AdminCampaignCoupon = {
    ...params.draft,
    code: cleanCode,
    title: params.draft.title.trim() || `${cleanCode} Demo Kampanyası`,
    createdBy: session.user.fullName,
    updatedAt: nowLabel,
    isDemoCampaign: true,
  };

  const nextCampaigns = exists
    ? params.campaigns.map((c) => (c.id === savedCampaign.id ? savedCampaign : c))
    : [savedCampaign, ...params.campaigns];

  syncCampaignsToCommerceEngine(nextCampaigns);

  const prevCampaign = exists
    ? params.campaigns.find((c) => c.id === savedCampaign.id)
    : undefined;

  const auditEntry = makeAudit({
    session,
    moduleId: 'kampanyalar',
    action: exists ? 'edit' : 'create',
    targetType: 'campaign',
    targetId: savedCampaign.id,
    targetLabel: `${savedCampaign.code} · ${savedCampaign.title}`,
    summary: exists
      ? `Kampanya kuralları güncellendi (Aktif: ${savedCampaign.isActive ? 'Evet' : 'Hayır'}).`
      : 'Yeni demo kampanya kuponu oluşturuldu ve sepet fiyatlandırma motoruna bağlandı.',
    beforeSnapshot: prevCampaign
      ? {
          code: prevCampaign.code,
          isActive: prevCampaign.isActive,
          discountValue: prevCampaign.discountValue,
        }
      : undefined,
    afterSnapshot: {
      code: savedCampaign.code,
      isActive: savedCampaign.isActive,
      discountValue: savedCampaign.discountValue,
    },
  });

  return { campaigns: nextCampaigns, savedCampaign, auditEntry };
}

export function executeDeleteCampaign(params: {
  session: AdminUserSession | null;
  campaigns: AdminCampaignCoupon[];
  campaignId: string;
  reason: string;
}): {
  campaigns: AdminCampaignCoupon[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'kampanyalar', 'delete');
  const session = params.session!;

  if (params.reason.trim().length < 8) {
    throw new Error('Kampanya silme için en az 8 karakter gerekçe zorunludur.');
  }
  const target = params.campaigns.find((c) => c.id === params.campaignId);
  if (!target) throw new Error('Kampanya bulunamadı.');

  const nextCampaigns = params.campaigns.filter(
    (c) => c.id !== params.campaignId
  );
  syncCampaignsToCommerceEngine(nextCampaigns);

  const auditEntry = makeAudit({
    session,
    moduleId: 'kampanyalar',
    action: 'delete',
    targetType: 'campaign',
    targetId: target.id,
    targetLabel: target.code,
    summary: 'Demo kampanya kuponu silindi.',
    reason: params.reason.trim(),
    beforeSnapshot: { code: target.code, usedCount: target.usedCount },
    severity: 'critical',
  });

  return { campaigns: nextCampaigns, auditEntry };
}

// ============================================================
// 6. MESSAGES & SUPPORT TICKET SERVICE
// ============================================================

export function executeUpdateSupportTicket(params: {
  session: AdminUserSession | null;
  tickets: AdminSupportTicket[];
  ticketId: string;
  nextStatus?: AdminSupportTicketStatus;
  assignedAdminId?: string;
  assignedAdminName?: string;
  resolutionNote?: string;
}): {
  tickets: AdminSupportTicket[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'mesajlar-destek', 'edit');
  const session = params.session!;

  const target = params.tickets.find((t) => t.id === params.ticketId);
  if (!target) throw new Error('Destek talebi bulunamadı.');

  const nowLabel = formatTurkishDateTime(new Date());
  const nextStatus = params.nextStatus ?? target.status;

  const nextTickets = params.tickets.map((t) =>
    t.id !== params.ticketId
      ? t
      : {
          ...t,
          status: nextStatus,
          assignedAdminId: params.assignedAdminId ?? t.assignedAdminId,
          assignedAdminName: params.assignedAdminName ?? t.assignedAdminName,
          resolutionNote: params.resolutionNote?.trim() || t.resolutionNote,
          updatedAt: nowLabel,
        }
  );

  const auditEntry = makeAudit({
    session,
    moduleId: 'mesajlar-destek',
    action: 'edit',
    targetType: 'support',
    targetId: target.ticketNumber,
    targetLabel: `${target.ticketNumber} · ${target.subject}`,
    summary: `Destek talebi güncellendi (Durum: ${nextStatus}${params.assignedAdminName ? `, Sorumlu: ${params.assignedAdminName}` : ''}).`,
    reason: params.resolutionNote?.trim(),
    beforeSnapshot: {
      status: target.status,
      assignedAdminId: target.assignedAdminId ?? null,
    },
    afterSnapshot: {
      status: nextStatus,
      assignedAdminId: params.assignedAdminId ?? target.assignedAdminId ?? null,
    },
  });

  return { tickets: nextTickets, auditEntry };
}

export function executeAddSupportMessageOrNote(params: {
  session: AdminUserSession | null;
  tickets: AdminSupportTicket[];
  ticketId: string;
  text: string;
  isInternalNote: boolean;
}): {
  tickets: AdminSupportTicket[];
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'mesajlar-destek', 'create');
  const session = params.session!;

  const trimmed = params.text.trim();
  if (trimmed.length < 4) {
    throw new Error('Mesaj veya iç not en az 4 karakter olmalıdır.');
  }

  const target = params.tickets.find((t) => t.id === params.ticketId);
  if (!target) throw new Error('Destek talebi bulunamadı.');

  const nowLabel = formatTurkishDateTime(new Date());
  const nextTickets = params.tickets.map((t) => {
    if (t.id !== params.ticketId) return t;
    if (params.isInternalNote) {
      return {
        ...t,
        updatedAt: nowLabel,
        internalNotes: [
          {
            id: `in-${Date.now()}`,
            authorName: session.user.fullName,
            authorRole: session.role.name,
            timestamp: nowLabel,
            text: trimmed,
          },
          ...t.internalNotes,
        ],
      };
    }
    return {
      ...t,
      status:
        t.status === 'Açık'
          ? ('Yanıt Bekliyor' as AdminSupportTicketStatus)
          : t.status,
      updatedAt: nowLabel,
      messages: [
        ...t.messages,
        {
          id: `sm-${Date.now()}`,
          senderRole: 'admin' as const,
          senderName: session.user.fullName,
          timestamp: nowLabel,
          text: trimmed,
          channelNote: 'Demo kayıt (Gerçek zamanlı push / SMTP e-posta gönderilmez)',
        },
      ],
    };
  });

  const auditEntry = makeAudit({
    session,
    moduleId: 'mesajlar-destek',
    action: 'create',
    targetType: 'support',
    targetId: target.ticketNumber,
    targetLabel: target.ticketNumber,
    summary: params.isInternalNote
      ? 'Destek talebine yönetici iç notu eklendi.'
      : 'Müşteri iletişim geçmişine yönetici yanıtı kaydedildi (Demo).',
  });

  return { tickets: nextTickets, auditEntry };
}

// ============================================================
// 7. REPORTING & RBAC-GUARDED CSV EXPORT SERVICE
// ============================================================

export function generateAdminReport(params: {
  reportType: AdminReportType;
  filter: AdminReportFilter;
  orders: MasterOrder[];
  stores: ArtisanStore[];
  products: Product[];
  ledgerEntries: AdminFinancialLedgerEntry[];
  campaignUsages: AdminCampaignUsageRecord[];
}): AdminReportResult {
  const { reportType, filter, orders, stores, products, ledgerEntries, campaignUsages } =
    params;

  const productCatMap = new Map<string, string>();
  for (const p of products) productCatMap.set(p.id, p.categorySlug);

  const filteredLedger = ledgerEntries.filter((e) => {
    if (filter.storeId !== 'all' && e.storeId !== filter.storeId) return false;
    if (filter.status !== 'all' && e.subOrderStatus !== filter.status) return false;
    if (filter.categorySlug !== 'all') {
      const ord = orders.find((o) => o.id === e.orderId);
      const sub = ord?.subOrders.find((s) => s.id === e.subOrderId);
      const matchesCat = sub?.items.some(
        (i) => productCatMap.get(i.productId) === filter.categorySlug
      );
      if (!matchesCat) return false;
    }
    return true;
  });

  const nowLabel = formatTurkishDateTime(new Date());

  if (reportType === 'sales') {
    const grossSum = filteredLedger.reduce(
      (s, e) => s + (e.paymentCode === 'failed' ? 0 : e.originalSubtotalKurus),
      0
    );
    const netSum = filteredLedger.reduce(
      (s, e) => s + e.adjustedPayableTotalKurus,
      0
    );
    const discountSum = filteredLedger.reduce(
      (s, e) => s + (e.paymentCode === 'failed' ? 0 : e.discountShareKurus),
      0
    );

    return {
      type: 'sales',
      title: 'Satış Raporu',
      generatedAt: nowLabel,
      summaryMetrics: [
        { label: 'Brüt Ürün Satışı', value: formatKurusTRY(grossSum) },
        { label: 'Toplam İndirim', value: formatKurusTRY(discountSum) },
        { label: 'Net Tahsil Edilebilir Satış', value: formatKurusTRY(netSum) },
      ],
      columnKeys: ['orderNumber', 'subOrderNumber', 'storeName', 'orderDate', 'status', 'gross', 'discount', 'shipping', 'netTotal'],
      headers: ['Ana Sipariş', 'Alt Sipariş', 'Üretici', 'Tarih', 'Durum', 'Brüt (TL)', 'İndirim (TL)', 'Kargo (TL)', 'Net Toplam (TL)'],
      rows: filteredLedger.map((e) => ({
        orderNumber: e.orderNumber,
        subOrderNumber: e.subOrderNumber,
        storeName: e.storeName,
        orderDate: e.orderDate,
        status: e.subOrderStatus,
        gross: formatKurusTRY(e.originalSubtotalKurus),
        discount: formatKurusTRY(e.discountShareKurus),
        shipping: formatKurusTRY(e.shippingFeeKurus),
        netTotal: formatKurusTRY(e.adjustedPayableTotalKurus),
      })),
    };
  }

  if (reportType === 'orders') {
    const filteredOrders = orders.filter((o) => {
      if (
        filter.storeId !== 'all' &&
        !o.subOrders.some((s) => s.storeId === filter.storeId)
      ) {
        return false;
      }
      if (
        filter.status !== 'all' &&
        !o.subOrders.some((s) => s.status === filter.status)
      ) {
        return false;
      }
      return true;
    });

    return {
      type: 'orders',
      title: 'Sipariş Raporu',
      generatedAt: nowLabel,
      summaryMetrics: [
        { label: 'Toplam Ana Sipariş', value: `${filteredOrders.length}` },
        {
          label: 'Toplam Alt Sipariş',
          value: `${filteredOrders.reduce((s, o) => s + o.subOrders.length, 0)}`,
        },
      ],
      columnKeys: ['orderNumber', 'createdAt', 'customer', 'vendorCount', 'payment', 'grandTotal'],
      headers: ['Ana Sipariş No', 'Tarih', 'Müşteri', 'Üretici Sayısı', 'Ödeme', 'Sipariş Toplamı'],
      rows: filteredOrders.map((o) => ({
        orderNumber: o.orderNumber,
        createdAt: o.createdAt,
        customer: o.shippingAddress.fullName,
        vendorCount: o.subOrders.length,
        payment: getOrderPaymentStatusInfo(o).shortLabel,
        grandTotal: formatKurusTRY(o.financials.adjustedGrandTotalKurus),
      })),
    };
  }

  if (reportType === 'vendors') {
    const balances = buildVendorBalances(stores, filteredLedger).filter(
      (b) => filter.storeId === 'all' || b.storeId === filter.storeId
    );
    return {
      type: 'vendors',
      title: 'Üretici Performans Raporu',
      generatedAt: nowLabel,
      summaryMetrics: [
        { label: 'Üretici Sayısı', value: `${balances.length}` },
        {
          label: 'Toplam Net Hakediş',
          value: formatKurusTRY(
            balances.reduce((s, b) => s + b.netPayableBalanceKurus, 0)
          ),
        },
      ],
      columnKeys: ['storeName', 'city', 'subOrders', 'gross', 'deductions', 'commission', 'netPayout'],
      headers: ['Üretici / Mağaza', 'Şehir', 'Alt Sipariş', 'Brüt Satış', 'İptal / İade', 'Komisyon', 'Net Hakediş'],
      rows: balances.map((b) => ({
        storeName: b.storeName,
        city: b.city,
        subOrders: b.subOrderCount,
        gross: formatKurusTRY(b.grossProductKurus),
        deductions: formatKurusTRY(b.cancelledAndRefundedKurus),
        commission: formatKurusTRY(b.commissionTotalKurus),
        netPayout: formatKurusTRY(b.netPayableBalanceKurus),
      })),
    };
  }

  if (reportType === 'products') {
    const statMap = new Map<
      string,
      { title: string; storeName: string; category: string; soldQty: number; returnedQty: number; revenueKurus: number }
    >();
    for (const o of orders) {
      if (o.paymentGateway.status === 'demo_failed') continue;
      for (const s of o.subOrders) {
        if (filter.storeId !== 'all' && s.storeId !== filter.storeId) continue;
        if (filter.status !== 'all' && s.status !== filter.status) continue;
        for (const item of s.items) {
          const catSlug = productCatMap.get(item.productId) ?? '';
          if (filter.categorySlug !== 'all' && catSlug !== filter.categorySlug) continue;
          const qb = getOrderItemQuantityBreakdown(item);
          const prev = statMap.get(item.productId) ?? {
            title: item.productTitle,
            storeName: s.storeName,
            category: item.categoryLabel,
            soldQty: 0,
            returnedQty: 0,
            revenueKurus: 0,
          };
          prev.soldQty += qb.activeQty;
          prev.returnedQty += qb.returnedQty + qb.cancelledQty;
          prev.revenueKurus += Math.round((item.netRevenueKurus * qb.activeQty) / Math.max(1, qb.totalQty));
          statMap.set(item.productId, prev);
        }
      }
    }
    const prodRows = Array.from(statMap.values());
    return {
      type: 'products',
      title: 'Ürün Performans Raporu',
      generatedAt: nowLabel,
      summaryMetrics: [
        { label: 'Satış Gören Ürün Çeşidi', value: `${prodRows.length}` },
        {
          label: 'Aktif Satış Adedi',
          value: `${prodRows.reduce((s, r) => s + r.soldQty, 0)}`,
        },
      ],
      columnKeys: ['title', 'storeName', 'category', 'soldQty', 'returnedQty', 'revenue'],
      headers: ['Ürün Adı', 'Üretici', 'Kategori', 'Aktif Adet', 'İptal/İade Adet', 'Net Ciro'],
      rows: prodRows.map((r) => ({
        title: r.title,
        storeName: r.storeName,
        category: r.category,
        soldQty: r.soldQty,
        returnedQty: r.returnedQty,
        revenue: formatKurusTRY(r.revenueKurus),
      })),
    };
  }

  if (reportType === 'commission') {
    const totalComm = filteredLedger.reduce(
      (s, e) => s + e.platformCommissionKurus,
      0
    );
    const totalNet = filteredLedger.reduce(
      (s, e) => s + e.vendorNetPayoutKurus,
      0
    );
    return {
      type: 'commission',
      title: 'Komisyon Raporu',
      generatedAt: nowLabel,
      summaryMetrics: [
        { label: 'Toplam Platform Komisyonu', value: formatKurusTRY(totalComm) },
        { label: 'Toplam Üretici Hakedişi', value: formatKurusTRY(totalNet) },
      ],
      columnKeys: ['orderNumber', 'subOrderNumber', 'storeName', 'netProduct', 'rate', 'commission', 'vendorNet'],
      headers: ['Ana Sipariş', 'Alt Sipariş', 'Üretici', 'Net Ürün Geliri', 'Oran (%)', 'Komisyon', 'Üretici Net'],
      rows: filteredLedger.map((e) => ({
        orderNumber: e.orderNumber,
        subOrderNumber: e.subOrderNumber,
        storeName: e.storeName,
        netProduct: formatKurusTRY(e.adjustedNetProductKurus),
        rate: `%${e.commissionRatePercent}`,
        commission: formatKurusTRY(e.platformCommissionKurus),
        vendorNet: formatKurusTRY(e.vendorNetPayoutKurus),
      })),
    };
  }

  if (reportType === 'returns') {
    const deductionRows = filteredLedger.filter(
      (e) =>
        e.cancelledAmountKurus > 0 ||
        e.refundedAmountKurus > 0 ||
        e.subOrderStatus.includes('İptal') ||
        e.subOrderStatus.includes('İade')
    );
    const totalDed = deductionRows.reduce(
      (s, e) => s + e.cancelledAmountKurus + e.refundedAmountKurus,
      0
    );
    return {
      type: 'returns',
      title: 'İade ve İptal Raporu',
      generatedAt: nowLabel,
      summaryMetrics: [
        { label: 'İptal / İade Kaydı', value: `${deductionRows.length}` },
        { label: 'Toplam Kesinti Tutarı', value: formatKurusTRY(totalDed) },
      ],
      columnKeys: ['orderNumber', 'subOrderNumber', 'storeName', 'status', 'cancelled', 'refunded', 'remainingPayout'],
      headers: ['Ana Sipariş', 'Alt Sipariş', 'Üretici', 'Durum', 'İptal Tutarı', 'İade Tutarı', 'Kalan Net Hakediş'],
      rows: deductionRows.map((e) => ({
        orderNumber: e.orderNumber,
        subOrderNumber: e.subOrderNumber,
        storeName: e.storeName,
        status: e.subOrderStatus,
        cancelled: formatKurusTRY(e.cancelledAmountKurus),
        refunded: formatKurusTRY(e.refundedAmountKurus),
        remainingPayout: formatKurusTRY(e.vendorNetPayoutKurus),
      })),
    };
  }

  // campaigns
  const totalDisc = campaignUsages.reduce(
    (s, u) => s + u.discountAppliedKurus,
    0
  );
  return {
    type: 'campaigns',
    title: 'Kampanya Kullanım Raporu',
    generatedAt: nowLabel,
    summaryMetrics: [
      { label: 'Kupon Kullanım Adedi', value: `${campaignUsages.length}` },
      { label: 'Toplam Uygulanan İndirim', value: formatKurusTRY(totalDisc) },
    ],
    columnKeys: ['campaignCode', 'orderNumber', 'customerName', 'discount', 'usedAt', 'source'],
    headers: ['Kupon Kodu', 'Sipariş No', 'Müşteri', 'Uygulanan İndirim', 'Tarih', 'Kaynak'],
    rows: campaignUsages.map((u) => ({
      campaignCode: u.campaignCode,
      orderNumber: u.orderNumber,
      customerName: u.customerName,
      discount: formatKurusTRY(u.discountAppliedKurus),
      usedAt: u.usedAt,
      source: u.source === 'order_history' ? 'Sipariş Kaydı' : 'Demo Örnek',
    })),
  };
}

export function exportReportToCsv(params: {
  session: AdminUserSession | null;
  report: AdminReportResult;
}): {
  csv: string;
  auditEntry: AdminAuditLogEntry;
} {
  assertAdminPermission(params.session, 'raporlar', 'export');
  const session = params.session!;

  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [
    params.report.headers.map(esc).join(','),
    ...params.report.rows.map((row) =>
      params.report.columnKeys.map((k) => esc(row[k] ?? '')).join(',')
    ),
  ];

  const auditEntry = makeAudit({
    session,
    moduleId: 'raporlar',
    action: 'export',
    targetType: 'report',
    targetId: params.report.type,
    targetLabel: params.report.title,
    summary: `${params.report.title} (${params.report.rows.length} satır) CSV olarak dışa aktarıldı.`,
  });

  return { csv: lines.join('\n'), auditEntry };
}

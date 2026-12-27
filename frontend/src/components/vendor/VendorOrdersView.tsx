import React, { useMemo, useState, useEffect } from 'react';
import {
  Search,
  MapPin,
  Phone,
  User,
  Truck,
  Clock,
  MessageSquare,
  Check,
  AlertCircle,
  AlertTriangle,
  FileText,
  Sparkles,
  ArrowLeft,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  CalendarClock,
  ClipboardList,
  ShieldCheck,
  PackageCheck,
  Layers,
  History,
  X,
} from 'lucide-react';
import {
  ArtisanStore,
  OrderStatus,
  Product,
  ProductionTask,
  ProductionType,
  VendorOrderFilterKey,
  VendorSettings,
} from '../../types/mall';
import {
  ACTIVE_PROGRESSION_STEPS,
  formatKurusTRY,
} from '../../utils/commerce';
import {
  getOrderStatusBadgeClasses,
  getProductionDurationDays,
  getSubOrderDelayInfo,
  isLiveOrderRecord,
  matchesVendorOrderFilter,
  parseOrderDateToMs,
  SubOrderDelayInfo,
  VendorSubOrderRecord,
} from './vendorUiHelpers';
import { MediaFrame } from '../MediaFrame';

interface VendorOrdersViewProps {
  store: ArtisanStore;
  vendorOrders: VendorSubOrderRecord[];
  products: Product[];
  tasks: ProductionTask[];
  settings: VendorSettings;
  initialSelectedSubOrderId?: string | null;
  onClearInitialSelection?: () => void;
  onUpdateOrderStatus: (
    masterOrderId: string,
    subOrderId: string,
    nextStatus: OrderStatus,
    note?: string
  ) => void;
  onUpdateShippingInfo: (
    masterOrderId: string,
    subOrderId: string,
    carrierName: string,
    trackingCode: string,
    markAsShipped?: boolean
  ) => void;
  onOpenMessageForOrder: (
    orderNumber: string,
    customerName: string,
    productTitle: string
  ) => void;
}

type OrderSourceFilter = 'all' | 'live' | 'demo';
type OrderSortKey =
  | 'priority'
  | 'date-desc'
  | 'date-asc'
  | 'delivery-asc'
  | 'delivery-desc'
  | 'amount-desc'
  | 'amount-asc'
  | 'duration-desc';

const FILTER_TABS: Array<{ key: VendorOrderFilterKey; label: string }> = [
  { key: 'all', label: 'Tümü' },
  { key: 'yeni', label: 'Yeni sipariş' },
  { key: 'onay-bekliyor', label: 'Onay bekliyor' },
  { key: 'uretim-bekliyor', label: 'Üretim bekliyor' },
  { key: 'uretimde', label: 'Üretimde' },
  { key: 'hazirlaniyor', label: 'Hazırlanıyor' },
  { key: 'kargoya-hazir', label: 'Kargoya hazır' },
  { key: 'kargoya-verildi', label: 'Kargoya verildi' },
  { key: 'teslim-edildi', label: 'Teslim edildi' },
  { key: 'iptal-iade', label: 'İptal / İade' },
];

const WORKFLOW_ACTIONS: Array<{ status: OrderStatus; label: string }> = [
  { status: 'Sipariş onaylandı', label: 'Onayla' },
  { status: 'Üretim bekliyor', label: 'Üretim Sırası' },
  { status: 'Üretimde', label: 'Üretimde' },
  { status: 'Hazırlandı', label: 'Kargoya Hazır' },
  { status: 'Kargoya verildi', label: 'Kargoya Ver' },
  { status: 'Teslim edildi', label: 'Teslim Edildi' },
];

const PRODUCTION_TYPE_OPTIONS: Array<{ value: 'all' | ProductionType; label: string }> = [
  { value: 'all', label: 'Tüm Üretim Türleri' },
  { value: 'Hazır ürün', label: 'Hazır ürün' },
  { value: 'Sipariş üzerine üretim', label: 'Sipariş üzerine üretim' },
  { value: 'Kişiye özel üretim', label: 'Kişiye özel üretim' },
  { value: 'Toplu sipariş', label: 'Toplu sipariş' },
];

const CLOSED_STATUSES: OrderStatus[] = ['İptal edildi', 'İade tamamlandı'];

interface EnrichedVendorOrder {
  record: VendorSubOrderRecord;
  delay: SubOrderDelayInfo;
  isLive: boolean;
  createdAtMs: number;
  deliveryMs: number;
  durationDays: number;
  totalUnits: number;
  hasPersonalization: boolean;
}

function getNextRecommendedStatus(status: OrderStatus): OrderStatus | null {
  const idx = ACTIVE_PROGRESSION_STEPS.indexOf(status);
  if (idx === -1 || idx >= ACTIVE_PROGRESSION_STEPS.length - 1) return null;
  return ACTIVE_PROGRESSION_STEPS[idx + 1];
}

function splitDateLabel(raw: string): { datePart: string; timePart?: string } {
  const parts = raw.split(' · ');
  return {
    datePart: parts[0] || raw,
    timePart: parts[1],
  };
}

export const VendorOrdersView: React.FC<VendorOrdersViewProps> = ({
  store,
  vendorOrders,
  products,
  tasks,
  settings,
  initialSelectedSubOrderId,
  onClearInitialSelection,
  onUpdateOrderStatus,
  onUpdateShippingInfo,
  onOpenMessageForOrder,
}) => {
  const [filter, setFilter] = useState<VendorOrderFilterKey>('all');
  const [sourceFilter, setSourceFilter] = useState<OrderSourceFilter>('all');
  const [productionTypeFilter, setProductionTypeFilter] = useState<'all' | ProductionType>('all');
  const [delayedOnly, setDelayedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<OrderSortKey>('priority');
  const [search, setSearch] = useState('');
  const [compactViewMode, setCompactViewMode] = useState<'table' | 'cards'>('table');
  const [openSubOrderId, setOpenSubOrderId] = useState<string | null>(
    initialSelectedSubOrderId || null
  );

  // Sync deep-link selection from Overview ("Son Siparişler")
  useEffect(() => {
    if (initialSelectedSubOrderId) {
      setOpenSubOrderId(initialSelectedSubOrderId);
    }
  }, [initialSelectedSubOrderId]);

  // Reset detail selection when switching stores to enforce strict store isolation
  useEffect(() => {
    setOpenSubOrderId((prev) => {
      if (!prev) return null;
      const stillInStore = vendorOrders.some(
        (r) => r.subOrder.id === prev && r.subOrder.storeId === store.id
      );
      return stillInStore ? prev : null;
    });
  }, [store.id, vendorOrders]);

  // Defensive store isolation + enriched metadata (no new persisted data models)
  const enrichedOrders: EnrichedVendorOrder[] = useMemo(() => {
    return vendorOrders
      .filter((record) => record.subOrder.storeId === store.id)
      .map((record) => {
        const { masterOrder, subOrder } = record;
        const delay = getSubOrderDelayInfo(masterOrder, subOrder, tasks);
        const isLive = isLiveOrderRecord(masterOrder);
        const createdAtMs = parseOrderDateToMs(masterOrder.createdAt);
        const deliveryMs = parseOrderDateToMs(
          delay.dueDateIso || subOrder.estimatedDeliveryDate
        );
        const durationDays = getProductionDurationDays(subOrder);
        const totalUnits = subOrder.items.reduce((sum, i) => sum + i.quantity, 0);
        const hasPersonalization = subOrder.items.some(
          (i) =>
            Boolean(i.customNote) ||
            Boolean(i.orderDetails?.customName) ||
            Boolean(i.orderDetails?.eventDate) ||
            Boolean(i.orderDetails?.specialNote) ||
            i.productionType === 'Kişiye özel üretim'
        );

        return {
          record,
          delay,
          isLive,
          createdAtMs,
          deliveryMs,
          durationDays,
          totalUnits,
          hasPersonalization,
        };
      });
  }, [vendorOrders, store.id, tasks]);

  // Data-source counts (Live vs Demo)
  const liveOrdersCount = useMemo(
    () => enrichedOrders.filter((o) => o.isLive).length,
    [enrichedOrders]
  );
  const demoOrdersCount = enrichedOrders.length - liveOrdersCount;

  // Source-scoped list for accurate workflow tab counts & KPIs
  const sourceScopedOrders = useMemo(() => {
    if (sourceFilter === 'live') return enrichedOrders.filter((o) => o.isLive);
    if (sourceFilter === 'demo') return enrichedOrders.filter((o) => !o.isLive);
    return enrichedOrders;
  }, [enrichedOrders, sourceFilter]);

  const delayedOrdersCount = useMemo(
    () => sourceScopedOrders.filter((o) => o.delay.isDelayed).length,
    [sourceScopedOrders]
  );

  const activeProductionCount = useMemo(
    () =>
      sourceScopedOrders.filter((o) =>
        ['Sipariş alındı', 'Sipariş onaylandı', 'Üretim bekliyor', 'Üretimde'].includes(
          o.record.subOrder.status
        )
      ).length,
    [sourceScopedOrders]
  );

  const readyToShipCount = useMemo(
    () =>
      sourceScopedOrders.filter((o) => o.record.subOrder.status === 'Hazırlandı')
        .length,
    [sourceScopedOrders]
  );

  const totalNetPayoutKurus = useMemo(
    () =>
      sourceScopedOrders.reduce(
        (sum, o) => sum + o.record.subOrder.financials.adjustedVendorNetPayoutKurus,
        0
      ),
    [sourceScopedOrders]
  );

  // Filtered & sorted list
  const visibleOrders = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr-TR');

    const matched = sourceScopedOrders.filter((item) => {
      const { masterOrder, subOrder } = item.record;
      if (!matchesVendorOrderFilter(subOrder, filter)) return false;
      if (delayedOnly && !item.delay.isDelayed) return false;
      if (
        productionTypeFilter !== 'all' &&
        !subOrder.items.some((i) => i.productionType === productionTypeFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        subOrder.subOrderNumber.toLocaleLowerCase('tr-TR').includes(q) ||
        masterOrder.orderNumber.toLocaleLowerCase('tr-TR').includes(q) ||
        masterOrder.shippingAddress.fullName.toLocaleLowerCase('tr-TR').includes(q) ||
        masterOrder.shippingAddress.city.toLocaleLowerCase('tr-TR').includes(q) ||
        masterOrder.shippingAddress.district.toLocaleLowerCase('tr-TR').includes(q) ||
        (subOrder.trackingCode || '').toLocaleLowerCase('tr-TR').includes(q) ||
        subOrder.items.some((i) =>
          i.productTitle.toLocaleLowerCase('tr-TR').includes(q)
        )
      );
    });

    const sorted = [...matched];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'priority': {
          // Delayed first, then newest live/recent orders
          if (a.delay.isDelayed !== b.delay.isDelayed) {
            return a.delay.isDelayed ? -1 : 1;
          }
          if (a.delay.isDelayed && b.delay.isDelayed) {
            return b.delay.overdueDays - a.delay.overdueDays;
          }
          if (a.isLive !== b.isLive) {
            return a.isLive ? -1 : 1;
          }
          return b.createdAtMs - a.createdAtMs;
        }
        case 'date-desc':
          return b.createdAtMs - a.createdAtMs;
        case 'date-asc':
          return a.createdAtMs - b.createdAtMs;
        case 'delivery-asc':
          return (a.deliveryMs || Number.MAX_SAFE_INTEGER) - (b.deliveryMs || Number.MAX_SAFE_INTEGER);
        case 'delivery-desc':
          return b.deliveryMs - a.deliveryMs;
        case 'amount-desc':
          return (
            b.record.subOrder.financials.adjustedPayableTotalKurus -
            a.record.subOrder.financials.adjustedPayableTotalKurus
          );
        case 'amount-asc':
          return (
            a.record.subOrder.financials.adjustedPayableTotalKurus -
            b.record.subOrder.financials.adjustedPayableTotalKurus
          );
        case 'duration-desc':
          return b.durationDays - a.durationDays;
      }
    });

    return sorted;
  }, [sourceScopedOrders, filter, delayedOnly, productionTypeFilter, search, sortBy]);

  // Active order when in Detail View
  const activeEnriched = useMemo(() => {
    if (!openSubOrderId) return null;
    return (
      enrichedOrders.find((o) => o.record.subOrder.id === openSubOrderId) || null
    );
  }, [enrichedOrders, openSubOrderId]);

  const activeListIndex = useMemo(() => {
    if (!activeEnriched) return -1;
    return visibleOrders.findIndex(
      (o) => o.record.subOrder.id === activeEnriched.record.subOrder.id
    );
  }, [visibleOrders, activeEnriched]);

  const [carrierInput, setCarrierInput] = useState('');
  const [trackingInput, setTrackingInput] = useState('');
  const [statusNote, setStatusNote] = useState('');

  useEffect(() => {
    if (activeEnriched) {
      setCarrierInput(activeEnriched.record.subOrder.carrierName);
      setTrackingInput(activeEnriched.record.subOrder.trackingCode || '');
      setStatusNote('');
    }
  }, [activeEnriched?.record.subOrder.id]);

  const handleCloseDetail = () => {
    setOpenSubOrderId(null);
    onClearInitialSelection?.();
  };

  const handleSaveTracking = (markAsShipped: boolean) => {
    if (!activeEnriched) return;
    const { masterOrder, subOrder } = activeEnriched.record;
    if (CLOSED_STATUSES.includes(subOrder.status)) return;
    const code =
      trackingInput.trim() ||
      `ARS-TRK-${Math.floor(100000 + Math.random() * 899999)}`;
    setTrackingInput(code);
    onUpdateShippingInfo(
      masterOrder.id,
      subOrder.id,
      carrierInput,
      code,
      markAsShipped
    );
  };

  const handleResetFilters = () => {
    setFilter('all');
    setSourceFilter('all');
    setProductionTypeFilter('all');
    setDelayedOnly(false);
    setSearch('');
    setSortBy('priority');
  };

  const hasActiveFilters =
    filter !== 'all' ||
    sourceFilter !== 'all' ||
    productionTypeFilter !== 'all' ||
    delayedOnly ||
    search.trim().length > 0;

  const toggleColumnSort = (ascKey: OrderSortKey, descKey: OrderSortKey) => {
    setSortBy((current) => (current === descKey ? ascKey : descKey));
  };

  // =========================================================================
  // ORDER DETAIL WORKSPACE (Full-Width Professional View)
  // =========================================================================
  if (activeEnriched) {
    const { masterOrder, subOrder } = activeEnriched.record;
    const { delay, isLive } = activeEnriched;
    const isClosed = CLOSED_STATUSES.includes(subOrder.status);
    const isReturnRequested = subOrder.status === 'İade talebi oluşturuldu';
    const isExceptionStatus = isClosed || isReturnRequested;
    const activeStepIndex = ACTIVE_PROGRESSION_STEPS.indexOf(subOrder.status);
    const nextRecommended = getNextRecommendedStatus(subOrder.status);
    const isMultiVendorMaster = masterOrder.subOrders.length > 1;

    // Map latest timestamp per status from statusHistory for the visual timeline
    const stepTimestampMap = new Map<OrderStatus, string>();
    for (const evt of subOrder.statusHistory) {
      stepTimestampMap.set(evt.status, evt.timestamp);
    }

    // Match catalog products for production instructions (technique, material, productionNote, careInfo)
    const matchedProducts = subOrder.items
      .map((item) => ({
        item,
        product: products.find((p) => p.id === item.productId),
      }));

    // Collect distinct customer notes
    const itemNotes = subOrder.items
      .map((i) => ({
        title: i.productTitle,
        note: i.orderDetails?.specialNote || i.customNote,
      }))
      .filter((x) => Boolean(x.note));

    return (
      <div className="space-y-5">
        {/* Top Breadcrumb / Navigation Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleCloseDetail}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] border border-[#D5C6AE] bg-[#FFFDF9] text-xs font-semibold text-[#20201F] hover:border-[#20201F] transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Sipariş Listesine Dön</span>
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="tabular-nums font-editorial text-xl sm:text-2xl font-semibold text-[#20201F]">
                  {subOrder.subOrderNumber}
                </h1>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-[4px] border text-[11px] font-semibold ${getOrderStatusBadgeClasses(
                    subOrder.status
                  )}`}
                >
                  {subOrder.status}
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-[4px] border text-[10px] font-semibold uppercase tracking-[0.06em] ${
                    isLive
                      ? 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30'
                      : 'bg-[#F5F0E8] text-[#6E593D] border-[#D5C6AE]'
                  }`}
                >
                  {isLive ? 'Canlı Sipariş' : 'Demo Veri'}
                </span>
                {delay.isDelayed && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#DC2626]/12 text-[#B91C1C] border border-[#DC2626]/35 text-[11px] font-semibold">
                    <AlertTriangle className="w-3 h-3" />
                    <span>{delay.overdueDays} gün gecikti</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-[#34312C]/75 mt-0.5">
                Ana Sipariş: <strong className="tabular-nums">{masterOrder.orderNumber}</strong> ·
                Tarih: <span className="tabular-nums">{masterOrder.createdAt}</span> · Kaynak:{' '}
                <span>{masterOrder.demoSourceLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {visibleOrders.length > 1 && activeListIndex !== -1 && (
              <div className="inline-flex items-center rounded-[6px] border border-[#D5C6AE] bg-[#FFFDF9] overflow-hidden">
                <button
                  type="button"
                  disabled={activeListIndex <= 0}
                  onClick={() =>
                    setOpenSubOrderId(
                      visibleOrders[activeListIndex - 1].record.subOrder.id
                    )
                  }
                  aria-label="Önceki sipariş"
                  className="px-2.5 py-2 text-[#20201F] hover:bg-[#F5F0E8] disabled:opacity-35"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="tabular-nums px-2.5 text-[11px] font-semibold text-[#34312C] border-x border-[#D5C6AE]/70">
                  {activeListIndex + 1} / {visibleOrders.length}
                </span>
                <button
                  type="button"
                  disabled={activeListIndex >= visibleOrders.length - 1}
                  onClick={() =>
                    setOpenSubOrderId(
                      visibleOrders[activeListIndex + 1].record.subOrder.id
                    )
                  }
                  aria-label="Sonraki sipariş"
                  className="px-2.5 py-2 text-[#20201F] hover:bg-[#F5F0E8] disabled:opacity-35"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                onOpenMessageForOrder(
                  masterOrder.orderNumber,
                  masterOrder.shippingAddress.fullName,
                  subOrder.items[0]?.productTitle || 'Sipariş'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] border border-[#20201F] bg-[#FFFDF9] text-xs font-semibold text-[#20201F] hover:bg-[#F5F0E8] whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Müşteriye Mesaj Gönder</span>
            </button>
          </div>
        </div>

        {/* Delayed Warning Banner */}
        {delay.isDelayed && (
          <div className="p-4 rounded-[8px] bg-[#DC2626]/[0.07] border border-[#DC2626]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold text-[#991B1B]">
                  Geciken Sipariş Uyarısı · Planlanan tarihten {delay.overdueDays} gün geçti
                </p>
                <p className="text-[#7F1D1D]/90 mt-0.5">{delay.reason}</p>
              </div>
            </div>
            {nextRecommended && (
              <button
                type="button"
                onClick={() =>
                  onUpdateOrderStatus(
                    masterOrder.id,
                    subOrder.id,
                    nextRecommended,
                    'Geciken sipariş önceliklendirilerek sonraki aşamaya geçirildi.'
                  )
                }
                className="px-3.5 py-2 rounded-[6px] bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] whitespace-nowrap shrink-0"
              >
                Önceliklendir: {nextRecommended}
              </button>
            )}
          </div>
        )}

        {/* Multi-vendor Master Order Isolation Context */}
        {isMultiVendorMaster && (
          <div className="px-4 py-3 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] flex items-center gap-2.5 text-xs text-[#34312C]">
            <Layers className="w-4 h-4 text-[#A58B68] shrink-0" />
            <p>
              Bu kayıt, toplam{' '}
              <strong className="tabular-nums">{masterOrder.subOrders.length}</strong> farklı
              atölyeden oluşan{' '}
              <strong className="tabular-nums">{masterOrder.orderNumber}</strong> ana siparişinin{' '}
              <strong>{store.storeName}</strong> alt siparişidir. Durum ve kargo işlemleriniz
              yalnızca kendi mağaza paketinizi etkiler.
            </p>
          </div>
        )}

        {/* Visual Production & Fulfillment Stage Timeline */}
        <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#D5C6AE]/70">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#A58B68] font-semibold">
                Üretim &amp; Sevkiyat Durum Çizelgesi
              </p>
              <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
                Üretim Aşamaları Takibi
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#34312C]">
              <span>
                Üretim Durumu: <strong className="text-[#20201F]">{subOrder.productionStatus}</strong>
              </span>
              <span className="text-[#D5C6AE]">|</span>
              <span>
                Sevkiyat: <strong className="text-[#20201F]">{subOrder.shippingStatus}</strong>
              </span>
            </div>
          </div>

          {isExceptionStatus ? (
            <div className="mt-4 p-4 rounded-[6px] bg-[#DC2626]/[0.06] border border-[#DC2626]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs">
                <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#991B1B]">
                    İstisnai Durum: {subOrder.status}
                  </p>
                  <p className="text-[#34312C]/85 mt-0.5">
                    {subOrder.cancelReason ||
                      subOrder.returnReason ||
                      'Bu alt sipariş iptal veya satış sonrası iade akışına alınmıştır.'}
                  </p>
                </div>
              </div>
              <span className="tabular-nums text-[11px] font-semibold text-[#B91C1C] shrink-0">
                {subOrder.returnRequestedAt || subOrder.statusHistory[subOrder.statusHistory.length - 1]?.timestamp}
              </span>
            </div>
          ) : (
            <div className="mt-4">
              {/* Desktop Horizontal Stepper */}
              <div className="hidden lg:grid lg:grid-cols-7 gap-2 relative">
                {ACTIVE_PROGRESSION_STEPS.map((step, idx) => {
                  const isCompleted = activeStepIndex > idx;
                  const isCurrent = activeStepIndex === idx;
                  const ts = stepTimestampMap.get(step);
                  return (
                    <div key={step} className="relative flex flex-col items-center text-center px-1">
                      {/* Connector Line */}
                      {idx < ACTIVE_PROGRESSION_STEPS.length - 1 && (
                        <div
                          className={`absolute top-3.5 left-1/2 w-full h-[2px] ${
                            isCompleted ? 'bg-[#20201F]' : 'bg-[#D5C6AE]/70'
                          }`}
                        />
                      )}

                      {/* Node */}
                      <div
                        className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold border transition-colors ${
                          isCompleted
                            ? 'bg-[#20201F] border-[#20201F] text-[#F5F0E8]'
                            : isCurrent
                              ? 'bg-[#A58B68] border-[#20201F] text-[#20201F] ring-4 ring-[#A58B68]/25'
                              : 'bg-[#FFFDF9] border-[#D5C6AE] text-[#34312C]/60'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                        ) : (
                          <span className="tabular-nums">{idx + 1}</span>
                        )}
                      </div>

                      <p
                        className={`mt-2 text-[11px] leading-tight ${
                          isCurrent
                            ? 'font-bold text-[#20201F]'
                            : isCompleted
                              ? 'font-semibold text-[#34312C]'
                              : 'font-medium text-[#34312C]/55'
                        }`}
                      >
                        {step}
                      </p>
                      <p className="mt-0.5 text-[10px] tabular-nums text-[#34312C]/65 truncate max-w-full">
                        {ts ? splitDateLabel(ts).datePart : isCurrent ? 'Aktif aşama' : '—'}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Tablet & Mobile Vertical Stepper */}
              <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ACTIVE_PROGRESSION_STEPS.map((step, idx) => {
                  const isCompleted = activeStepIndex > idx;
                  const isCurrent = activeStepIndex === idx;
                  const ts = stepTimestampMap.get(step);
                  return (
                    <div
                      key={step}
                      className={`flex items-center gap-2.5 p-2.5 rounded-[6px] border ${
                        isCurrent
                          ? 'bg-[#F5F0E8] border-[#A58B68]'
                          : isCompleted
                            ? 'bg-[#FFFDF9] border-[#20201F]/30'
                            : 'bg-[#FFFDF9] border-[#D5C6AE]/60 opacity-65'
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 ${
                          isCompleted
                            ? 'bg-[#20201F] text-[#F5F0E8]'
                            : isCurrent
                              ? 'bg-[#A58B68] text-[#20201F]'
                              : 'bg-[#F5F0E8] text-[#34312C]'
                        }`}
                      >
                        {isCompleted ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#20201F] truncate">
                          {step}
                        </p>
                        <p className="text-[10px] tabular-nums text-[#34312C]/70 truncate">
                          {ts || (isCurrent ? 'Aktif aşama' : 'Bekliyor')}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Main 12-Column Detail Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 xl:gap-6 items-start">
          {/* LEFT 8 COLS: Items, Options, Personalization, Notes, Production Instructions, History */}
          <div className="xl:col-span-8 min-w-0 space-y-5">
            {/* Sipariş Kalemleri, Ürün Seçenekleri & Kişiselleştirme */}
            <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D5C6AE]/70">
                <div>
                  <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
                    Sipariş Kalemleri, Ürün Seçenekleri ve Kişiselleştirme
                  </h2>
                  <p className="text-xs text-[#34312C]/75">
                    {subOrder.items.length} kalem · Toplam{' '}
                    <span className="tabular-nums font-semibold">
                      {activeEnriched.totalUnits}
                    </span>{' '}
                    adet el emeği ürün
                  </p>
                </div>
                <span className="text-xs tabular-nums font-semibold text-[#20201F]">
                  {formatKurusTRY(subOrder.financials.adjustedSubtotalKurus)}
                </span>
              </div>

              <div className="space-y-3.5">
                {subOrder.items.map((item) => {
                  const details = item.orderDetails;
                  const hasStructuredDetails = Boolean(
                    details?.customName ||
                      details?.eventDate ||
                      details?.requestedDeliveryDate ||
                      details?.bulkPackQty ||
                      details?.specialNote
                  );

                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-[6px] border border-[#D5C6AE] bg-[#FFFDF9] space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row gap-3.5">
                        <MediaFrame
                          src={item.productImage}
                          alt={item.productTitle}
                          className="w-18 h-18 sm:w-20 sm:h-20 rounded-[6px] border border-[#D5C6AE]/80 shrink-0"
                        />
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-[#20201F]">
                                  {item.productTitle}
                                </p>
                                {item.itemStatus !== 'Aktif' && (
                                  <span className="px-2 py-0.5 rounded-[4px] bg-[#DC2626]/10 border border-[#DC2626]/30 text-[10px] font-semibold text-[#B91C1C]">
                                    {item.itemStatus}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#34312C]/75 mt-0.5">
                                {item.categoryLabel} · {item.subCraft}
                              </p>
                            </div>
                            <div className="sm:text-right shrink-0">
                              <p className="tabular-nums text-sm font-semibold text-[#20201F]">
                                {formatKurusTRY(item.lineTotalKurus)}
                              </p>
                              <p className="tabular-nums text-[11px] text-[#34312C]/70">
                                {item.quantity} adet × {formatKurusTRY(item.unitPriceKurus)}
                              </p>
                            </div>
                          </div>

                          {/* Product Options Grid */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                            <div className="px-2.5 py-1.5 rounded-[5px] bg-[#F5F0E8]/70 border border-[#D5C6AE]/70">
                              <span className="block text-[10px] uppercase tracking-[0.06em] text-[#34312C]/65">
                                Üretim Türü
                              </span>
                              <span className="text-xs font-semibold text-[#20201F]">
                                {item.productionType}
                              </span>
                            </div>
                            <div className="px-2.5 py-1.5 rounded-[5px] bg-[#F5F0E8]/70 border border-[#D5C6AE]/70">
                              <span className="block text-[10px] uppercase tracking-[0.06em] text-[#34312C]/65">
                                Renk / Ton
                              </span>
                              <span className="text-xs font-semibold text-[#20201F]">
                                {item.selectedColor || 'Standart'}
                              </span>
                            </div>
                            <div className="px-2.5 py-1.5 rounded-[5px] bg-[#F5F0E8]/70 border border-[#D5C6AE]/70">
                              <span className="block text-[10px] uppercase tracking-[0.06em] text-[#34312C]/65">
                                Ölçü / Ebat
                              </span>
                              <span className="text-xs font-semibold text-[#20201F]">
                                {item.selectedSize || 'Standart'}
                              </span>
                            </div>
                            <div className="px-2.5 py-1.5 rounded-[5px] bg-[#F5F0E8]/70 border border-[#D5C6AE]/70">
                              <span className="block text-[10px] uppercase tracking-[0.06em] text-[#34312C]/65">
                                Üretim Süresi
                              </span>
                              <span className="text-xs font-semibold text-[#20201F]">
                                {item.craftPrepTime}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Personalization Info Block */}
                      {(hasStructuredDetails || item.customNote) && (
                        <div className="p-3.5 rounded-[6px] bg-[#A58B68]/10 border border-[#A58B68]/35 space-y-2">
                          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.08em] font-semibold text-[#6E593D]">
                            <Sparkles className="w-3.5 h-3.5 text-[#A58B68]" />
                            <span>Kişiselleştirme Bilgileri</span>
                          </div>
                          {hasStructuredDetails && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                              {details?.customName && (
                                <div className="bg-[#FFFDF9] px-2.5 py-1.5 rounded-[5px] border border-[#D5C6AE]/80">
                                  <span className="text-[10px] text-[#34312C]/70 block">
                                    İsim / Monogram
                                  </span>
                                  <strong className="text-[#20201F]">
                                    {details.customName}
                                  </strong>
                                </div>
                              )}
                              {details?.eventDate && (
                                <div className="bg-[#FFFDF9] px-2.5 py-1.5 rounded-[5px] border border-[#D5C6AE]/80">
                                  <span className="text-[10px] text-[#34312C]/70 block">
                                    Etkinlik Tarihi
                                  </span>
                                  <strong className="tabular-nums text-[#20201F]">
                                    {details.eventDate}
                                  </strong>
                                </div>
                              )}
                              {details?.requestedDeliveryDate && (
                                <div className="bg-[#FFFDF9] px-2.5 py-1.5 rounded-[5px] border border-[#D5C6AE]/80">
                                  <span className="text-[10px] text-[#34312C]/70 block">
                                    İstenen Teslim
                                  </span>
                                  <strong className="tabular-nums text-[#20201F]">
                                    {details.requestedDeliveryDate}
                                  </strong>
                                </div>
                              )}
                              {details?.bulkPackQty && (
                                <div className="bg-[#FFFDF9] px-2.5 py-1.5 rounded-[5px] border border-[#D5C6AE]/80">
                                  <span className="text-[10px] text-[#34312C]/70 block">
                                    Toplu Set Adedi
                                  </span>
                                  <strong className="tabular-nums text-[#20201F]">
                                    {details.bulkPackQty} Adet
                                  </strong>
                                </div>
                              )}
                            </div>
                          )}
                          {(details?.specialNote || item.customNote) && (
                            <p className="text-xs text-[#20201F] leading-relaxed">
                              <span className="font-semibold">İşleme / Detay Talimatı: </span>
                              {details?.specialNote || item.customNote}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Müşteri Notları & Atölye Üretim Talimatları (2-Col Balanced Grid) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Müşteri Notları */}
              <section className="min-w-0 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
                <div className="flex items-center gap-2 pb-2.5 border-b border-[#D5C6AE]/70">
                  <MessageSquare className="w-4 h-4 text-[#A58B68]" />
                  <h2 className="font-editorial text-base font-semibold text-[#20201F]">
                    Müşteri Notları
                  </h2>
                </div>

                {masterOrder.orderNote || itemNotes.length > 0 ? (
                  <div className="space-y-2.5 text-xs">
                    {masterOrder.orderNote && (
                      <div className="p-3 rounded-[6px] bg-[#F5F0E8]/75 border border-[#D5C6AE]/80">
                        <p className="text-[10px] uppercase tracking-[0.08em] text-[#A58B68] font-semibold">
                          Genel Sipariş Notu
                        </p>
                        <p className="text-[#20201F] mt-1 leading-relaxed">
                          “{masterOrder.orderNote}”
                        </p>
                      </div>
                    )}
                    {itemNotes
                      .filter((n) => n.note !== masterOrder.orderNote)
                      .map((entry, idx) => (
                        <div
                          key={`${entry.title}-${idx}`}
                          className="p-3 rounded-[6px] bg-[#F5F0E8]/45 border border-[#D5C6AE]/70"
                        >
                          <p className="text-[11px] font-semibold text-[#34312C]">
                            {entry.title}
                          </p>
                          <p className="text-[#20201F] mt-1 leading-relaxed">
                            {entry.note}
                          </p>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#34312C]/70 py-2">
                    Müşteri bu sipariş için ek teslimat veya hediye notu bırakmadı.
                  </p>
                )}
              </section>

              {/* Atölye Üretim Talimatları */}
              <section className="min-w-0 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
                <div className="flex items-center gap-2 pb-2.5 border-b border-[#D5C6AE]/70">
                  <ClipboardList className="w-4 h-4 text-[#A58B68]" />
                  <h2 className="font-editorial text-base font-semibold text-[#20201F]">
                    Üretim ve Paketleme Talimatları
                  </h2>
                </div>

                <div className="space-y-3 text-xs">
                  {matchedProducts.map(({ item, product }) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-[6px] bg-[#F5F0E8]/60 border border-[#D5C6AE]/80 space-y-1.5"
                    >
                      <p className="font-semibold text-[#20201F]">{item.productTitle}</p>
                      {product?.material && (
                        <p className="text-[#34312C]">
                          <strong className="text-[#20201F]">Malzeme:</strong> {product.material}
                        </p>
                      )}
                      {product?.technique && (
                        <p className="text-[#34312C]">
                          <strong className="text-[#20201F]">Teknik:</strong> {product.technique}
                        </p>
                      )}
                      <p className="text-[#34312C]">
                        <strong className="text-[#20201F]">Üretim Notu:</strong>{' '}
                        {product?.productionNote ||
                          `${item.productionType} · ${item.craftPrepTime} hazırlık standardı.`}
                      </p>
                    </div>
                  ))}

                  {delay.linkedTask && (
                    <div className="p-3 rounded-[6px] bg-[#A58B68]/10 border border-[#A58B68]/35 space-y-1">
                      <p className="text-[10px] uppercase tracking-[0.08em] text-[#6E593D] font-semibold flex items-center gap-1.5">
                        <CalendarClock className="w-3.5 h-3.5 text-[#A58B68]" />
                        <span>Üretim Takvimi Kaydı ({delay.linkedTask.stage})</span>
                      </p>
                      <p className="tabular-nums text-[#20201F]">
                        Planlanan: <strong>{delay.linkedTask.scheduledDate}</strong> · Bitiş:{' '}
                        <strong>{delay.linkedTask.dueDate}</strong> · Süre:{' '}
                        <strong>{delay.linkedTask.craftHours} saat</strong>
                      </p>
                      {delay.linkedTask.note && (
                        <p className="text-[#34312C]">{delay.linkedTask.note}</p>
                      )}
                    </div>
                  )}

                  <div className="p-3 rounded-[6px] border border-[#D5C6AE]/80 bg-[#FFFDF9]">
                    <p className="text-[10px] uppercase tracking-[0.08em] text-[#A58B68] font-semibold flex items-center gap-1.5">
                      <PackageCheck className="w-3.5 h-3.5" />
                      <span>Atölye Paketleme Standardı</span>
                    </p>
                    <p className="text-[#34312C] mt-1 leading-relaxed">
                      {settings.packagingNote}
                    </p>
                  </div>
                </div>
              </section>
            </div>

            {/* Active Return / Cancel Requests */}
            {subOrder.afterSalesRequests.length > 0 && (
              <section className="p-4 sm:p-5 rounded-[8px] bg-[#DC2626]/[0.05] border border-[#DC2626]/35 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#B91C1C] flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Aktif İptal / İade Talebi</span>
                  </p>
                  {isReturnRequested && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateOrderStatus(
                          masterOrder.id,
                          subOrder.id,
                          'İade tamamlandı',
                          'Üretici iade paketini teslim aldı ve iade sürecini onayladı.'
                        )
                      }
                      className="px-3.5 py-2 rounded-[6px] bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B] whitespace-nowrap"
                    >
                      İadeyi Onayla ve Tamamla
                    </button>
                  )}
                </div>
                {subOrder.afterSalesRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3 rounded-[6px] bg-[#FFFDF9] border border-[#DC2626]/20 text-xs text-[#34312C] space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-[#20201F]">
                        {req.requestNumber} · {req.reason} ({req.status})
                      </p>
                      <span className="tabular-nums text-[11px] font-semibold text-[#B91C1C]">
                        Etki: {formatKurusTRY(req.affectedAmountKurus)}
                      </span>
                    </div>
                    <p className="text-[#34312C]/85">{req.explanation}</p>
                  </div>
                ))}
              </section>
            )}

            {/* Status Audit Log (statusHistory) */}
            <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#D5C6AE]/70">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-[#A58B68]" />
                  <h2 className="font-editorial text-base font-semibold text-[#20201F]">
                    Sipariş Durum Geçmişi
                  </h2>
                </div>
                <span className="tabular-nums text-[11px] text-[#34312C]/70">
                  {subOrder.statusHistory.length} kayıt
                </span>
              </div>

              <ol className="space-y-3">
                {[...subOrder.statusHistory].reverse().map((evt, index) => (
                  <li
                    key={`${evt.status}-${evt.timestamp}-${index}`}
                    className="flex items-start gap-3 text-xs pb-3 border-b border-[#D5C6AE]/45 last:border-b-0 last:pb-0"
                  >
                    <span
                      className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                        index === 0 ? 'bg-[#A58B68]' : 'bg-[#D5C6AE]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-[4px] border text-[10px] font-semibold ${getOrderStatusBadgeClasses(
                              evt.status
                            )}`}
                          >
                            {evt.status}
                          </span>
                          {evt.actorLabel && (
                            <span className="text-[11px] font-medium text-[#34312C]/75">
                              {evt.actorLabel}
                            </span>
                          )}
                        </div>
                        <span className="tabular-nums text-[11px] text-[#34312C]/65">
                          {evt.timestamp}
                        </span>
                      </div>
                      <p className="text-[#34312C] mt-1 leading-relaxed">{evt.note}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          {/* RIGHT 4 COLS: Status Controls, Shipping, Customer Info, Financials */}
          <div className="xl:col-span-4 min-w-0 space-y-5">
            {/* Authorized Vendor Status Controls */}
            <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#D5C6AE]/70">
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#20201F] font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#A58B68]" />
                  <span>Durum Yönetimi (Yetkili Üretici)</span>
                </p>
              </div>

              {isClosed ? (
                <div className="p-3 rounded-[6px] bg-[#F5F0E8]/70 border border-[#D5C6AE] text-xs text-[#34312C]">
                  Bu alt sipariş <strong>{subOrder.status}</strong> durumuna geçtiği için
                  üretim ve sevkiyat aşamaları kilitlenmiştir.
                </div>
              ) : isReturnRequested ? (
                <div className="p-3 rounded-[6px] bg-[#DC2626]/[0.06] border border-[#DC2626]/25 text-xs text-[#7F1D1D] space-y-2.5">
                  <p>
                    Müşteri tarafından iade talebi açılmıştır. Üretim akışı yerine soldaki
                    iade inceleme panelinden işlemi tamamlayabilirsiniz.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateOrderStatus(
                        masterOrder.id,
                        subOrder.id,
                        'İade tamamlandı',
                        statusNote.trim() ||
                          'Üretici iade paketini teslim aldı ve iade sürecini onayladı.'
                      )
                    }
                    className="w-full py-2 px-3 rounded-[6px] bg-[#B91C1C] text-white text-xs font-semibold hover:bg-[#991B1B]"
                  >
                    İadeyi Onayla ve Tamamla
                  </button>
                </div>
              ) : (
                <>
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="İsteğe bağlı atölye notu (müşteri çizelgesine işlenir)"
                    className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F] focus:outline-none focus:border-[#A58B68]"
                  />

                  {nextRecommended && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateOrderStatus(
                          masterOrder.id,
                          subOrder.id,
                          nextRecommended,
                          statusNote.trim() || undefined
                        );
                        setStatusNote('');
                      }}
                      className="w-full py-2.5 px-3.5 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C] transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5 text-[#A58B68]" />
                      <span>Sonraki Aşamaya Geç: {nextRecommended}</span>
                    </button>
                  )}

                  <div className="pt-1">
                    <p className="text-[10px] uppercase tracking-[0.08em] text-[#34312C]/65 font-semibold mb-2">
                      Tüm Üretim &amp; Teslimat Aşamaları
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {WORKFLOW_ACTIONS.map((act) => {
                        const isCurrent = subOrder.status === act.status;
                        return (
                          <button
                            key={act.status}
                            type="button"
                            disabled={isCurrent}
                            onClick={() => {
                              onUpdateOrderStatus(
                                masterOrder.id,
                                subOrder.id,
                                act.status,
                                statusNote.trim() || undefined
                              );
                              setStatusNote('');
                            }}
                            className={`inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-[6px] text-xs font-semibold transition-colors ${
                              isCurrent
                                ? 'bg-[#20201F] text-[#F5F0E8] cursor-default'
                                : 'bg-[#FFFDF9] text-[#20201F] border border-[#D5C6AE] hover:border-[#20201F]'
                            }`}
                          >
                            {isCurrent && (
                              <Check className="w-3.5 h-3.5 text-[#A58B68] shrink-0" />
                            )}
                            <span className="truncate">{act.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* Carrier & Tracking Info */}
            <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
              <p className="text-[11px] uppercase tracking-[0.1em] text-[#34312C]/75 font-semibold flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#A58B68]" />
                <span>Kargo Firması ve Takip Kodu</span>
              </p>

              <div className="space-y-2.5">
                <input
                  type="text"
                  value={carrierInput}
                  disabled={isClosed}
                  onChange={(e) => setCarrierInput(e.target.value)}
                  placeholder="Kargo firması"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F] focus:outline-none focus:border-[#A58B68] disabled:opacity-60"
                />
                <input
                  type="text"
                  value={trackingInput}
                  disabled={isClosed}
                  onChange={(e) => setTrackingInput(e.target.value)}
                  placeholder="Takip kodu (boşsa otomatik üretilir)"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs tabular-nums text-[#20201F] focus:outline-none focus:border-[#A58B68] disabled:opacity-60"
                />
              </div>

              {!isClosed && (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveTracking(false)}
                    className="w-full px-3 py-2 rounded-[6px] border border-[#20201F] text-xs font-semibold text-[#20201F] hover:bg-[#F5F0E8]"
                  >
                    Kargo Bilgisini Kaydet
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveTracking(true)}
                    className="w-full px-3 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C]"
                  >
                    Takip Kodu ile Kargoya Ver
                  </button>
                </div>
              )}
            </section>

            {/* Customer & Delivery Schedule */}
            <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
              <p className="text-[11px] uppercase tracking-[0.1em] text-[#A58B68] font-semibold">
                Müşteri ve Teslimat Bilgileri
              </p>

              <div className="space-y-1.5 text-xs pb-3 border-b border-[#D5C6AE]/70">
                <p className="font-semibold text-[#20201F] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#A58B68] shrink-0" />
                  <span>{masterOrder.shippingAddress.fullName}</span>
                </p>
                <p className="tabular-nums text-[#34312C] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#A58B68] shrink-0" />
                  <span>{masterOrder.shippingAddress.phone}</span>
                </p>
                <p className="text-[#34312C]/90 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#A58B68] shrink-0 mt-0.5" />
                  <span>
                    {masterOrder.shippingAddress.addressLine},{' '}
                    {masterOrder.shippingAddress.district} /{' '}
                    {masterOrder.shippingAddress.city}
                  </span>
                </p>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#34312C]/75 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#A58B68]" />
                    Üretim Süresi
                  </span>
                  <strong className="text-[#20201F]">{subOrder.craftPrepLabel}</strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#34312C]/75">Kargo Süresi</span>
                  <span className="font-medium text-[#20201F]">
                    {subOrder.shippingTimeLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#34312C]/75">Hedef Teslimat</span>
                  <strong
                    className={`tabular-nums ${
                      delay.isDelayed ? 'text-[#B91C1C]' : 'text-[#20201F]'
                    }`}
                  >
                    {subOrder.estimatedDeliveryDate}
                  </strong>
                </div>
              </div>
            </section>

            {/* Financial Breakdown (Kuruş-Exact) */}
            <section className="rounded-[8px] bg-[#F5F0E8]/60 border border-[#D5C6AE] p-5">
              <p className="text-[11px] uppercase tracking-[0.1em] text-[#34312C]/80 font-semibold mb-3 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#A58B68]" />
                <span>Kuruş Hassasiyetli Hakediş Özeti</span>
              </p>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#34312C]/80">Ürün Ara Toplamı</span>
                  <span className="tabular-nums font-medium text-[#20201F]">
                    {formatKurusTRY(subOrder.financials.adjustedSubtotalKurus)}
                  </span>
                </div>
                {subOrder.financials.adjustedDiscountShareKurus > 0 && (
                  <div className="flex justify-between text-[#B45309]">
                    <span>Kampanya İndirim Payı</span>
                    <span className="tabular-nums">
                      −{formatKurusTRY(subOrder.financials.adjustedDiscountShareKurus)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#34312C]/80">Kargo Bedeli</span>
                  <span className="tabular-nums font-medium text-[#20201F]">
                    {subOrder.financials.adjustedShippingFeeKurus === 0
                      ? 'Ücretsiz'
                      : formatKurusTRY(subOrder.financials.adjustedShippingFeeKurus)}
                  </span>
                </div>
                {subOrder.financials.cancelledAmountKurus > 0 && (
                  <div className="flex justify-between text-[#B91C1C]">
                    <span>İptal Edilen Tutar</span>
                    <span className="tabular-nums">
                      −{formatKurusTRY(subOrder.financials.cancelledAmountKurus)}
                    </span>
                  </div>
                )}
                {subOrder.financials.refundedAmountKurus > 0 && (
                  <div className="flex justify-between text-[#B91C1C]">
                    <span>İade Tutar Düzeltmesi</span>
                    <span className="tabular-nums">
                      −{formatKurusTRY(subOrder.financials.refundedAmountKurus)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[#34312C]/80">
                  <span>Müşteri Ödeme Toplamı</span>
                  <span className="tabular-nums font-semibold text-[#20201F]">
                    {formatKurusTRY(subOrder.financials.adjustedPayableTotalKurus)}
                  </span>
                </div>
                <div className="flex justify-between text-[#34312C]/80">
                  <span>ARASTA Platform Komisyonu (%12)</span>
                  <span className="tabular-nums">
                    −{formatKurusTRY(subOrder.financials.adjustedPlatformCommissionKurus)}
                  </span>
                </div>
                <div className="pt-2.5 mt-2 border-t border-[#D5C6AE] flex justify-between text-sm font-semibold text-[#20201F]">
                  <span>Üretici Net Hakedişi</span>
                  <span className="tabular-nums text-[#15803D]">
                    {formatKurusTRY(subOrder.financials.adjustedVendorNetPayoutKurus)}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // FULL-WIDTH ORDERS TABLE & RESPONSIVE CARD LIST VIEW
  // =========================================================================
  return (
    <div className="space-y-5">
      {/* Page Header + Data Source Segmented Control */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#D5C6AE]">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Sipariş Operasyonu · {store.storeName}
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            Sipariş Yönetimi
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Yalnızca <strong>{store.storeName}</strong> mağazanıza ait alt siparişler
            listelenir. Durum güncellemeleri müşteri ekranına anında yansır.
          </p>
        </div>

        {/* Live vs Demo Data Separation Toggle */}
        <div
          role="group"
          aria-label="Veri kaynağı filtresi"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] self-start lg:self-auto"
        >
          {(
            [
              { key: 'all', label: 'Tüm Kayıtlar', count: enrichedOrders.length },
              { key: 'live', label: 'Canlı Siparişler', count: liveOrdersCount },
              { key: 'demo', label: 'Demo Örnekler', count: demoOrdersCount },
            ] as const
          ).map((src) => {
            const active = sourceFilter === src.key;
            return (
              <button
                key={src.key}
                type="button"
                onClick={() => setSourceFilter(src.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#20201F] text-[#F5F0E8]'
                    : 'text-[#34312C] hover:bg-[#F5F0E8]'
                }`}
              >
                {src.key === 'live' && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? 'bg-[#4ADE80]' : 'bg-[#16A34A]'
                    }`}
                  />
                )}
                <span>{src.label}</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    active ? 'text-[#D5C6AE]' : 'text-[#A58B68]'
                  }`}
                >
                  {src.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact 4-Card Operational Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="min-w-0 p-4 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE]">
          <p className="text-[11px] uppercase tracking-[0.09em] text-[#34312C]/70 font-semibold">
            Toplam Alt Sipariş
          </p>
          <p className="tabular-nums font-editorial text-2xl font-semibold text-[#20201F] mt-1">
            {sourceScopedOrders.length}
          </p>
          <p className="text-[11px] text-[#34312C]/75 mt-0.5">
            <span className="text-[#15803D] font-semibold tabular-nums">
              {liveOrdersCount} canlı
            </span>{' '}
            ·{' '}
            <span className="tabular-nums">{demoOrdersCount} demo örnek</span>
          </p>
        </div>

        <div className="min-w-0 p-4 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE]">
          <p className="text-[11px] uppercase tracking-[0.09em] text-[#34312C]/70 font-semibold">
            Onay &amp; Üretim Sürecinde
          </p>
          <p className="tabular-nums font-editorial text-2xl font-semibold text-[#20201F] mt-1">
            {activeProductionCount}
          </p>
          <p className="text-[11px] text-[#34312C]/75 mt-0.5">
            Atölyede sıraya alınmış veya işlenen
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDelayedOnly((v) => !v)}
          className={`min-w-0 text-left p-4 rounded-[8px] border transition-colors ${
            delayedOnly
              ? 'bg-[#DC2626]/10 border-[#DC2626]'
              : delayedOrdersCount > 0
                ? 'bg-[#DC2626]/[0.04] border-[#DC2626]/40 hover:border-[#DC2626]'
                : 'bg-[#FFFDF9] border-[#D5C6AE]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] uppercase tracking-[0.09em] text-[#B91C1C] font-semibold">
              Geciken Siparişler
            </p>
            <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
          </div>
          <p className="tabular-nums font-editorial text-2xl font-semibold text-[#991B1B] mt-1">
            {delayedOrdersCount}
          </p>
          <p className="text-[11px] text-[#7F1D1D]/85 mt-0.5">
            {delayedOnly
              ? 'Geciken filtresi aktif (kapatmak için tıklayın)'
              : delayedOrdersCount > 0
                ? 'Öncelikli incelemek için tıklayın'
                : 'Tüm siparişler takvime uygun'}
          </p>
        </button>

        <div className="min-w-0 p-4 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE]">
          <p className="text-[11px] uppercase tracking-[0.09em] text-[#34312C]/70 font-semibold">
            Kargoya Hazır · Net Hakediş
          </p>
          <p className="tabular-nums font-editorial text-2xl font-semibold text-[#20201F] mt-1 truncate">
            {formatKurusTRY(totalNetPayoutKurus)}
          </p>
          <p className="text-[11px] text-[#34312C]/75 mt-0.5">
            <span className="tabular-nums font-semibold text-[#20201F]">
              {readyToShipCount}
            </span>{' '}
            paket kargo çıkışı bekliyor
          </p>
        </div>
      </div>

      {/* Search, Production Type, Sort & Delayed Filter Toolbar */}
      <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-3.5 sm:p-4 space-y-3.5">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-2.5 items-center">
          {/* Search */}
          <div className="relative xl:col-span-5 min-w-0">
            <Search className="w-4 h-4 text-[#A58B68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Sipariş no, müşteri, şehir, ürün veya takip kodu ara..."
              className="w-full min-w-0 pl-9 pr-8 py-2 min-h-[38px] rounded-[6px] bg-[#F5F0E8]/45 border border-[#D5C6AE] text-xs text-[#20201F] placeholder-[#34312C]/50 focus:outline-none focus:border-[#A58B68]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Aramayı temizle"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#34312C]/60 hover:text-[#20201F]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Production Type Select */}
          <div className="xl:col-span-3 min-w-0">
            <select
              value={productionTypeFilter}
              onChange={(e) =>
                setProductionTypeFilter(e.target.value as 'all' | ProductionType)
              }
              aria-label="Üretim türüne göre filtrele"
              className="w-full min-w-0 px-3 py-2 min-h-[38px] rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs text-[#20201F] focus:outline-none focus:border-[#A58B68]"
            >
              {PRODUCTION_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Select */}
          <div className="xl:col-span-3 min-w-0">
            <div className="relative">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#A58B68] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as OrderSortKey)}
                aria-label="Siparişleri sırala"
                className="w-full min-w-0 pl-8 pr-3 py-2 min-h-[38px] rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs text-[#20201F] focus:outline-none focus:border-[#A58B68]"
              >
                <option value="priority">Sırala: Öncelik (Geciken &amp; Canlı Önce)</option>
                <option value="date-desc">Sipariş Tarihi (Yeniden Eskiye)</option>
                <option value="date-asc">Sipariş Tarihi (Eskiden Yeniye)</option>
                <option value="delivery-asc">Teslim Tarihi (En Yakın Önce)</option>
                <option value="delivery-desc">Teslim Tarihi (En Uzak Önce)</option>
                <option value="amount-desc">Tutar (Yüksekten Düşüğe)</option>
                <option value="amount-asc">Tutar (Düşükten Yükseğe)</option>
                <option value="duration-desc">Üretim Süresi (En Uzun Önce)</option>
              </select>
            </div>
          </div>

          {/* Delayed Toggle */}
          <div className="xl:col-span-1 min-w-0">
            <button
              type="button"
              onClick={() => setDelayedOnly((v) => !v)}
              className={`w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[6px] border text-xs font-semibold transition-colors whitespace-nowrap ${
                delayedOnly
                  ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                  : 'bg-[#FFFDF9] text-[#B91C1C] border-[#DC2626]/35 hover:bg-[#DC2626]/10'
              }`}
              title="Yalnızca geciken siparişleri göster"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="xl:hidden 2xl:inline">Geciken</span>
              <span className="tabular-nums">({delayedOrdersCount})</span>
            </button>
          </div>
        </div>

        {/* Workflow Status Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#D5C6AE]/60">
          {FILTER_TABS.map((tab) => {
            const count = sourceScopedOrders.filter((r) =>
              matchesVendorOrderFilter(r.record.subOrder, tab.key)
            ).length;
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] text-xs font-medium transition-colors whitespace-nowrap border ${
                  active
                    ? 'bg-[#20201F] text-[#F5F0E8] border-[#20201F]'
                    : 'bg-[#F5F0E8]/45 text-[#34312C] border-[#D5C6AE] hover:border-[#A58B68]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    active ? 'text-[#D5C6AE]' : 'text-[#A58B68]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="ml-auto text-xs font-semibold text-[#A58B68] hover:text-[#20201F] px-2 py-1"
            >
              Filtreleri Temizle
            </button>
          )}
        </div>
      </div>

      {/* Orders Listing Container — Independent Vertical & Horizontal Scroll Area */}
      <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] overflow-hidden flex flex-col min-w-0">
        <div className="px-4 sm:px-5 py-3 border-b border-[#D5C6AE]/80 bg-[#F5F0E8]/70 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-[#20201F] truncate">
              {store.storeName} Sipariş Listesi
            </span>
            <span className="text-[#D5C6AE]">·</span>
            <span className="tabular-nums text-[#34312C]/80 whitespace-nowrap">
              {visibleOrders.length} sipariş gösteriliyor
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden md:inline text-[11px] text-[#34312C]/70">
              Detay, üretim çizelgesi ve kişiselleştirme için satıra tıklayın
            </span>

            {/* Mobile/Tablet View Toggle (Defaults to horizontally scrollable sticky-header Table) */}
            <div
              role="group"
              aria-label="Görünüm modu"
              className="xl:hidden inline-flex items-center rounded-[6px] border border-[#D5C6AE] bg-[#FFFDF9] p-0.5 text-[11px]"
            >
              <button
                type="button"
                onClick={() => setCompactViewMode('table')}
                className={`px-2 py-1 rounded-[4px] font-semibold transition-colors ${
                  compactViewMode === 'table'
                    ? 'bg-[#20201F] text-[#F5F0E8]'
                    : 'text-[#34312C] hover:bg-[#F5F0E8]'
                }`}
              >
                Tablo
              </button>
              <button
                type="button"
                onClick={() => setCompactViewMode('cards')}
                className={`px-2 py-1 rounded-[4px] font-semibold transition-colors ${
                  compactViewMode === 'cards'
                    ? 'bg-[#20201F] text-[#F5F0E8]'
                    : 'text-[#34312C] hover:bg-[#F5F0E8]'
                }`}
              >
                Kart
              </button>
            </div>
          </div>
        </div>

        {visibleOrders.length === 0 ? (
          <div className="p-10 text-center space-y-2.5">
            <p className="text-sm font-semibold text-[#20201F]">
              {sourceFilter === 'live' && liveOrdersCount === 0
                ? `${store.storeName} için henüz canlı müşteri siparişi oluşturulmadı.`
                : 'Seçili arama ve filtrelere uygun sipariş bulunamadı.'}
            </p>
            <p className="text-xs text-[#34312C]/75 max-w-lg mx-auto">
              {sourceFilter === 'live' && liveOrdersCount === 0
                ? 'Müşteri çarşısından bu mağazanın ürünleriyle yeni bir sipariş tamamladığınızda veya özel teklifi siparişe dönüştürdüğünüzde kayıtlar burada “Canlı Sipariş” etiketiyle anında görünür.'
                : 'Farklı bir arama terimi deneyebilir veya tüm filtreleri sıfırlayabilirsiniz.'}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-2 px-4 py-2 rounded-[6px] text-xs font-semibold bg-[#20201F] text-[#F5F0E8] hover:bg-[#34312C]"
            >
              Tüm Siparişleri Göster
            </button>
          </div>
        ) : (
          <>
            {/* INDEPENDENT SCROLLABLE 8-COLUMN TABLE WITH STICKY HEADERS (Desktop + Mobile/Tablet Horizontal Scroll) */}
            <div
              className={`${
                compactViewMode === 'cards' ? 'hidden xl:block' : 'block'
              } w-full min-w-0 overflow-auto overscroll-contain min-h-[280px] max-h-[calc(100dvh-26rem)] sm:max-h-[calc(100dvh-24.5rem)] xl:max-h-[calc(100dvh-22.5rem)]`}
            >
              <table className="w-full min-w-[1020px] text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-[#F5F0E8] shadow-[inset_0_-1px_0_#D5C6AE]">
                  <tr className="text-[11px] uppercase tracking-[0.08em] text-[#34312C]/80">
                    <th className="py-3 px-4 font-semibold whitespace-nowrap bg-[#F5F0E8]">
                      Sipariş No
                    </th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap bg-[#F5F0E8]">
                      Müşteri
                    </th>
                    <th className="py-3 px-4 font-semibold bg-[#F5F0E8]">
                      Ürün &amp; Detay
                    </th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap bg-[#F5F0E8]">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('date-asc', 'date-desc')}
                        className="inline-flex items-center gap-1 hover:text-[#20201F]"
                      >
                        <span>Sipariş Tarihi</span>
                        <ArrowUpDown className="w-3 h-3 text-[#A58B68]" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap bg-[#F5F0E8]">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('duration-desc', 'priority')}
                        className="inline-flex items-center gap-1 hover:text-[#20201F]"
                      >
                        <span>Üretim Süresi</span>
                        <ArrowUpDown className="w-3 h-3 text-[#A58B68]" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-semibold whitespace-nowrap bg-[#F5F0E8]">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('delivery-asc', 'delivery-desc')}
                        className="inline-flex items-center gap-1 hover:text-[#20201F]"
                      >
                        <span>Teslim Tarihi</span>
                        <ArrowUpDown className="w-3 h-3 text-[#A58B68]" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-semibold text-right whitespace-nowrap bg-[#F5F0E8]">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('amount-asc', 'amount-desc')}
                        className="inline-flex items-center gap-1 hover:text-[#20201F] ml-auto"
                      >
                        <span>Tutar</span>
                        <ArrowUpDown className="w-3 h-3 text-[#A58B68]" />
                      </button>
                    </th>
                    <th className="py-3 px-4 font-semibold text-right whitespace-nowrap bg-[#F5F0E8]">
                      Durum
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D5C6AE]/60 text-xs">
                  {visibleOrders.map((entry) => {
                    const { masterOrder, subOrder } = entry.record;
                    const { delay, isLive, totalUnits, hasPersonalization } = entry;
                    const createdSplit = splitDateLabel(masterOrder.createdAt);
                    const firstItem = subOrder.items[0];

                    return (
                      <tr
                        key={subOrder.id}
                        onClick={() => setOpenSubOrderId(subOrder.id)}
                        className={`cursor-pointer transition-colors ${
                          delay.isDelayed
                            ? 'bg-[#DC2626]/[0.035] hover:bg-[#DC2626]/[0.07]'
                            : 'hover:bg-[#F5F0E8]/60'
                        }`}
                      >
                        {/* 1. Sipariş Numarası + Live/Demo Badge */}
                        <td
                          className={`py-3.5 px-4 align-middle whitespace-nowrap ${
                            delay.isDelayed ? 'border-l-4 border-l-[#DC2626]' : ''
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="tabular-nums font-semibold text-[#20201F]">
                              {subOrder.subOrderNumber}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span
                              className={`inline-flex px-1.5 py-0.5 rounded-[4px] border text-[10px] font-semibold ${
                                isLive
                                  ? 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30'
                                  : 'bg-[#F5F0E8] text-[#6E593D] border-[#D5C6AE]'
                              }`}
                            >
                              {isLive ? 'Canlı' : 'Demo'}
                            </span>
                            {masterOrder.subOrders.length > 1 && (
                              <span className="text-[10px] text-[#34312C]/65">
                                Çoklu Sepet
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 2. Müşteri */}
                        <td className="py-3.5 px-4 align-middle">
                          <p className="font-semibold text-[#20201F] whitespace-nowrap">
                            {masterOrder.shippingAddress.fullName}
                          </p>
                          <p className="text-[11px] text-[#34312C]/70 whitespace-nowrap mt-0.5">
                            {masterOrder.shippingAddress.district} /{' '}
                            {masterOrder.shippingAddress.city}
                          </p>
                        </td>

                        {/* 3. Ürün */}
                        <td className="py-3.5 px-4 align-middle min-w-[220px] max-w-[360px]">
                          <div className="flex items-center gap-3">
                            <MediaFrame
                              src={firstItem?.productImage || ''}
                              alt={firstItem?.productTitle || ''}
                              className="w-10 h-10 rounded-[6px] border border-[#D5C6AE]/80 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-[#20201F] truncate">
                                {firstItem?.productTitle}
                                {subOrder.items.length > 1
                                  ? ` (+${subOrder.items.length - 1})`
                                  : ''}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#34312C]/75">
                                <span className="tabular-nums font-medium">
                                  {totalUnits} adet
                                </span>
                                <span>·</span>
                                <span className="truncate">{firstItem?.productionType}</span>
                                {hasPersonalization && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[4px] bg-[#A58B68]/15 text-[#6E593D] text-[10px] font-semibold">
                                    <Sparkles className="w-2.5 h-2.5" />
                                    <span>Kişisel</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* 4. Sipariş Tarihi */}
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <span className="tabular-nums font-medium text-[#20201F] block">
                            {createdSplit.datePart}
                          </span>
                          {createdSplit.timePart && (
                            <span className="tabular-nums text-[11px] text-[#34312C]/65">
                              {createdSplit.timePart}
                            </span>
                          )}
                        </td>

                        {/* 5. Üretim Süresi */}
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <span className="font-medium text-[#20201F] block">
                            {subOrder.craftPrepLabel}
                          </span>
                          <span className="text-[11px] text-[#34312C]/70">
                            {subOrder.productionStatus}
                          </span>
                        </td>

                        {/* 6. Teslim Tarihi (+ Gecikme) */}
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                          <span
                            className={`tabular-nums font-semibold block ${
                              delay.isDelayed ? 'text-[#B91C1C]' : 'text-[#20201F]'
                            }`}
                          >
                            {subOrder.estimatedDeliveryDate}
                          </span>
                          {delay.isDelayed ? (
                            <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-[4px] bg-[#DC2626]/12 text-[#B91C1C] border border-[#DC2626]/35 text-[10px] font-semibold">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              <span>{delay.overdueDays} gün gecikti</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#34312C]/65">
                              {subOrder.shippingStatus}
                            </span>
                          )}
                        </td>

                        {/* 7. Tutar */}
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap text-right">
                          <span className="tabular-nums font-semibold text-[#20201F] block">
                            {formatKurusTRY(
                              subOrder.financials.adjustedPayableTotalKurus
                            )}
                          </span>
                          <span className="tabular-nums text-[11px] text-[#15803D]">
                            Net:{' '}
                            {formatKurusTRY(
                              subOrder.financials.adjustedVendorNetPayoutKurus
                            )}
                          </span>
                        </td>

                        {/* 8. Durum + Detay CTA */}
                        <td className="py-3.5 px-4 align-middle whitespace-nowrap text-right">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-[4px] border text-[11px] font-semibold ${getOrderStatusBadgeClasses(
                                subOrder.status
                              )}`}
                            >
                              {subOrder.status}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#A58B68]">
                              <span>Detayı Aç</span>
                              <ChevronRight className="w-3 h-3" />
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* OPTIONAL TABLET & MOBILE CARD VIEW (Independent Vertical Scroll) */}
            <div
              className={`${
                compactViewMode === 'cards' ? 'block xl:hidden' : 'hidden'
              } divide-y divide-[#D5C6AE]/70 overflow-y-auto overscroll-contain min-h-[280px] max-h-[calc(100dvh-26rem)] sm:max-h-[calc(100dvh-24.5rem)]`}
            >
              {visibleOrders.map((entry) => {
                const { masterOrder, subOrder } = entry.record;
                const { delay, isLive, totalUnits, hasPersonalization } = entry;
                const firstItem = subOrder.items[0];

                return (
                  <div
                    key={subOrder.id}
                    onClick={() => setOpenSubOrderId(subOrder.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setOpenSubOrderId(subOrder.id);
                      }
                    }}
                    className={`p-4 sm:p-5 space-y-3 cursor-pointer transition-colors ${
                      delay.isDelayed
                        ? 'border-l-4 border-l-[#DC2626] bg-[#DC2626]/[0.03] hover:bg-[#DC2626]/[0.06]'
                        : 'hover:bg-[#F5F0E8]/55'
                    }`}
                  >
                    {/* Card Top Row: Order No, Badges, Status */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="tabular-nums text-sm font-semibold text-[#20201F]">
                            {subOrder.subOrderNumber}
                          </span>
                          <span
                            className={`inline-flex px-1.5 py-0.5 rounded-[4px] border text-[10px] font-semibold ${
                              isLive
                                ? 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30'
                                : 'bg-[#F5F0E8] text-[#6E593D] border-[#D5C6AE]'
                            }`}
                          >
                            {isLive ? 'Canlı' : 'Demo'}
                          </span>
                          {delay.isDelayed && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#DC2626]/12 text-[#B91C1C] border border-[#DC2626]/35 text-[10px] font-semibold">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              <span>{delay.overdueDays} gün gecikti</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#34312C]/80 mt-0.5">
                          {masterOrder.shippingAddress.fullName} ·{' '}
                          {masterOrder.shippingAddress.district} /{' '}
                          {masterOrder.shippingAddress.city}
                        </p>
                      </div>

                      <span
                        className={`inline-flex px-2 py-0.5 rounded-[4px] border text-[11px] font-semibold whitespace-nowrap ${getOrderStatusBadgeClasses(
                          subOrder.status
                        )}`}
                      >
                        {subOrder.status}
                      </span>
                    </div>

                    {/* Product Row */}
                    <div className="flex items-center gap-3">
                      <MediaFrame
                        src={firstItem?.productImage || ''}
                        alt={firstItem?.productTitle || ''}
                        className="w-12 h-12 rounded-[6px] border border-[#D5C6AE]/80 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#20201F] line-clamp-1">
                          {firstItem?.productTitle}
                          {subOrder.items.length > 1
                            ? ` (+${subOrder.items.length - 1})`
                            : ''}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#34312C]/75">
                          <span className="tabular-nums">{totalUnits} adet</span>
                          <span>·</span>
                          <span>{firstItem?.productionType}</span>
                          {hasPersonalization && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[4px] bg-[#A58B68]/15 text-[#6E593D] text-[10px] font-semibold">
                              <Sparkles className="w-2.5 h-2.5" />
                              <span>Kişiselleştirmeli</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 4-Cell Structured Meta Grid (All 8 Required Fields Present) */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                      <div className="p-2 rounded-[5px] bg-[#F5F0E8]/60 border border-[#D5C6AE]/60">
                        <span className="block text-[10px] text-[#34312C]/65">
                          Sipariş Tarihi
                        </span>
                        <span className="tabular-nums font-medium text-[#20201F]">
                          {splitDateLabel(masterOrder.createdAt).datePart}
                        </span>
                      </div>
                      <div className="p-2 rounded-[5px] bg-[#F5F0E8]/60 border border-[#D5C6AE]/60">
                        <span className="block text-[10px] text-[#34312C]/65">
                          Üretim Süresi
                        </span>
                        <span className="font-medium text-[#20201F]">
                          {subOrder.craftPrepLabel}
                        </span>
                      </div>
                      <div className="p-2 rounded-[5px] bg-[#F5F0E8]/60 border border-[#D5C6AE]/60">
                        <span className="block text-[10px] text-[#34312C]/65">
                          Teslim Tarihi
                        </span>
                        <span
                          className={`tabular-nums font-semibold ${
                            delay.isDelayed ? 'text-[#B91C1C]' : 'text-[#20201F]'
                          }`}
                        >
                          {subOrder.estimatedDeliveryDate}
                        </span>
                      </div>
                      <div className="p-2 rounded-[5px] bg-[#F5F0E8]/60 border border-[#D5C6AE]/60">
                        <span className="block text-[10px] text-[#34312C]/65">
                          Tutar
                        </span>
                        <span className="tabular-nums font-semibold text-[#20201F]">
                          {formatKurusTRY(
                            subOrder.financials.adjustedPayableTotalKurus
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Footer Action */}
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <span className="tabular-nums text-[11px] text-[#15803D] font-medium">
                        Net Hakediş:{' '}
                        {formatKurusTRY(
                          subOrder.financials.adjustedVendorNetPayoutKurus
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#20201F]">
                        <span>Sipariş Detayını İncele</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#A58B68]" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Lock,
  MapPin,
  Receipt,
  RotateCcw,
  Star,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import {
  MasterOrder,
  OrderItem,
  OrderNotificationItem,
  OrderStatus,
  SubOrder,
} from '../types/mall';
import {
  buildOrderNotifications,
  buildSubOrderTimeline,
  canCustomerCancelSubOrder,
  canCustomerReturnSubOrder,
  deriveMasterOrderStatus,
  formatKurusTRY,
  getOrderItemQuantityBreakdown,
  getOrderPaymentStatusInfo,
} from '../utils/commerce';
import { MediaFrame } from './MediaFrame';

interface OrderDetailViewProps {
  order: MasterOrder;
  onBackToOrders: () => void;
  onOpenStore: (storeId: string) => void;
  onOpenCancelModal: (subOrderId?: string) => void;
  onOpenReturnModal: (subOrderId?: string, itemId?: string) => void;
  onOpenReviewModal: (subOrderId: string, item: OrderItem) => void;
}

function getSubOrderStatusColorClasses(status: OrderStatus): string {
  switch (status) {
    case 'Teslim edildi':
      return 'border-[var(--theme-success)] text-[var(--theme-success)]';
    case 'Kargoya verildi':
    case 'Dağıtımda':
      return 'border-[var(--theme-accent)] text-[var(--theme-text)]';
    case 'İptal edildi':
    case 'İptal talebi oluşturuldu':
      return 'border-[var(--theme-danger)] text-[var(--theme-danger)]';
    case 'İade talebi oluşturuldu':
    case 'İade sürecinde':
    case 'İade tamamlandı':
    case 'Ödeme bekleniyor':
      return 'border-[var(--theme-warning)] text-[var(--theme-warning)]';
    default:
      return 'border-[var(--theme-border)] text-[var(--theme-text)]';
  }
}

export const OrderDetailView: React.FC<OrderDetailViewProps> = ({
  order,
  onBackToOrders,
  onOpenStore,
  onOpenCancelModal,
  onOpenReturnModal,
  onOpenReviewModal,
}) => {
  const [financeOpen, setFinanceOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [historyOpenBySub, setHistoryOpenBySub] = useState<
    Record<string, boolean>
  >({});

  const masterStatus = deriveMasterOrderStatus(order);
  const paymentInfo = getOrderPaymentStatusInfo(order);
  const fin = order.financials;
  const hasAdjustments =
    fin.cancelledTotalKurus > 0 || fin.refundedTotalKurus > 0;

  const orderNotifications: OrderNotificationItem[] = useMemo(
    () => buildOrderNotifications([order]),
    [order]
  );

  const hasAnyCancellable = useMemo(
    () =>
      order.subOrders.some(
        (sub) => canCustomerCancelSubOrder(order, sub).allowed
      ),
    [order]
  );

  const hasAnyReturnable = useMemo(
    () =>
      order.subOrders.some(
        (sub) => canCustomerReturnSubOrder(order, sub).allowed
      ),
    [order]
  );

  const toggleHistory = (subId: string) => {
    setHistoryOpenBySub((prev) => ({ ...prev, [subId]: !prev[subId] }));
  };

  return (
    <div className="min-h-screen bg-[var(--theme-background)] pb-20">
      {/* Top Bar */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <button
            type="button"
            onClick={onBackToOrders}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Siparişlerime Dön
          </button>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div>
              <p className="text-xs text-[var(--theme-text-muted)]">
                <span>Ana Sipariş</span>
                <span aria-hidden="true"> · </span>
                <span>{order.demoSourceLabel}</span>
                <span aria-hidden="true"> · </span>
                <span>{order.createdAt}</span>
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <h1 className="tabular-nums font-editorial text-3xl sm:text-4xl font-semibold text-[var(--theme-text)]">
                  {order.orderNumber}
                </h1>
                <span className="px-3 py-1 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs font-semibold text-[var(--theme-text)]">
                  {masterStatus}
                </span>
                <span
                  className={`px-3 py-1 rounded-[8px] border text-xs font-semibold ${
                    paymentInfo.code === 'failed'
                      ? 'border-[var(--theme-danger)] text-[var(--theme-danger)]'
                      : paymentInfo.code === 'pending'
                        ? 'border-[var(--theme-warning)] text-[var(--theme-warning)]'
                        : 'border-[var(--theme-success)] text-[var(--theme-success)]'
                  }`}
                >
                  {paymentInfo.shortLabel}
                </span>
              </div>
              <p className="text-xs text-[var(--theme-text-muted)] mt-1.5">
                {order.subOrders.length} üretici atölyesinden toplam{' '}
                {order.subOrders.reduce(
                  (sum, s) => sum + s.items.reduce((a, i) => a + i.quantity, 0),
                  0
                )}{' '}
                ürün · Her üreticinin hazırlık ve kargo süreci bağımsız ilerler.
              </p>
            </div>

            {/* Order-level actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setNotificationsOpen((v) => !v)}
                className="px-3.5 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
              >
                Sipariş Bildirimleri ({orderNotifications.length})
              </button>
              {hasAnyCancellable && (
                <button
                  type="button"
                  onClick={() => onOpenCancelModal(undefined)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)] hover:border-[var(--theme-danger)] hover:text-[var(--theme-danger)]"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  İptal Talebi Oluştur
                </button>
              )}
              {hasAnyReturnable && (
                <button
                  type="button"
                  onClick={() => onOpenReturnModal(undefined, undefined)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  İade Talebi Başlat
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {/* Payment Alert for Pending / Failed Orders */}
        {paymentInfo.code !== 'verified' && (
          <div
            className={`p-4 rounded-[8px] border flex items-start gap-3 text-xs ${
              paymentInfo.code === 'failed'
                ? 'border-[var(--theme-danger)] bg-[var(--theme-surface)] text-[var(--theme-text)]'
                : 'border-[var(--theme-warning)] bg-[var(--theme-surface)] text-[var(--theme-text)]'
            }`}
          >
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                paymentInfo.code === 'failed'
                  ? 'text-[var(--theme-danger)]'
                  : 'text-[var(--theme-warning)]'
              }`}
            />
            <div>
              <p className="font-semibold">{paymentInfo.label}</p>
              <p className="text-[var(--theme-text-muted)] mt-0.5">
                {paymentInfo.description}
              </p>
            </div>
          </div>
        )}

        {/* Order-Scoped Notifications Drawer */}
        {notificationsOpen && (
          <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--theme-border)] pb-3">
              <div>
                <h2 className="text-sm font-semibold text-[var(--theme-text)]">
                  Bu Siparişe Ait Bildirim Geçmişi
                </h2>
                <p className="text-[11px] text-[var(--theme-text-muted)]">
                  Uygulama içi demo bildirim akışı · Gerçek e-posta veya SMS gönderimi yapılmaz.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNotificationsOpen(false)}
                className="text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
              >
                Gizle
              </button>
            </div>
            <div className="divide-y divide-[var(--theme-border)]">
              {orderNotifications.map((n) => (
                <div key={n.id} className="py-2.5 flex flex-wrap justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[var(--theme-text)]">{n.title}</p>
                    <p className="text-[var(--theme-text-muted)] mt-0.5">{n.message}</p>
                  </div>
                  <span className="text-[11px] text-[var(--theme-text-muted)] shrink-0">
                    {n.timestamp}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 1-Level Summary Grid (Clean Hairline Structure, No Nested Cards) */}
        <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] divide-y lg:divide-y-0 lg:divide-x divide-[var(--theme-border)] grid grid-cols-1 lg:grid-cols-3">
          {/* Delivery Address */}
          <div className="p-5 sm:p-6 space-y-1.5 text-xs">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Teslimat Adresi
            </p>
            <p className="font-semibold text-sm text-[var(--theme-text)] pt-1">
              {order.shippingAddress.title} · {order.shippingAddress.fullName}
            </p>
            <p className="text-[var(--theme-text-muted)]">
              {order.shippingAddress.addressLine}
            </p>
            <p className="text-[var(--theme-text-muted)]">
              {order.shippingAddress.district} / {order.shippingAddress.city} ·{' '}
              {order.shippingAddress.postalCode} · {order.shippingAddress.phone}
            </p>
          </div>

          {/* Payment & Billing */}
          <div className="p-5 sm:p-6 space-y-1.5 text-xs">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
              Ödeme & Fatura Bilgisi
            </p>
            <p className="font-semibold text-sm text-[var(--theme-text)] pt-1">
              {paymentInfo.label}
            </p>
            <p className="text-[var(--theme-text-muted)]">
              {order.paymentGateway.methodLabel} · Ref:{' '}
              <span className="tabular-nums text-[var(--theme-text)]">
                {order.paymentGateway.transactionRef}
              </span>
            </p>
            <p className="text-[var(--theme-text-muted)]">
              Fatura:{' '}
              {order.invoiceInfo.invoiceType === 'corporate'
                ? `Kurumsal (${order.invoiceInfo.fullNameOrTitle} · VKN ${order.invoiceInfo.taxOrIdNumber})`
                : `Bireysel (${order.invoiceInfo.fullNameOrTitle})`}
            </p>
          </div>

          {/* Totals & Financial Breakdown */}
          <div className="p-5 sm:p-6 space-y-1.5 text-xs">
            <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
              {hasAdjustments ? 'Güncel Ana Sipariş Toplamı' : 'Ana Sipariş Toplamı'}
            </p>
            <p className="tabular-nums font-editorial text-3xl font-semibold text-[var(--theme-text)]">
              {formatKurusTRY(fin.adjustedGrandTotalKurus)}
            </p>
            <p className="tabular-nums text-[var(--theme-text-muted)]">
              Ürün: {formatKurusTRY(fin.adjustedSubtotalKurus)} · Kargo:{' '}
              {fin.adjustedShippingTotalKurus === 0
                ? 'Ücretsiz'
                : formatKurusTRY(fin.adjustedShippingTotalKurus)}
              {fin.adjustedDiscountTotalKurus > 0
                ? ` · İndirim: -${formatKurusTRY(fin.adjustedDiscountTotalKurus)}`
                : ''}
            </p>
            {hasAdjustments && (
              <p className="tabular-nums text-[11px] text-[var(--theme-danger)] font-medium">
                İlk Tutar: {formatKurusTRY(fin.originalGrandTotalKurus)} · İptal/İade:{' '}
                -{formatKurusTRY(fin.cancelledTotalKurus + fin.refundedTotalKurus)}
              </p>
            )}
            <button
              type="button"
              onClick={() => setFinanceOpen((v) => !v)}
              className="inline-flex items-center gap-1 pt-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)]"
            >
              <Receipt className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
              Finansal Dağılım & Hakediş
              {financeOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </section>

        {financeOpen && (
          <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 text-xs">
            <div>
              <span className="text-[var(--theme-text-muted)] block">Aktif Ürünler</span>
              <strong className="tabular-nums text-[var(--theme-text)]">
                {formatKurusTRY(fin.adjustedSubtotalKurus)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--theme-text-muted)] block">İndirim Payı</span>
              <strong className="tabular-nums text-[var(--theme-success)]">
                -{formatKurusTRY(fin.adjustedDiscountTotalKurus)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--theme-text-muted)] block">Kargo Toplamı</span>
              <strong className="tabular-nums text-[var(--theme-text)]">
                {formatKurusTRY(fin.adjustedShippingTotalKurus)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--theme-text-muted)] block">
                Komisyon (%{Math.round(fin.platformCommissionRate * 100)})
              </span>
              <strong className="tabular-nums text-[var(--theme-text)]">
                {formatKurusTRY(fin.adjustedPlatformCommissionKurus)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--theme-text-muted)] block">Üretici Net Hakedişi</span>
              <strong className="tabular-nums text-[var(--theme-text)]">
                {formatKurusTRY(fin.adjustedVendorNetPayoutKurus)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--theme-text-muted)] block">İptal / İade</span>
              <strong className="tabular-nums text-[var(--theme-danger)]">
                {fin.cancelledTotalKurus + fin.refundedTotalKurus > 0
                  ? `-${formatKurusTRY(
                      fin.cancelledTotalKurus + fin.refundedTotalKurus
                    )}`
                  : '0,00 ₺'}
              </strong>
            </div>
          </section>
        )}

        {/* Vendor Sub-Orders Section */}
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                Üreticilere Göre Ayrılmış Alt Siparişler
              </h2>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Her atölyenin hazırlık, kargo çıkışı ve teslimat takvimi bağımsızdır. Bir üreticinin teslimatı diğer üreticileri teslim edildi saymaz.
              </p>
            </div>
          </div>

          {order.subOrders.map((sub: SubOrder, idx: number) => {
            const timeline = buildSubOrderTimeline(order, sub);
            const cancelCheck = canCustomerCancelSubOrder(order, sub);
            const returnCheck = canCustomerReturnSubOrder(order, sub);
            const subFin = sub.financials;
            const isHistoryOpen = Boolean(historyOpenBySub[sub.id]);

            return (
              <section
                key={sub.id}
                id={sub.subOrderNumber}
                className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden"
              >
                {/* Sub-Order Header */}
                <div className="px-5 sm:px-6 py-4 border-b border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={sub.artisanPortrait}
                      alt={sub.artisanName}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      className="w-11 h-11 rounded-[8px] object-cover border border-[var(--theme-border)] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-[var(--theme-text-muted)]">
                        <span className="font-semibold text-[var(--theme-accent)]">
                          Alt Sipariş {idx + 1} / {order.subOrders.length}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span className="tabular-nums font-semibold text-[var(--theme-text)]">
                          {sub.subOrderNumber}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{sub.artisanCity}</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => onOpenStore(sub.storeId)}
                        className="inline-flex items-center gap-1.5 font-editorial text-xl font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] text-left"
                      >
                        <Store className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                        <span>{sub.storeName}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`px-3 py-1 rounded-[8px] border bg-[var(--theme-surface)] text-xs font-semibold ${getSubOrderStatusColorClasses(
                        sub.status
                      )}`}
                    >
                      {sub.status}
                    </span>
                    <div className="text-right">
                      <p className="tabular-nums text-base font-semibold text-[var(--theme-text)]">
                        {formatKurusTRY(subFin.adjustedPayableTotalKurus)}
                      </p>
                      <p className="tabular-nums text-[11px] text-[var(--theme-text-muted)]">
                        {subFin.adjustedShippingFeeKurus === 0
                          ? 'Ücretsiz Kargo'
                          : `Kargo: ${formatKurusTRY(subFin.adjustedShippingFeeKurus)}`}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Tracking & Logistics Details */}
                <div className="px-5 sm:px-6 py-4 border-b border-[var(--theme-border)] space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[var(--theme-text-muted)] block">
                        Üretim & Hazırlık
                      </span>
                      <strong className="text-[var(--theme-text)]">
                        {sub.productionStatus} ({sub.craftPrepLabel})
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--theme-text-muted)] block">
                        Kargo Firması
                      </span>
                      <strong className="text-[var(--theme-text)]">
                        {sub.carrierName}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--theme-text-muted)] block">
                        Takip Numarası
                      </span>
                      {sub.trackingCode ? (
                        <div>
                          <strong className="tabular-nums text-[var(--theme-text)]">
                            {sub.trackingCode}
                          </strong>
                          <span className="block text-[11px] text-[var(--theme-text-muted)]">
                            Demo takip verisi · Canlı kargo API bağlı değil
                          </span>
                        </div>
                      ) : (
                        <span className="text-[var(--theme-text-muted)]">
                          Henüz kargo çıkışı yapılmadı
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-[var(--theme-text-muted)] block">
                        Tahmini Teslimat (Öngörü)
                      </span>
                      <strong className="text-[var(--theme-text)]">
                        {sub.estimatedDeliveryDate}
                      </strong>
                      <span className="block text-[11px] text-[var(--theme-text-muted)]">
                        Hazırlık ve gönderim süresine dayalı tahmin
                      </span>
                    </div>
                  </div>

                  {/* 6-Step Honest Delivery Timeline */}
                  <div className="pt-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                      {timeline.map((stage, stageIdx) => {
                        const isCompleted = stage.state === 'completed';
                        const isCurrent = stage.state === 'current';
                        const isHalted = stage.state === 'halted';

                        return (
                          <div key={stage.key} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-[2px] ${
                                isCompleted
                                  ? 'bg-[var(--theme-primary)]'
                                  : isCurrent
                                    ? 'bg-[var(--theme-accent)]'
                                    : isHalted
                                      ? 'bg-[var(--theme-danger)]'
                                      : 'bg-[var(--theme-border)]'
                              }`}
                            />
                            <div className="flex items-start gap-1.5">
                              <span
                                className={`text-[11px] leading-tight ${
                                  isCompleted || isCurrent
                                    ? 'font-semibold text-[var(--theme-text)]'
                                    : isHalted
                                      ? 'font-semibold text-[var(--theme-danger)]'
                                      : 'text-[var(--theme-text-muted)]'
                                }`}
                              >
                                {stageIdx + 1}. {stage.label}
                              </span>
                            </div>
                            {stage.timestamp && (
                              <p className="text-[10px] text-[var(--theme-text-muted)]">
                                {stage.timestamp}
                              </p>
                            )}
                            {stage.detail && (
                              <p className="text-[10px] text-[var(--theme-text-muted)]">
                                {stage.detail}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Collapsible Chronological Status Log */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[var(--theme-text-muted)]">
                      <Truck className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                      Kargo Durumu:{' '}
                      <strong className="text-[var(--theme-text)]">
                        {sub.shippingStatus}
                      </strong>
                      {sub.isConsolidatedShipment && ' · Tek paket birleşik gönderim'}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleHistory(sub.id)}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)]"
                    >
                      <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                      İşlem Geçmişi ({sub.statusHistory.length})
                      {isHistoryOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {isHistoryOpen && (
                    <div className="pt-3 border-t border-[var(--theme-border)] space-y-2 text-xs">
                      {sub.statusHistory.map((ev, evIdx) => (
                        <div key={`${ev.status}-${evIdx}`} className="space-y-0.5">
                          <p className="font-semibold text-[var(--theme-text)]">
                            {ev.status}
                            <span className="font-normal text-[var(--theme-text-muted)]">
                              {' '}
                              · {ev.timestamp}
                              {ev.actorLabel ? ` · ${ev.actorLabel}` : ''}
                            </span>
                          </p>
                          <p className="text-[var(--theme-text-muted)]">{ev.note}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sub-Order Items */}
                <div className="divide-y divide-[var(--theme-border)]">
                  {sub.items.map((item) => {
                    const qtyInfo = getOrderItemQuantityBreakdown(item);
                    const itemRequests =
                      item.afterSalesRequests && item.afterSalesRequests.length > 0
                        ? item.afterSalesRequests
                        : item.afterSalesRequest
                          ? [item.afterSalesRequest]
                          : [];

                    return (
                      <div key={item.id} className="p-5 sm:p-6 space-y-3">
                        <div className="flex flex-col sm:flex-row gap-4">
                          <MediaFrame
                            src={item.productImage}
                            alt={item.productTitle}
                            className="w-20 h-20 rounded-[8px] border border-[var(--theme-border)] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="text-xs text-[var(--theme-text-muted)]">
                                  <span>{item.productionType}</span>
                                  <span aria-hidden="true"> · </span>
                                  <span>{item.subCraft}</span>
                                  {qtyInfo.returnedQty > 0 && qtyInfo.activeQty > 0 && (
                                    <span className="text-[var(--theme-warning)] font-semibold">
                                      {' '}
                                      · {qtyInfo.returnedQty} / {qtyInfo.totalQty} adet iade talebi
                                    </span>
                                  )}
                                  {item.itemStatus !== 'Aktif' && (
                                    <span className="text-[var(--theme-danger)] font-semibold">
                                      {' '}
                                      · {item.itemStatus}
                                    </span>
                                  )}
                                </p>
                                <h3 className="font-editorial text-xl font-semibold text-[var(--theme-text)] mt-0.5">
                                  {item.productTitle}
                                </h3>
                              </div>

                              <div className="text-right">
                                <p
                                  className={`tabular-nums text-sm font-semibold ${
                                    qtyInfo.activeQty > 0
                                      ? 'text-[var(--theme-text)]'
                                      : 'text-[var(--theme-text-muted)] line-through'
                                  }`}
                                >
                                  {formatKurusTRY(item.lineTotalKurus)}
                                </p>
                                <p className="tabular-nums text-[11px] text-[var(--theme-text-muted)]">
                                  {item.quantity} × {formatKurusTRY(item.unitPriceKurus)}
                                  {item.discountShareKurus > 0
                                    ? ` · İndirim: -${formatKurusTRY(item.discountShareKurus)}`
                                    : ''}
                                </p>
                              </div>
                            </div>

                            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--theme-text-muted)]">
                              {item.selectedColor && (
                                <span>Renk: {item.selectedColor}</span>
                              )}
                              {item.selectedSize && (
                                <span>Ölçü: {item.selectedSize}</span>
                              )}
                              {qtyInfo.activeQty !== qtyInfo.totalQty && (
                                <span className="font-medium text-[var(--theme-text)]">
                                  Aktif Adet: {qtyInfo.activeQty}
                                </span>
                              )}
                            </div>

                            {item.customNote && (
                              <p className="mt-2 text-xs text-[var(--theme-text-muted)] bg-[var(--theme-surface-muted)] px-3 py-1.5 rounded-[8px]">
                                <strong className="text-[var(--theme-accent)]">
                                  Kişiselleştirme:{' '}
                                </strong>
                                {item.customNote}
                              </p>
                            )}

                            {/* Item Action Buttons */}
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {qtyInfo.activeQty > 0 && returnCheck.allowed && (
                                <button
                                  type="button"
                                  onClick={() => onOpenReturnModal(sub.id, item.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                                  {qtyInfo.activeQty > 1
                                    ? 'Kısmi / Tam İade Talebi'
                                    : 'İade Talebi Başlat'}
                                </button>
                              )}

                              {!item.userReview &&
                                sub.status === 'Teslim edildi' &&
                                qtyInfo.activeQty > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenReviewModal(sub.id, item)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[var(--theme-accent)] text-xs font-medium text-[var(--theme-text)] hover:bg-[var(--theme-accent-soft)]"
                                  >
                                    <Star className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                                    Ürünü Değerlendir
                                  </button>
                                )}
                            </div>

                            {item.userReview && (
                              <div className="mt-3 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs">
                                <div className="flex items-center gap-1 mb-1">
                                  {Array.from({ length: 5 }).map((_, starIdx) => (
                                    <Star
                                      key={starIdx}
                                      className={`w-3.5 h-3.5 ${
                                        starIdx < item.userReview!.rating
                                          ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                                          : 'text-[var(--theme-border)]'
                                      }`}
                                    />
                                  ))}
                                  <span className="text-[var(--theme-text-muted)] ml-1.5">
                                    Değerlendirmeniz · {item.userReview.date}
                                  </span>
                                </div>
                                <p className="text-[var(--theme-text)]">
                                  {item.userReview.comment}
                                </p>
                              </div>
                            )}

                            {/* Item After-Sales Requests */}
                            {itemRequests.length > 0 && (
                              <div className="mt-3 space-y-2">
                                {itemRequests.map((req) => (
                                  <div
                                    key={req.id}
                                    className="p-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs space-y-1.5"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-semibold text-[var(--theme-text)]">
                                        {req.type === 'cancel'
                                          ? 'İptal Kaydı'
                                          : 'İade Talebi'}{' '}
                                        · {req.requestNumber}
                                        {req.requestedQuantity
                                          ? ` (${req.requestedQuantity} adet)`
                                          : ''}
                                      </span>
                                      <span className="font-semibold text-[var(--theme-warning)]">
                                        {req.status}
                                      </span>
                                    </div>
                                    <p className="text-[var(--theme-text-muted)]">
                                      <strong className="text-[var(--theme-text)]">Neden:</strong>{' '}
                                      {req.reason}
                                      {req.explanation && req.explanation !== req.reason
                                        ? ` — ${req.explanation}`
                                        : ''}
                                    </p>
                                    <p className="tabular-nums text-[11px] text-[var(--theme-text-muted)]">
                                      {req.isEstimatedAmount
                                        ? 'Tahmini Tutar (Üretici incelemesi sonrası kesinleşir): '
                                        : 'Etkilenen Tutar: '}
                                      <strong className="text-[var(--theme-text)]">
                                        {formatKurusTRY(req.affectedAmountKurus)}
                                      </strong>{' '}
                                      · {req.requestedAt}
                                    </p>
                                    {req.attachments && req.attachments.length > 0 && (
                                      <div className="flex flex-wrap gap-2 pt-1">
                                        {req.attachments.map((att) => (
                                          <img
                                            key={att.id}
                                            src={att.dataUrl}
                                            alt={att.name}
                                            className="w-12 h-12 rounded-[6px] object-cover border border-[var(--theme-border)]"
                                          />
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Sub-Order Footer Controls */}
                <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    {cancelCheck.allowed ? (
                      <button
                        type="button"
                        onClick={() => onOpenCancelModal(sub.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] font-medium text-[var(--theme-text)] hover:border-[var(--theme-danger)] hover:text-[var(--theme-danger)]"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Bu Alt Siparişi İptal Et
                      </button>
                    ) : cancelCheck.reasonIfBlocked ? (
                      <span className="text-[11px] text-[var(--theme-text-muted)]">
                        {cancelCheck.reasonIfBlocked}
                      </span>
                    ) : null}

                    {returnCheck.allowed && (
                      <button
                        type="button"
                        onClick={() => onOpenReturnModal(sub.id, undefined)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        Bu Alt Siparişten İade Başlat
                      </button>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--theme-text-muted)]">
                    <Lock className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                    Durum güncellemeleri yalnızca yetkili üretici veya yönetici tarafından yapılır.
                  </span>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};

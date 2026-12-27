import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Gift,
  Package,
  Search,
  Star,
  Truck,
} from 'lucide-react';
import {
  AfterSalesAttachment,
  BulkQuoteRequest,
  MasterOrder,
  MasterOrderStatusLabel,
  OrderFilterTab,
  OrderItem,
  OrderNotificationItem,
  Product,
} from '../types/mall';
import {
  buildOrderNotifications,
  countOrdersByFilterTab,
  deriveMasterOrderStatus,
  formatKurusTRY,
  getOrderPaymentStatusInfo,
  matchesOrderFilterTab,
} from '../utils/commerce';
import { MediaFrame } from './MediaFrame';
import { OrderDetailView } from './OrderDetailView';
import {
  CancelOrderModal,
  ReturnOrderWizardModal,
} from './OrderAfterSalesModals';

interface OrdersPageProps {
  orders: MasterOrder[];
  bulkQuotes: BulkQuoteRequest[];
  allProducts: Product[];
  initialTab?: 'orders' | 'quotes';
  selectedOrderId?: string;
  onSelectOrder: (orderId?: string) => void;
  onCancelSubOrders: (
    masterOrderId: string,
    subOrderIds: string[],
    reason: string,
    explanation: string
  ) => void;
  onSubmitPartialReturn: (params: {
    masterOrderId: string;
    subOrderId: string;
    selections: Array<{ orderItemId: string; quantity: number }>;
    reason: string;
    explanation: string;
    attachments: AfterSalesAttachment[];
  }) => void;
  onReviewOrderItem: (
    masterOrderId: string,
    subOrderId: string,
    orderItemId: string,
    rating: number,
    comment: string
  ) => void;
  onOpenStore: (storeId: string) => void;
  onContinueShopping: () => void;
  onOpenCart: () => void;
  readNotificationIds?: string[];
  onMarkNotificationRead?: (notifId: string) => void;
  onMarkAllNotificationsRead?: (allIds: string[]) => void;
}

const READ_NOTIF_STORAGE_KEY = 'arasta_v7_read_order_notifs';

const ORDER_FILTER_TABS: Array<{ key: OrderFilterTab; label: string }> = [
  { key: 'all', label: 'Tüm Siparişler' },
  { key: 'preparing', label: 'Hazırlanıyor' },
  { key: 'shipped', label: 'Kargoya Verildi' },
  { key: 'delivered', label: 'Teslim Edildi' },
  { key: 'cancelled', label: 'İptal Edildi' },
  { key: 'returns', label: 'İade İşlemleri' },
];

function getMasterStatusStyle(label: MasterOrderStatusLabel): string {
  switch (label) {
    case 'Teslim Edildi':
      return 'border-[var(--theme-success)] text-[var(--theme-success)]';
    case 'Kargoya Verildi':
    case 'Kısmen Kargoya Verildi':
    case 'Kısmen Teslim Edildi':
      return 'border-[var(--theme-accent)] text-[var(--theme-text)]';
    case 'İptal Edildi':
    case 'İptal Talebi':
    case 'Ödeme Başarısız':
      return 'border-[var(--theme-danger)] text-[var(--theme-danger)]';
    case 'İade İşlemleri':
    case 'İade Tamamlandı':
    case 'Ödeme Bekleniyor':
      return 'border-[var(--theme-warning)] text-[var(--theme-warning)]';
    default:
      return 'border-[var(--theme-border)] text-[var(--theme-text)]';
  }
}

export const OrdersPage: React.FC<OrdersPageProps> = ({
  orders,
  bulkQuotes,
  allProducts,
  initialTab = 'orders',
  selectedOrderId,
  onSelectOrder,
  onCancelSubOrders,
  onSubmitPartialReturn,
  onReviewOrderItem,
  onOpenStore,
  onContinueShopping,
  onOpenCart,
  readNotificationIds: externalReadNotifIds,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}) => {
  const [activeTab, setActiveTab] = useState<'orders' | 'quotes'>(initialTab);
  const [orderFilter, setOrderFilter] = useState<OrderFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [localReadNotifIds, setLocalReadNotifIds] = useState<string[]>(() => {
    if (externalReadNotifIds) return externalReadNotifIds;
    try {
      const raw = window.localStorage.getItem(READ_NOTIF_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (externalReadNotifIds) return;
    try {
      window.localStorage.setItem(
        READ_NOTIF_STORAGE_KEY,
        JSON.stringify(localReadNotifIds)
      );
    } catch {
      // ignore
    }
  }, [localReadNotifIds, externalReadNotifIds]);

  const readNotifIds = externalReadNotifIds ?? localReadNotifIds;

  // Modal targets (scoped to active detail order)
  const [cancelTarget, setCancelTarget] = useState<{
    order: MasterOrder;
    subOrderId?: string;
  } | null>(null);
  const [returnTarget, setReturnTarget] = useState<{
    order: MasterOrder;
    subOrderId?: string;
    itemId?: string;
  } | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{
    masterOrderId: string;
    subOrderId: string;
    item: OrderItem;
  } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    if (!reviewTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setReviewTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reviewTarget]);

  const selectedOrder = useMemo(() => {
    if (!selectedOrderId) return null;
    return (
      orders.find(
        (o) => o.id === selectedOrderId || o.orderNumber === selectedOrderId
      ) ?? null
    );
  }, [orders, selectedOrderId]);

  const notifications: OrderNotificationItem[] = useMemo(
    () => buildOrderNotifications(orders),
    [orders]
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !readNotifIds.includes(n.id)).length,
    [notifications, readNotifIds]
  );

  const tabCounts = useMemo(() => countOrdersByFilterTab(orders), [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (!matchesOrderFilterTab(order, orderFilter)) return false;
      if (!q) return true;

      if (order.orderNumber.toLowerCase().includes(q)) return true;
      return order.subOrders.some(
        (sub) =>
          sub.subOrderNumber.toLowerCase().includes(q) ||
          sub.storeName.toLowerCase().includes(q) ||
          sub.artisanName.toLowerCase().includes(q) ||
          sub.items.some((item) => item.productTitle.toLowerCase().includes(q))
      );
    });
  }, [orders, orderFilter, searchQuery]);

  const markAllNotificationsRead = () => {
    const allIds = notifications.map((n) => n.id);
    if (onMarkAllNotificationsRead) {
      onMarkAllNotificationsRead(allIds);
    } else {
      setLocalReadNotifIds(allIds);
    }
  };

  const handleNotificationClick = (notif: OrderNotificationItem) => {
    if (!readNotifIds.includes(notif.id)) {
      if (onMarkNotificationRead) {
        onMarkNotificationRead(notif.id);
      } else {
        setLocalReadNotifIds((prev) => [...prev, notif.id]);
      }
    }
    setNotificationsOpen(false);
    onSelectOrder(notif.orderNumber);
  };

  // Dedicated Order Detail Page (/siparislerim/:orderId)
  if (selectedOrderId) {
    if (!selectedOrder) {
      return (
        <div className="min-h-screen bg-[var(--theme-background)] py-16 px-4">
          <div className="max-w-xl mx-auto p-8 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-center space-y-4">
            <Package
              className="w-8 h-8 text-[var(--theme-accent)] mx-auto"
              strokeWidth={1.5}
            />
            <h1 className="font-editorial text-3xl font-semibold text-[var(--theme-text)]">
              Sipariş Bulunamadı
            </h1>
            <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
              Aradığınız sipariş numarası ({selectedOrderId}) mevcut oturum kayıtlarında yer almıyor.
            </p>
            <button
              type="button"
              onClick={() => onSelectOrder(undefined)}
              className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold"
            >
              Tüm Siparişlerime Dön
            </button>
          </div>
        </div>
      );
    }

    return (
      <>
        <OrderDetailView
          order={selectedOrder}
          onBackToOrders={() => onSelectOrder(undefined)}
          onOpenStore={onOpenStore}
          onOpenCancelModal={(subOrderId) =>
            setCancelTarget({ order: selectedOrder, subOrderId })
          }
          onOpenReturnModal={(subOrderId, itemId) =>
            setReturnTarget({ order: selectedOrder, subOrderId, itemId })
          }
          onOpenReviewModal={(subOrderId, item) => {
            setReviewTarget({
              masterOrderId: selectedOrder.id,
              subOrderId,
              item,
            });
            setReviewRating(5);
            setReviewComment('');
          }}
        />

        {cancelTarget && (
          <CancelOrderModal
            order={cancelTarget.order}
            initialSubOrderId={cancelTarget.subOrderId}
            onClose={() => setCancelTarget(null)}
            onConfirmCancel={onCancelSubOrders}
          />
        )}

        {returnTarget && (
          <ReturnOrderWizardModal
            order={returnTarget.order}
            allProducts={allProducts}
            initialSubOrderId={returnTarget.subOrderId}
            initialItemId={returnTarget.itemId}
            onClose={() => setReturnTarget(null)}
            onSubmitReturn={onSubmitPartialReturn}
          />
        )}

        {reviewTarget && (
          <div
            className="fixed inset-0 z-50 bg-[var(--theme-scrim)] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Ürünü Değerlendir"
            onClick={() => setReviewTarget(null)}
          >
            <div
              className="w-full max-w-md rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                Ürünü Değerlendir
              </h3>
              <p className="text-xs font-medium text-[var(--theme-text-muted)]">
                {reviewTarget.item.productTitle}
              </p>

              <div>
                <span className="text-xs text-[var(--theme-text-muted)] block mb-1.5">
                  Puanınız
                </span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`${star} yıldız`}
                      className="p-1"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= reviewRating
                            ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                            : 'text-[var(--theme-border)]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <label className="block text-xs">
                <span className="text-[var(--theme-text-muted)] block mb-1">
                  Yorumunuz
                </span>
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="İşçilik, ambalaj ve teslimat deneyiminizi paylaşın..."
                  className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="px-4 py-2 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text-muted)]"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  disabled={!reviewComment.trim()}
                  onClick={() => {
                    onReviewOrderItem(
                      reviewTarget.masterOrderId,
                      reviewTarget.subOrderId,
                      reviewTarget.item.id,
                      reviewRating,
                      reviewComment.trim()
                    );
                    setReviewTarget(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-45"
                >
                  <Check className="w-3.5 h-3.5" />
                  Değerlendirmeyi Kaydet
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // Canonical Orders Overview (/siparislerim)
  return (
    <div className="min-h-screen bg-[var(--theme-background)] pb-20">
      {/* Header */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={onContinueShopping}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Ana Sayfaya Dön
              </button>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--theme-text)]">
                Siparişlerim
              </h1>
              <p className="text-sm text-[var(--theme-text-muted)] mt-1">
                Çok satıcılı siparişlerinizde üretici bazlı hazırlık, kargo takibi, iptal ve kısmi iade işlemlerini tek merkezden yönetin.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setNotificationsOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
              >
                <Bell className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span>Sipariş Bildirimleri</span>
                {unreadNotifCount > 0 && (
                  <span className="tabular-nums text-[var(--theme-accent)] font-bold">
                    ({unreadNotifCount})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenCart}
                className="px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)] hover:border-[var(--theme-accent)] transition-colors"
              >
                Sepete Git
              </button>
            </div>
          </div>

          {/* Section Switcher */}
          <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-[var(--theme-border)] pt-4">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`pb-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'orders'
                  ? 'border-[var(--theme-primary)] text-[var(--theme-text)]'
                  : 'border-transparent text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              Siparişlerim ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quotes')}
              className={`pb-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'quotes'
                  ? 'border-[var(--theme-primary)] text-[var(--theme-text)]'
                  : 'border-transparent text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              Toplu Teklif Taleplerim ({bulkQuotes.length})
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {/* Notifications Panel */}
        {notificationsOpen && (
          <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--theme-border)] pb-3">
              <div>
                <h2 className="text-sm font-semibold text-[var(--theme-text)]">
                  Sipariş Bildirimleri ({notifications.length})
                </h2>
                <p className="text-[11px] text-[var(--theme-text-muted)]">
                  Uygulama içi demo bildirim akışı — sipariş durumu değişikliklerine bağlıdır; gerçek e-posta/SMS/push gönderimi yapılmaz.
                </p>
              </div>
              {unreadNotifCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
                >
                  Tümünü Okundu İşaretle
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="text-xs text-[var(--theme-text-muted)] py-3">
                Henüz görüntülenecek sipariş bildirimi bulunmuyor.
              </p>
            ) : (
              <div className="divide-y divide-[var(--theme-border)] max-h-80 overflow-y-auto">
                {notifications.slice(0, 12).map((notif) => {
                  const isUnread = !readNotifIds.includes(notif.id);
                  return (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => handleNotificationClick(notif)}
                      className="w-full text-left py-3 px-2 rounded-[8px] hover:bg-[var(--theme-surface-muted)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--theme-text)]">
                          {isUnread ? 'Yeni · ' : ''}
                          {notif.title} ·{' '}
                          <span className="tabular-nums text-[var(--theme-accent)]">
                            {notif.orderNumber}
                          </span>
                        </p>
                        <p className="text-xs text-[var(--theme-text-muted)] truncate mt-0.5">
                          {notif.message}
                        </p>
                      </div>
                      <span className="text-[11px] text-[var(--theme-text-muted)] shrink-0">
                        {notif.timestamp}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'orders' ? (
          <>
            {/* Status Filter Tabs + Search */}
            <div className="space-y-4">
              <div
                className="flex flex-wrap items-center gap-1.5 p-1 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]"
                role="tablist"
                aria-label="Sipariş Durum Sekmeleri"
              >
                {ORDER_FILTER_TABS.map((tab) => {
                  const active = orderFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setOrderFilter(tab.key)}
                      className={`px-3.5 py-2 rounded-[6px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
                      }`}
                    >
                      {tab.label} ({tabCounts[tab.key]})
                    </button>
                  );
                })}
              </div>

              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-[var(--theme-accent)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Sipariş no, alt sipariş, mağaza veya ürün ara..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                />
              </div>
            </div>

            {orders.length === 0 ? (
              <div className="p-12 text-center rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
                <Package
                  className="w-8 h-8 text-[var(--theme-accent)] mx-auto"
                  strokeWidth={1.5}
                />
                <div className="space-y-1.5">
                  <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                    Henüz Siparişiniz Bulunmuyor
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] max-w-md mx-auto">
                    ARASTA Çarşı’daki üretici atölyelerden el emeği ürünler seçip çok satıcılı sepetinizle sipariş oluşturabilirsiniz.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onContinueShopping}
                    className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold"
                  >
                    Çarşıyı Keşfet
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCart}
                    className="px-5 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)]"
                  >
                    Sepete Git
                  </button>
                </div>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-12 text-center rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-3">
                <Package
                  className="w-8 h-8 text-[var(--theme-accent)] mx-auto"
                  strokeWidth={1.5}
                />
                <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                  Bu Filtreyle Eşleşen Sipariş Yok
                </h2>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Diğer sipariş durum sekmelerini seçebilir veya arama terimini temizleyebilirsiniz.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setOrderFilter('all');
                    setSearchQuery('');
                  }}
                  className="px-4 py-2 rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)]"
                >
                  Tüm Siparişleri Göster
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((masterOrder) => {
                  const fin = masterOrder.financials;
                  const masterStatus = deriveMasterOrderStatus(masterOrder);
                  const paymentInfo = getOrderPaymentStatusInfo(masterOrder);
                  const totalUnits = masterOrder.subOrders.reduce(
                    (sum, sub) =>
                      sum + sub.items.reduce((a, it) => a + it.quantity, 0),
                    0
                  );

                  return (
                    <article
                      key={masterOrder.id}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden"
                    >
                      {/* Top Order Summary Row */}
                      <div className="px-5 sm:px-6 py-5 border-b border-[var(--theme-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-text-muted)]">
                            <span>{masterOrder.createdAt}</span>
                            <span aria-hidden="true">·</span>
                            <span>{masterOrder.demoSourceLabel}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h2 className="tabular-nums font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                              {masterOrder.orderNumber}
                            </h2>
                            <span
                              className={`px-2.5 py-1 rounded-[8px] border bg-[var(--theme-surface-muted)] text-xs font-semibold ${getMasterStatusStyle(
                                masterStatus
                              )}`}
                            >
                              {masterStatus}
                            </span>
                            <span className="text-xs text-[var(--theme-text-muted)]">
                              {paymentInfo.shortLabel}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                            {masterOrder.subOrders.length} üretici · {totalUnits} ürün adedi ·
                            Teslimat: {masterOrder.shippingAddress.district} /{' '}
                            {masterOrder.shippingAddress.city}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-5 shrink-0">
                          <div className="text-left lg:text-right">
                            <p className="text-[11px] text-[var(--theme-text-muted)]">
                              Sipariş Toplamı
                            </p>
                            <p className="tabular-nums font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                              {formatKurusTRY(fin.adjustedGrandTotalKurus)}
                            </p>
                            {(fin.cancelledTotalKurus > 0 ||
                              fin.refundedTotalKurus > 0) && (
                              <p className="tabular-nums text-[11px] text-[var(--theme-danger)]">
                                İlk: {formatKurusTRY(fin.originalGrandTotalKurus)}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => onSelectOrder(masterOrder.orderNumber)}
                            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap shrink-0"
                          >
                            <span>Sipariş Detayına Git</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Vendor Sub-Orders Glance List (Hairline-divided rows, not nested boxes) */}
                      <div className="divide-y divide-[var(--theme-border)] bg-[var(--theme-background)]/40">
                        {masterOrder.subOrders.map((sub) => (
                          <div
                            key={sub.id}
                            className="px-5 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <MediaFrame
                                src={sub.items[0]?.productImage || sub.artisanPortrait}
                                alt={sub.storeName}
                                className="w-10 h-10 rounded-[6px] border border-[var(--theme-border)] shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-[var(--theme-text)] truncate">
                                  {sub.storeName}{' '}
                                  <span className="font-normal text-[var(--theme-text-muted)] tabular-nums">
                                    · {sub.subOrderNumber}
                                  </span>
                                </p>
                                <p className="text-[11px] text-[var(--theme-text-muted)] truncate">
                                  {sub.items
                                    .map((i) => `${i.quantity}× ${i.productTitle}`)
                                    .join(', ')}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 shrink-0 sm:text-right">
                              {sub.trackingCode && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                                  <Truck className="w-3 h-3 text-[var(--theme-accent)]" />
                                  {sub.trackingCode}
                                </span>
                              )}
                              <span className="font-semibold text-[var(--theme-text)]">
                                {sub.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* BULK QUOTE REQUESTS TAB */
          <div className="space-y-4">
            <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs text-[var(--theme-text-muted)] leading-relaxed">
              <strong className="text-[var(--theme-text)]">
                Toplu Sipariş ve Etkinlik Talepleri:
              </strong>{' '}
              Nikâh, nişan, kına veya kurumsal hediyeler için oluşturduğunuz toplu teklif talepleri standart ödemeden ayrı olarak burada listelenir.
            </div>

            {bulkQuotes.length === 0 ? (
              <div className="p-12 text-center rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                <Gift
                  className="w-8 h-8 text-[var(--theme-accent)] mx-auto mb-3"
                  strokeWidth={1.5}
                />
                <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                  Henüz toplu teklif talebiniz yok
                </h2>
                <p className="text-xs text-[var(--theme-text-muted)] mt-1.5">
                  Düğün, nişan ve özel gün ürünlerindeki “Toplu Sipariş Teklifi İste” adımıyla üreticilerden özel fiyat alabilirsiniz.
                </p>
              </div>
            ) : (
              bulkQuotes.map((quote) => (
                <article
                  key={quote.id}
                  className="p-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-col sm:flex-row gap-5"
                >
                  <MediaFrame
                    src={quote.productImage}
                    alt={quote.productTitle}
                    className="w-full sm:w-28 h-36 sm:h-28 rounded-[8px] border border-[var(--theme-border)] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
                          Teklif No: {quote.requestNumber} ·{' '}
                          {quote.isDemoSample
                            ? 'Örnek Demo Teklif'
                            : 'Bu oturumda oluşturuldu'}{' '}
                          · {quote.createdAt}
                        </p>
                        <h3 className="font-editorial text-xl font-semibold text-[var(--theme-text)] mt-0.5">
                          {quote.productTitle}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onOpenStore(quote.storeId)}
                          className="text-xs text-[var(--theme-text-muted)] underline decoration-[var(--theme-border)] hover:text-[var(--theme-text)] mt-0.5"
                        >
                          {quote.storeName} · {quote.artisanCity}
                        </button>
                      </div>

                      <span className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-xs font-semibold text-[var(--theme-text)]">
                        {quote.status}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[var(--theme-text-muted)]">
                      <div>
                        <span className="block">Toplu Adet</span>
                        <strong className="tabular-nums text-[var(--theme-text)]">
                          {quote.packQty} Adet
                        </strong>
                      </div>
                      <div>
                        <span className="block">Tahmini Tutar</span>
                        <strong className="tabular-nums text-[var(--theme-text)]">
                          ~ {quote.estimatedTotal.toLocaleString('tr-TR')} ₺
                        </strong>
                      </div>
                      <div>
                        <span className="block">Etkinlik Tarihi</span>
                        <strong className="text-[var(--theme-text)]">
                          {quote.eventDate || 'Belirtilmedi'}
                        </strong>
                      </div>
                      <div>
                        <span className="block">İletişim</span>
                        <strong className="text-[var(--theme-text)]">
                          {quote.customerName}
                        </strong>
                      </div>
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

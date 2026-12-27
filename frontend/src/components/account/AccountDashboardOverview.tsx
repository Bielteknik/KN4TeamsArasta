import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  CheckCircle2,
  Heart,
  MapPin,
  MessageSquare,
  Package,
  RotateCcw,
  Store,
} from 'lucide-react';
import {
  AccountNotificationItem,
  CraftLearningItem,
  CustomerAddress,
  CustomerLearningProgress,
  CustomerMessageThread,
  CustomerProfile,
  MasterOrder,
} from '../../types/mall';
import {
  deriveMasterOrderStatus,
  formatKurusTRY,
  isValidTurkishPhone,
} from '../../utils/commerce';
import { CustomerAccountTab, LearningHubTab } from '../../utils/router';
import { MediaFrame } from '../MediaFrame';

interface AccountDashboardOverviewProps {
  profile: CustomerProfile;
  addresses: CustomerAddress[];
  orders: MasterOrder[];
  favoriteProductsCount: number;
  followedStoresCount: number;
  messageThreads: CustomerMessageThread[];
  notifications: AccountNotificationItem[];
  readNotificationIds: string[];
  learningProgress?: CustomerLearningProgress;
  learningItems?: CraftLearningItem[];
  summaryStats: {
    activeOrdersCount: number;
    completedOrdersCount: number;
    favoriteProductsCount: number;
    followedStoresCount: number;
    unreadMessagesCount: number;
    pendingReturnsCount: number;
  };
  onSelectTab: (tab: CustomerAccountTab) => void;
  onOpenFullOrders: (tab?: 'orders' | 'quotes', orderId?: string) => void;
  onSelectThread: (threadId: string) => void;
  onNotificationAction: (notif: AccountNotificationItem) => void;
  onOpenLearningHub?: (slug?: string, tab?: LearningHubTab) => void;
}

export const AccountDashboardOverview: React.FC<AccountDashboardOverviewProps> = ({
  profile,
  addresses,
  orders,
  messageThreads,
  notifications,
  readNotificationIds,
  learningProgress,
  learningItems = [],
  summaryStats,
  onSelectTab,
  onOpenFullOrders,
  onSelectThread,
  onNotificationAction,
  onOpenLearningHub,
}) => {
  const hasValidPhone = isValidTurkishPhone(profile.phone);
  const unreadNotifCount = notifications.filter(
    (n) => !readNotificationIds.includes(n.id)
  ).length;
  const recentOrders = orders.slice(0, 3);
  const recentThreads = messageThreads.slice(0, 3);
  const importantNotifications = notifications
    .filter((n) => !readNotificationIds.includes(n.id) || n.priority === 'high')
    .slice(0, 4);
  const displayNotifications =
    importantNotifications.length > 0
      ? importantNotifications
      : notifications.slice(0, 4);

  const defaultShipping = addresses.find((a) => a.isDefault) ?? addresses[0];
  const defaultBilling =
    addresses.find((a) => a.isDefaultBilling) ?? defaultShipping;

  const kpiCards: Array<{
    key: string;
    label: string;
    value: number;
    hint: string;
    icon: React.FC<{ className?: string }>;
    action: () => void;
  }> = [
    {
      key: 'active-orders',
      label: 'Aktif Siparişler',
      value: summaryStats.activeOrdersCount,
      hint: 'Hazırlık ve kargo süreci',
      icon: Package,
      action: () => onOpenFullOrders('orders'),
    },
    {
      key: 'completed-orders',
      label: 'Tamamlanan Siparişler',
      value: summaryStats.completedOrdersCount,
      hint: 'Teslimatı tamamlananlar',
      icon: CheckCircle2,
      action: () => onOpenFullOrders('orders'),
    },
    {
      key: 'favorite-products',
      label: 'Favori Ürünler',
      value: summaryStats.favoriteProductsCount,
      hint: 'Kaydettiğiniz el emeği eserler',
      icon: Heart,
      action: () => onSelectTab('favoriler'),
    },
    {
      key: 'followed-stores',
      label: 'Takip Edilen Üreticiler',
      value: summaryStats.followedStoresCount,
      hint: 'Takibinizdeki zanaat atölyeleri',
      icon: Store,
      action: () => onSelectTab('ustalar'),
    },
    {
      key: 'unread-messages',
      label: 'Okunmamış Mesajlar',
      value: summaryStats.unreadMessagesCount,
      hint: 'Üretici atölye yanıtları',
      icon: MessageSquare,
      action: () => onSelectTab('mesajlar'),
    },
    {
      key: 'pending-returns',
      label: 'Bekleyen İade Talepleri',
      value: summaryStats.pendingReturnsCount,
      hint: 'Üretici incelemesindeki kayıtlar',
      icon: RotateCcw,
      action: () => onSelectTab('iadeler'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Phone Completion Alert if missing */}
      {!hasValidPhone && (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--theme-warning)] bg-[var(--theme-surface)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--theme-warning)] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-[var(--theme-text)]">
                Telefon Numaranızı Tamamlayın
              </p>
              <p className="text-xs text-[var(--theme-text-muted)] mt-0.5 leading-relaxed">
                Kargo teslimat bilgilendirmeleri ve üretici teyitleri için profilinizde geçerli bir cep telefonu numarası bulunmalıdır.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('profil')}
            className="px-4 py-2.5 min-h-[42px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold shrink-0"
          >
            Telefonu Tamamla
          </button>
        </div>
      )}

      {/* 6 Real-State Summary KPI Cards */}
      <section aria-label="Hesap özet göstergeleri">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.key}
                type="button"
                onClick={card.action}
                className="group text-left rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 hover:border-[var(--theme-accent)] transition-colors flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--theme-text-muted)]">
                    {card.label}
                  </span>
                  <Icon className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--theme-text)] tabular-nums">
                    {card.value}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-accent)] group-hover:translate-x-0.5 transition-transform">
                    <span>İncele</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
                <p className="text-[11px] text-[var(--theme-text-muted)] border-t border-[var(--theme-border)] pt-2.5">
                  {card.hint}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Address & Profile Snapshot */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[var(--theme-accent)]" />
              <h2 className="text-sm font-bold text-[var(--theme-text)]">
                Varsayılan Teslimat ve Fatura Adresi
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('adresler')}
              className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
            >
              Adresleri Yönet ({addresses.length})
            </button>
          </div>
          {defaultShipping ? (
            <div className="text-xs text-[var(--theme-text-muted)] space-y-1.5 leading-relaxed">
              <p className="font-semibold text-[var(--theme-text)]">
                Teslimat: {defaultShipping.title} · {defaultShipping.fullName}
              </p>
              <p>
                {defaultShipping.addressLine} — {defaultShipping.district} /{' '}
                {defaultShipping.city}
              </p>
              {defaultBilling && (
                <p className="pt-1 border-t border-[var(--theme-border)]">
                  Fatura: <strong className="text-[var(--theme-text)]">{defaultBilling.title}</strong> (
                  {defaultBilling.addressType === 'corporate' ? 'Kurumsal' : 'Bireysel'})
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--theme-text-muted)]">
              Henüz kayıtlı adresiniz yok. Ödeme adımını hızlandırmak için adres ekleyin.
            </p>
          )}
        </div>

        <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--theme-text)]">
              Hesap &amp; E-posta İletişim Durumu
            </h2>
            <button
              type="button"
              onClick={() => onSelectTab('ayarlar')}
              className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
            >
              Ayarları Aç
            </button>
          </div>
          <div className="text-xs text-[var(--theme-text-muted)] space-y-1.5 leading-relaxed">
            <p>
              E-posta: <strong className="text-[var(--theme-text)]">{profile.email}</strong>
            </p>
            <p>
              Durum:{' '}
              <strong className="text-[var(--theme-text)]">
                {profile.emailVerificationStatus === 'pending_demo'
                  ? 'E-posta güncellendi (Yerel demo önizlemesi)'
                  : 'İletişim kanalı tanımlı (Yerel demo oturumu)'}
              </strong>
            </p>
            <p className="pt-1 border-t border-[var(--theme-border)]">
              {profile.bioNote}
            </p>
          </div>
        </div>
      </section>

      {/* Atölyeler ve Öğrenme İlerlemesi (Synced with ARASTA Atölyeler, Zero Certificates) */}
      {learningProgress && onOpenLearningHub && (
        <section
          aria-label="Atölyeler ve Öğrenme İlerlemem"
          className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--theme-border)]">
            <div className="flex items-start gap-2.5">
              <BookOpen className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-bold text-[var(--theme-text)]">
                  Atölyeler ve Zanaat Öğrenme Takibim
                </h2>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Başladığınız rehberler, kaldığınız bölümler ve kaydettiğiniz teknikler
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenLearningHub(undefined, 'ilerlemem')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-accent)] hover:underline self-start sm:self-auto"
            >
              <span>Öğrenme Alanını Aç</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
              <span className="font-editorial text-2xl font-semibold text-[var(--theme-text)] tabular-nums block leading-none">
                {learningProgress.startedIds.length}
              </span>
              <span className="text-[var(--theme-text-muted)] block mt-1.5">
                Başlanan İçerik
              </span>
            </div>
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
              <span className="font-editorial text-2xl font-semibold text-[var(--theme-text)] tabular-nums block leading-none">
                {learningProgress.completedIds.length}
              </span>
              <span className="text-[var(--theme-text-muted)] block mt-1.5">
                Tamamlanan
              </span>
            </div>
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
              <span className="font-editorial text-2xl font-semibold text-[var(--theme-text)] tabular-nums block leading-none">
                {learningProgress.savedIds.length}
              </span>
              <span className="text-[var(--theme-text-muted)] block mt-1.5">
                Kaydedilen
              </span>
            </div>
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-3">
              <span className="font-editorial text-2xl font-semibold text-[var(--theme-text)] tabular-nums block leading-none">
                {learningProgress.interestedEventIds.length}
              </span>
              <span className="text-[var(--theme-text-muted)] block mt-1.5">
                Takip Edilen Etkinlik
              </span>
            </div>
          </div>

          {learningProgress.startedIds.length > 0 && learningItems.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {learningProgress.startedIds.slice(0, 2).map((itemId) => {
                const guide = learningItems.find((i) => i.id === itemId);
                if (!guide) return null;
                const bookmark = learningProgress.lastVisitedSections[itemId];
                return (
                  <button
                    key={itemId}
                    type="button"
                    onClick={() => onOpenLearningHub(guide.slug)}
                    className="text-left rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-3.5 hover:border-[var(--theme-accent)] transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-[var(--theme-accent)]">
                        {guide.craftArea} · {guide.level}
                      </p>
                      <p className="text-xs font-bold text-[var(--theme-text)] truncate mt-0.5">
                        {guide.title}
                      </p>
                      {bookmark && (
                        <p className="text-[11px] text-[var(--theme-text-muted)] truncate mt-0.5">
                          Son bölüm: Adım {bookmark.stepNumber} · {bookmark.stepTitle}
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[var(--theme-primary)] shrink-0">
                      Devam →
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Bottom 3-Column Section: Son Siparişler, Son Mesajlar, Önemli Bildirimler */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Orders */}
        <section className="xl:col-span-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--theme-border)]">
            <div>
              <h2 className="text-base font-bold text-[var(--theme-text)]">
                Son Siparişler
              </h2>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Toplam {orders.length} ana sipariş kaydı
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenFullOrders('orders')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-accent)] hover:underline min-h-[36px]"
            >
              <span>Tümü</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <p className="text-xs text-[var(--theme-text-muted)] py-6 text-center">
              Henüz oluşturulmuş siparişiniz bulunmuyor.
            </p>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((order) => {
                const derivedLabel = deriveMasterOrderStatus(order);
                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => onOpenFullOrders('orders', order.orderNumber)}
                    className="w-full text-left rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-4 hover:border-[var(--theme-accent)] transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--theme-accent)] tabular-nums">
                        {order.orderNumber}
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--theme-text)]">
                        {derivedLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--theme-text-muted)]">
                      {order.createdAt} · {order.subOrders.length} Üretici Atölye
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-[var(--theme-text-muted)] truncate pr-2">
                        {order.subOrders.map((s) => s.storeName).join(', ')}
                      </span>
                      <span className="text-sm font-bold text-[var(--theme-text)] tabular-nums shrink-0">
                        {formatKurusTRY(order.financials.adjustedGrandTotalKurus)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Messages */}
        <section className="xl:col-span-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--theme-border)]">
            <div>
              <h2 className="text-base font-bold text-[var(--theme-text)]">
                Son Mesajlar
              </h2>
              <p className="text-xs text-[var(--theme-text-muted)]">
                {summaryStats.unreadMessagesCount} okunmamış konuşma
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('mesajlar')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-accent)] hover:underline min-h-[36px]"
            >
              <span>Mesajlara Git</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentThreads.length === 0 ? (
            <p className="text-xs text-[var(--theme-text-muted)] py-6 text-center">
              Henüz üretici görüşmeniz bulunmuyor.
            </p>
          ) : (
            <div className="space-y-3">
              {recentThreads.map((thread) => {
                const lastMsg = thread.messages[thread.messages.length - 1];
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => {
                      onSelectThread(thread.id);
                      onSelectTab('mesajlar');
                    }}
                    className="w-full text-left rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-3.5 hover:border-[var(--theme-accent)] transition-colors flex items-start gap-3"
                  >
                    <MediaFrame
                      src={thread.artisanPortrait}
                      alt={thread.storeName}
                      className="w-10 h-10 rounded-[8px] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[var(--theme-text)] truncate">
                          {thread.storeName}
                        </p>
                        {thread.unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-[6px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[10px] font-bold tabular-nums">
                            {thread.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--theme-accent)] font-semibold truncate">
                        {thread.orderNumber}
                      </p>
                      <p className="text-xs text-[var(--theme-text-muted)] line-clamp-1 mt-0.5">
                        {lastMsg?.text || 'Fotoğraf eki gönderildi'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Priority Notifications */}
        <section className="xl:col-span-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--theme-border)]">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--theme-accent)]" />
              <div>
                <h2 className="text-base font-bold text-[var(--theme-text)]">
                  Önemli Bildirimler
                </h2>
                <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                  {unreadNotifCount} okunmamış
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('bildirimler')}
              className="text-xs font-semibold text-[var(--theme-accent)] hover:underline min-h-[36px]"
            >
              Tümü
            </button>
          </div>

          <div className="space-y-2.5">
            {displayNotifications.map((notif) => {
              const isUnread = !readNotificationIds.includes(notif.id);
              return (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => onNotificationAction(notif)}
                  className={`w-full text-left rounded-[8px] border p-3 transition-colors ${
                    isUnread
                      ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/35'
                      : 'border-[var(--theme-border)] bg-[var(--theme-background)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[var(--theme-accent)]">
                      {notif.categoryLabel}
                    </span>
                    {isUnread && (
                      <span
                        aria-label="Okunmamış bildirim"
                        className="w-2 h-2 rounded-full bg-[var(--theme-primary)] shrink-0"
                      />
                    )}
                  </div>
                  <p className="text-xs font-bold text-[var(--theme-text)] mt-1 line-clamp-1">
                    {notif.title}
                  </p>
                  <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5 line-clamp-2 leading-relaxed">
                    {notif.message}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};

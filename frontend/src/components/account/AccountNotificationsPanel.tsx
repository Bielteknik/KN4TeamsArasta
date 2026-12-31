import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  MessageSquare,
  Package,
  RotateCcw,
  ShieldCheck,
  Store,
  Truck,
} from 'lucide-react';
import {
  AccountNotificationCategory,
  AccountNotificationItem,
} from '../../types/mall';

interface AccountNotificationsPanelProps {
  notifications: AccountNotificationItem[];
  readNotificationIds: string[];
  emailDeliveryNote?: string | null;
  onMarkRead: (notifId: string) => void;
  onMarkAllRead: () => void;
  onOpenNotificationTarget: (notif: AccountNotificationItem) => void;
}

const CATEGORY_FILTERS: Array<{
  key: 'all' | AccountNotificationCategory;
  label: string;
}> = [
  { key: 'all', label: 'Tümü' },
  { key: 'siparis', label: 'Sipariş' },
  { key: 'teslimat', label: 'Teslimat' },
  { key: 'iptal_iade', label: 'İptal ve İade' },
  { key: 'mesajlar', label: 'Üretici Mesajları' },
  { key: 'takip_atolye', label: 'Takip Edilen Atölyeler' },
  { key: 'sistem', label: 'Sistem Bildirimleri' },
];

function getCategoryIcon(category: AccountNotificationCategory) {
  switch (category) {
    case 'siparis':
      return Package;
    case 'teslimat':
      return Truck;
    case 'iptal_iade':
      return RotateCcw;
    case 'mesajlar':
      return MessageSquare;
    case 'takip_atolye':
      return Store;
    case 'sistem':
      return ShieldCheck;
  }
}

export const AccountNotificationsPanel: React.FC<
  AccountNotificationsPanelProps
> = ({
  notifications,
  readNotificationIds,
  emailDeliveryNote,
  onMarkRead,
  onMarkAllRead,
  onOpenNotificationTarget,
}) => {
  const [activeCategory, setActiveCategory] = useState<
    'all' | AccountNotificationCategory
  >('all');
  const [onlyUnread, setOnlyUnread] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readNotificationIds.includes(n.id)).length,
    [notifications, readNotificationIds]
  );

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (activeCategory !== 'all' && n.category !== activeCategory) {
        return false;
      }
      if (onlyUnread && readNotificationIds.includes(n.id)) {
        return false;
      }
      return true;
    });
  }, [notifications, activeCategory, onlyUnread, readNotificationIds]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: notifications.length };
    for (const cat of CATEGORY_FILTERS) {
      if (cat.key !== 'all') {
        counts[cat.key] = notifications.filter(
          (n) => n.category === cat.key
        ).length;
      }
    }
    return counts;
  }, [notifications]);

  return (
    <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--theme-border)]">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
            Bildirim Merkezi
          </h2>
          <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
            Sipariş, teslimat, iptal/iade, üretici mesajları, takip edilen atölyeler ve sistem bildirimleri tek akışta (Siparişlerim bildirimleriyle senkronize çalışır).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setOnlyUnread((p) => !p)}
            className={`px-3.5 py-2 min-h-[40px] rounded-[8px] border text-xs font-semibold transition-colors ${
              onlyUnread
                ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-text)]'
                : 'border-[var(--theme-border)] bg-[var(--theme-background)] text-[var(--theme-text-muted)]'
            }`}
          >
            Sadece Okunmamış ({unreadCount})
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)]"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Tümünü Okundu İşaretle</span>
            </button>
          )}
        </div>
      </div>

      {emailDeliveryNote && (
        <div className="p-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text-muted)]">
          {emailDeliveryNote}
        </div>
      )}

      {/* Category Filter Row */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORY_FILTERS.map((cat) => {
          const isActive = activeCategory === cat.key;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className={`px-3.5 py-2 min-h-[38px] rounded-[8px] text-xs font-semibold tabular-nums transition-colors ${
                isActive
                  ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                  : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)]'
              }`}
            >
              {cat.label} ({categoryCounts[cat.key] ?? 0})
            </button>
          );
        })}
      </div>

      {/* Notifications List */}
      {filtered.length === 0 ? (
        <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-10 text-center space-y-2">
          <Bell className="w-7 h-7 text-[var(--theme-accent)] mx-auto" />
          <p className="text-sm font-bold text-[var(--theme-text)]">
            Bu filtrede gösterilecek bildirim bulunmuyor.
          </p>
          <p className="text-xs text-[var(--theme-text-muted)]">
            Filtreyi “Tümü” olarak değiştirerek geçmiş bildirimlerinizi inceleyebilirsiniz.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((notif) => {
            const Icon = getCategoryIcon(notif.category);
            const isRead = readNotificationIds.includes(notif.id);
            return (
              <div
                key={notif.id}
                className={`rounded-[8px] border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  isRead
                    ? 'border-[var(--theme-border)] bg-[var(--theme-background)]'
                    : 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/30'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[var(--theme-accent)]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--theme-accent)]">
                        {notif.categoryLabel}
                      </span>
                      <span className="text-[11px] text-[var(--theme-text-muted)]">
                        · {notif.timestamp}
                      </span>
                      {!isRead && (
                        <span className="text-[11px] font-bold text-[var(--theme-primary)]">
                          · Yeni
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-[var(--theme-text)] mt-1">
                      {notif.title}
                    </h3>
                    <p className="text-xs text-[var(--theme-text-muted)] mt-1 leading-relaxed">
                      {notif.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {!isRead && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(notif.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Okundu</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onMarkRead(notif.id);
                      onOpenNotificationTarget(notif);
                    }}
                    className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[38px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)]"
                  >
                    <span>İncele</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

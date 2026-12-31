import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  LifeBuoy,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
} from 'lucide-react';
import { MasterOrder } from '../../types/mall';
import { ArastaApiError, getInMemoryAccessToken } from '../../services/apiClient';
import {
  createCustomerSupportTicket,
  CustomerSupportTicketDto,
  getCustomerSupportTicket,
  listCustomerSupportTickets,
  reopenCustomerSupportTicket,
  replyCustomerSupportTicket,
  USE_BACKEND_ACCOUNT,
} from '../../services/accountApi';

interface AccountSupportPanelProps {
  orders: MasterOrder[];
  onOpenFullOrders: (tab?: 'orders' | 'quotes', orderId?: string) => void;
}

const SUPPORT_CATEGORIES = [
  { value: 'siparis', label: 'Sipariş ve Teslimat' },
  { value: 'iade', label: 'İptal ve İade Süreci' },
  { value: 'odeme', label: 'Ödeme ve Fatura' },
  { value: 'urun', label: 'Ürün / Üretici Kalitesi' },
  { value: 'hesap', label: 'Hesap ve Güvenlik' },
  { value: 'genel', label: 'Genel Destek' },
];

const SUPPORT_PRIORITIES = [
  { value: 'Low', label: 'Düşük' },
  { value: 'Normal', label: 'Normal' },
  { value: 'High', label: 'Yüksek' },
  { value: 'Urgent', label: 'Acil' },
];

function getStatusLabel(status: string): string {
  switch (status) {
    case 'Open':
      return 'Açık';
    case 'InProgress':
      return 'İnceleniyor';
    case 'WaitingCustomer':
      return 'Yanıtınız Bekleniyor';
    case 'Resolved':
      return 'Çözümlendi';
    case 'Closed':
      return 'Kapatıldı';
    default:
      return status;
  }
}

export const AccountSupportPanel: React.FC<AccountSupportPanelProps> = ({
  orders,
  onOpenFullOrders,
}) => {
  const isBackendMode = USE_BACKEND_ACCOUNT && Boolean(getInMemoryAccessToken());

  const [tickets, setTickets] = useState<CustomerSupportTicketDto[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<CustomerSupportTicketDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('siparis');
  const [priority, setPriority] = useState('Normal');
  const [selectedSubOrderId, setSelectedSubOrderId] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    if (!isBackendMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listCustomerSupportTickets();
      setTickets(res.items);
      setSelectedTicket((prev) => {
        if (!prev) return res.items[0] ?? null;
        return res.items.find((t) => t.id === prev.id) ?? res.items[0] ?? null;
      });
    } catch (err) {
      setError(
        err instanceof ArastaApiError
          ? err.problem.detail
          : 'Destek talepleri sunucudan yüklenemedi.'
      );
    } finally {
      setLoading(false);
    }
  }, [isBackendMode]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const handleSelectTicket = async (ticketId: string) => {
    setActionError(null);
    try {
      const detail = await getCustomerSupportTicket(ticketId);
      setSelectedTicket(detail);
      setTickets((prev) => prev.map((t) => (t.id === detail.id ? detail : t)));
    } catch (err) {
      setActionError(
        err instanceof ArastaApiError
          ? err.problem.detail
          : 'Talep detayı yüklenemedi.'
      );
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!subject.trim() || !message.trim()) {
      setFormError('Konu ve açıklama alanları zorunludur.');
      return;
    }

    let matchedStoreId: string | null = null;
    if (selectedSubOrderId) {
      for (const ord of orders) {
        const sub = ord.subOrders.find((s) => s.id === selectedSubOrderId);
        if (sub) {
          matchedStoreId = sub.storeId;
          break;
        }
      }
    }

    setSubmitting(true);
    try {
      const created = await createCustomerSupportTicket({
        subject: subject.trim(),
        category,
        priority,
        message: message.trim(),
        subOrderId: selectedSubOrderId || null,
        storeId: matchedStoreId,
      });
      setTickets((prev) => [created, ...prev]);
      setSelectedTicket(created);
      setSubject('');
      setMessage('');
      setSelectedSubOrderId('');
      setShowCreateForm(false);
    } catch (err) {
      setFormError(
        err instanceof ArastaApiError
          ? err.problem.detail
          : 'Destek talebi oluşturulamadı.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    setActionError(null);
    setReplying(true);
    try {
      const updated = await replyCustomerSupportTicket(
        selectedTicket.id,
        replyText.trim()
      );
      setSelectedTicket(updated);
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setReplyText('');
    } catch (err) {
      setActionError(
        err instanceof ArastaApiError
          ? err.problem.detail
          : 'Yanıt gönderilemedi.'
      );
    } finally {
      setReplying(false);
    }
  };

  const handleReopen = async () => {
    if (!selectedTicket) return;
    setActionError(null);
    setReplying(true);
    try {
      const updated = await reopenCustomerSupportTicket(
        selectedTicket.id,
        replyText.trim() || undefined
      );
      setSelectedTicket(updated);
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setReplyText('');
    } catch (err) {
      setActionError(
        err instanceof ArastaApiError
          ? err.problem.detail
          : 'Talep yeniden açılamadı.'
      );
    } finally {
      setReplying(false);
    }
  };

  if (!isBackendMode) {
    return (
      <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-bold text-[var(--theme-text)]">
          Destek Taleplerim
        </h2>
        <div className="p-4 rounded-[8px] border border-[var(--theme-warning)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)]">
          Gerçek destek merkezi yalnızca oturum açılmış canlı API modunda çalışır. Lütfen hesabınızla giriş yapın.
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--theme-border)]">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
            Müşteri Destek Merkezi ({tickets.length})
          </h2>
          <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1">
            Sipariş, ödeme veya hesap konularında destek talebi oluşturun ve yanıtları takip edin.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void loadTickets()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Yenile</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)]"
          >
            <Plus className="w-4 h-4" />
            <span>Yeni Destek Talebi</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-[8px] border border-[var(--theme-danger)] bg-[var(--theme-background)] flex items-center justify-between gap-3 text-xs"
        >
          <span className="text-[var(--theme-danger)] font-semibold">{error}</span>
          <button
            type="button"
            onClick={() => void loadTickets()}
            className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] font-semibold text-[var(--theme-text)]"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-5 space-y-4"
        >
          <h3 className="text-base font-bold text-[var(--theme-text)]">
            Yeni Destek Talebi Oluştur
          </h3>
          {formError && (
            <p className="text-xs font-semibold text-[var(--theme-danger)]">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)]"
              >
                {SUPPORT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                Öncelik
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)]"
              >
                {SUPPORT_PRIORITIES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                İlgili Sipariş (Opsiyonel)
              </label>
              <select
                value={selectedSubOrderId}
                onChange={(e) => setSelectedSubOrderId(e.target.value)}
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)]"
              >
                <option value="">Sipariş seçilmedi</option>
                {orders.flatMap((ord) =>
                  ord.subOrders.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {ord.orderNumber} / {sub.subOrderNumber} — {sub.storeName}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                Konu *
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Örn: Teslimat tarihi hakkında bilgi"
                className="w-full px-3.5 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1.5">
                Açıklama *
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Yaşadığınız durumu veya sorunuzu kısaca açıklayın..."
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)]"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-60"
            >
              {submitting ? 'Gönderiliyor...' : 'Talebi Gönder'}
            </button>
          </div>
        </form>
      )}

      {loading && tickets.length === 0 ? (
        <div className="p-8 text-center text-sm text-[var(--theme-text-muted)]">
          Destek talepleri yükleniyor...
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-8 text-center">
          <LifeBuoy className="w-8 h-8 text-[var(--theme-accent)] mx-auto mb-3" />
          <p className="text-base font-bold text-[var(--theme-text)]">
            Henüz destek talebiniz bulunmuyor.
          </p>
          <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1.5 max-w-md mx-auto">
            Yukarıdaki &ldquo;Yeni Destek Talebi&rdquo; düğmesinden sipariş veya hesap desteği için talep oluşturabilirsiniz.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            {tickets.map((t) => {
              const isSelected = selectedTicket?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void handleSelectTicket(t.id)}
                  className={`w-full text-left p-4 rounded-[8px] border transition-colors ${
                    isSelected
                      ? 'border-[var(--theme-accent)] bg-[var(--theme-background)]'
                      : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--theme-accent)] tabular-nums">
                      {t.ticketNumber}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[8px] border border-[var(--theme-border)] text-[var(--theme-text)]">
                      {getStatusLabel(t.status)}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[var(--theme-text)] mt-1.5 line-clamp-1">
                    {t.subject}
                  </p>
                  <p className="text-[11px] text-[var(--theme-text-muted)] mt-1">
                    {t.category} · {new Date(t.updatedAtUtc).toLocaleDateString('tr-TR')}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-5 space-y-4">
            {selectedTicket ? (
              <>
                <div className="pb-3 border-b border-[var(--theme-border)] flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[var(--theme-accent)] tabular-nums">
                      {selectedTicket.ticketNumber} · {getStatusLabel(selectedTicket.status)}
                    </p>
                    <h3 className="text-base font-bold text-[var(--theme-text)] mt-1">
                      {selectedTicket.subject}
                    </h3>
                  </div>
                  {selectedTicket.subOrderId && (
                    <button
                      type="button"
                      onClick={() => onOpenFullOrders('orders')}
                      className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
                    >
                      Siparişlere Git
                    </button>
                  )}
                </div>

                {actionError && (
                  <div
                    role="alert"
                    className="p-3 rounded-[8px] border border-[var(--theme-danger)] bg-[var(--theme-surface)] text-xs text-[var(--theme-danger)] flex items-center gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{actionError}</span>
                  </div>
                )}

                <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                  {selectedTicket.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-[8px] border text-xs ${
                        m.senderRole === 'customer'
                          ? 'border-[var(--theme-border)] bg-[var(--theme-surface)] ml-4'
                          : 'border-[var(--theme-accent)] bg-[var(--theme-surface)] mr-4'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-[var(--theme-text)]">
                          {m.senderName} ({m.senderRole === 'customer' ? 'Siz' : 'Destek Ekibi'})
                        </span>
                        <span className="text-[11px] text-[var(--theme-text-muted)]">
                          {new Date(m.createdAtUtc).toLocaleString('tr-TR')}
                        </span>
                      </div>
                      <p className="text-[var(--theme-text)] leading-relaxed whitespace-pre-wrap">
                        {m.body}
                      </p>
                    </div>
                  ))}
                </div>

                {selectedTicket.status === 'Closed' ? (
                  <div className="p-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text-muted)]">
                    Bu destek talebi kalıcı olarak kapatılmıştır. Yeni bir sorunuz için yeni destek talebi açabilirsiniz.
                  </div>
                ) : selectedTicket.status === 'Resolved' ? (
                  <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-3">
                    <p className="text-xs text-[var(--theme-text)]">
                      Bu talep çözümlendi olarak işaretlendi. Sorununuz devam ediyorsa (14 gün içinde) talebi yeniden açabilirsiniz.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Yeniden açma notu (opsiyonel)"
                        className="flex-1 px-3 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleReopen()}
                        disabled={replying}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-60"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Talebi Yeniden Aç</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleReplySubmit} className="space-y-2">
                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Destek ekibine yanıtınızı yazın..."
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)]"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={replying || !replyText.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-60"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{replying ? 'Gönderiliyor...' : 'Yanıt Gönder'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </>
            ) : (
              <div className="p-6 text-center text-xs text-[var(--theme-text-muted)]">
                <MessageSquare className="w-6 h-6 mx-auto mb-2 text-[var(--theme-accent)]" />
                Detaylarını görmek için soldan bir destek talebi seçin.
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

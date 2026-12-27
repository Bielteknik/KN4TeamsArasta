import React, { useState, useEffect } from 'react';
import { Check, MessageSquareReply, Star, ShieldCheck } from 'lucide-react';
import { VendorReviewItem, VendorSettings } from '../../types/mall';

// ============================================================
// 1. DEĞERLENDİRMELER (REVIEWS & VENDOR REPLIES)
// ============================================================

interface VendorReviewsViewProps {
  reviews: VendorReviewItem[];
  onReplyReview: (reviewId: string, replyText: string) => void;
}

export const VendorReviewsView: React.FC<VendorReviewsViewProps> = ({
  reviews,
  onReplyReview,
}) => {
  const [filter, setFilter] = useState<'all' | 'unanswered' | '5star'>('all');
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});

  const filtered = reviews.filter((r) => {
    if (filter === 'unanswered') return !r.vendorReply;
    if (filter === '5star') return r.rating === 5;
    return true;
  });

  const avg =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : '5.0';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Müşteri Memnuniyeti
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            Değerlendirmeler
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5 tabular-nums">
            Ortalama {avg} / 5,0 · {reviews.length} değerlendirme ·{' '}
            {reviews.filter((r) => !r.vendorReply).length} yanıt bekliyor
          </p>
        </div>

        <div className="flex gap-1.5">
          {[
            { key: 'all' as const, label: 'Tümü' },
            { key: 'unanswered' as const, label: 'Yanıt Bekleyen' },
            { key: '5star' as const, label: '5 Yıldız' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`px-3 py-1.5 rounded-[6px] text-xs font-semibold border ${
                filter === t.key
                  ? 'bg-[#20201F] text-[#F5F0E8] border-[#20201F]'
                  : 'bg-[#FFFDF9] text-[#34312C] border-[#D5C6AE]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-10 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] text-center text-sm text-[#34312C]/75">
          Bu filtrede değerlendirme bulunmuyor.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((rev) => {
            const draft = draftReplies[rev.id] ?? '';
            return (
              <article
                key={rev.id}
                className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#20201F]">
                        {rev.author}
                      </span>
                      <span className="text-xs text-[#34312C]/70">
                        · {rev.city} · {rev.date}
                      </span>
                    </div>
                    <p className="text-xs text-[#A58B68] font-medium mt-0.5">
                      {rev.productTitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`w-3.5 h-3.5 ${
                          idx < rev.rating
                            ? 'text-[#A58B68] fill-[#A58B68]'
                            : 'text-[#D5C6AE]'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <p className="text-sm text-[#20201F] leading-relaxed">
                  “{rev.comment}”
                </p>

                {rev.vendorReply ? (
                  <div className="p-3.5 rounded-[6px] bg-[#F5F0E8]/80 border border-[#D5C6AE]">
                    <p className="text-[11px] font-semibold text-[#A58B68] flex items-center gap-1.5">
                      <MessageSquareReply className="w-3.5 h-3.5" />
                      <span>Üretici Yanıtınız · {rev.vendorReplyDate || '21 Aralık 2026'}</span>
                    </p>
                    <p className="text-xs text-[#20201F] mt-1">{rev.vendorReply}</p>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) =>
                        setDraftReplies((prev) => ({
                          ...prev,
                          [rev.id]: e.target.value,
                        }))
                      }
                      placeholder="Müşterinize teşekkür ve bakım notu içeren yanıt yazın..."
                      className="flex-1 px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!draft.trim()) return;
                        onReplyReview(rev.id, draft.trim());
                        setDraftReplies((prev) => ({ ...prev, [rev.id]: '' }));
                      }}
                      className="px-4 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C] whitespace-nowrap"
                    >
                      Yanıtı Yayınla
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ============================================================
// 2. AYARLAR (VENDOR WORKSPACE SETTINGS)
// ============================================================

interface VendorSettingsViewProps {
  settings: VendorSettings;
  onSaveSettings: (next: VendorSettings) => void;
}

export const VendorSettingsView: React.FC<VendorSettingsViewProps> = ({
  settings,
  onSaveSettings,
}) => {
  const [draft, setDraft] = useState<VendorSettings>(settings);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Atölye Tercihleri
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            Ayarlar
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Üretim kapasitesi, kargo eşikleri, tatil modu ve bildirim tercihlerinizi yönetin.
          </p>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C]"
        >
          <Check className="w-4 h-4" />
          <span>Ayarları Kaydet</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Capacity & Shipping */}
        <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
          <h2 className="font-editorial text-lg font-semibold text-[#20201F] pb-2 border-b border-[#D5C6AE]/70">
            Üretim Kapasitesi ve Kargo Kuralları
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#34312C] mb-1">
                Günlük Kapasite (İş Birimi)
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={draft.dailyProductionCapacity}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    dailyProductionCapacity: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#34312C] mb-1">
                Ücretsiz Kargo Alt Limiti (₺)
              </label>
              <input
                type="number"
                min={0}
                value={draft.freeShippingThreshold}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    freeShippingThreshold: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#34312C] mb-1">
              Varsayılan Anlaşmalı Kargo Firması
            </label>
            <input
              type="text"
              value={draft.defaultCarrier}
              onChange={(e) => setDraft({ ...draft, defaultCarrier: e.target.value })}
              className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-[6px] bg-[#F5F0E8]/60 border border-[#D5C6AE] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.vacationMode}
              onChange={(e) => setDraft({ ...draft, vacationMode: e.target.checked })}
              className="mt-0.5 accent-[#20201F]"
            />
            <div>
              <span className="text-xs font-semibold text-[#20201F] block">
                Atölye Tatil / Sipariş Duraklatma Modu
              </span>
              <span className="text-[11px] text-[#34312C]/75">
                Yoğun dönemlerde yeni özel sipariş alımını geçici olarak duraklatır.
              </span>
            </div>
          </label>
        </section>

        {/* Notifications & Payout Account Preview */}
        <div className="space-y-5">
          <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
            <h2 className="font-editorial text-lg font-semibold text-[#20201F] pb-2 border-b border-[#D5C6AE]/70">
              Bildirim Tercihleri
            </h2>
            {[
              { key: 'notifyNewOrder' as const, label: 'Yeni sipariş geldiğinde anlık uyarı' },
              { key: 'notifyCustomQuote' as const, label: 'Düğün / toplu özel teklif talepleri' },
              { key: 'notifyCustomerMessage' as const, label: 'Sipariş bağlantılı yeni müşteri mesajı' },
              { key: 'notifyOverdueTask' as const, label: 'Üretim takvimi gecikme hatırlatmaları' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 py-1.5 text-xs text-[#20201F] cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={draft[item.key]}
                  onChange={(e) =>
                    setDraft({ ...draft, [item.key]: e.target.checked })
                  }
                  className="accent-[#20201F]"
                />
              </label>
            ))}
          </section>

          <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-2.5">
            <div className="flex items-center justify-between pb-2 border-b border-[#D5C6AE]/70">
              <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
                Hakediş Hesap Özeti
              </h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A58B68]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Demo Kayıt</span>
              </span>
            </div>
            <p className="text-xs text-[#20201F] font-semibold">
              {draft.payoutAccountHolder}
            </p>
            <p className="text-xs text-[#34312C]/80">{draft.payoutBankName}</p>
            <p className="tabular-nums text-xs font-mono text-[#34312C] px-2.5 py-1.5 rounded-[4px] bg-[#F5F0E8] border border-[#D5C6AE] inline-block">
              {draft.payoutIbanMasked}
            </p>
            <p className="text-[11px] text-[#34312C]/70">
              Prototip modunda gerçek banka veya kart bilgisi toplanmaz; ödeme entegrasyonu sonraki aşamada etkinleştirilecektir.
            </p>
          </section>
        </div>
      </div>
    </form>
  );
};

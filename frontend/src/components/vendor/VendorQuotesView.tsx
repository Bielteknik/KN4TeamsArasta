import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Check,
  Send,
  ShoppingBag,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react';
import { BulkQuoteRequest, BulkQuoteStatus } from '../../types/mall';
import { getQuoteStatusBadgeClasses } from './vendorUiHelpers';
import { MediaFrame } from '../MediaFrame';

interface VendorQuotesViewProps {
  quotes: BulkQuoteRequest[];
  onUpdateQuote: (quoteId: string, patch: Partial<BulkQuoteRequest>) => void;
  onConvertQuoteToOrder: (quote: BulkQuoteRequest) => void;
}

export const VendorQuotesView: React.FC<VendorQuotesViewProps> = ({
  quotes,
  onUpdateQuote,
  onConvertQuoteToOrder,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(quotes[0]?.id || null);
  const activeQuote = quotes.find((q) => q.id === selectedId) || quotes[0] || null;

  const [unitPriceDraft, setUnitPriceDraft] = useState('');
  const [prepDaysDraft, setPrepDaysDraft] = useState('10');
  const [quoteNoteDraft, setQuoteNoteDraft] = useState('');

  useEffect(() => {
    if (activeQuote) {
      setUnitPriceDraft(
        String(activeQuote.quotedUnitPrice ?? activeQuote.estimatedUnitPrice)
      );
      setPrepDaysDraft(String(activeQuote.quotedPrepDays ?? 10));
      setQuoteNoteDraft(activeQuote.vendorQuoteNote || '');
    }
  }, [activeQuote?.id]);

  const numericUnit = Math.max(1, Number(unitPriceDraft) || 0);
  const computedTotal = activeQuote ? numericUnit * activeQuote.packQty : 0;

  const handleSendQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuote) return;
    onUpdateQuote(activeQuote.id, {
      quotedUnitPrice: numericUnit,
      quotedTotal: computedTotal,
      quotedPrepDays: Math.max(1, Number(prepDaysDraft) || 10),
      vendorQuoteNote: quoteNoteDraft.trim() || undefined,
      status: 'Fiyat teklifi gönderildi',
    });
  };

  const handleSetStatus = (status: BulkQuoteStatus) => {
    if (!activeQuote) return;
    onUpdateQuote(activeQuote.id, { status });
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-[#D5C6AE]">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
          Düğün, Nişan, Kına, Bebek Mevlidi &amp; Toplu Üretim
        </p>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
          Özel Sipariş Talepleri
        </h1>
        <p className="text-xs text-[#34312C]/80 mt-0.5">
          Müşteri taleplerini ve referans fotoğraflarını inceleyin, fiyat teklifi gönderin ve onaylanan talepleri tek tıkla siparişe dönüştürün.
        </p>
      </div>

      {quotes.length === 0 ? (
        <div className="p-10 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] text-center text-sm text-[#34312C]/75">
          Bu mağaza için henüz özel veya toplu sipariş talebi bulunmuyor.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Quote List */}
          <div className="xl:col-span-5 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] divide-y divide-[#D5C6AE]/70 overflow-hidden">
            {quotes.map((q) => {
              const selected = activeQuote?.id === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedId(q.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    selected
                      ? 'bg-[#F5F0E8] ring-1 ring-inset ring-[#A58B68]'
                      : 'hover:bg-[#F5F0E8]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="tabular-nums text-xs font-semibold text-[#20201F]">
                        {q.requestNumber}
                      </span>
                      {q.eventType && (
                        <span className="ml-2 text-[11px] font-semibold text-[#A58B68]">
                          · {q.eventType}
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-[4px] border text-[10px] font-semibold whitespace-nowrap ${getQuoteStatusBadgeClasses(
                        q.status
                      )}`}
                    >
                      {q.status}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#20201F] mt-1 line-clamp-1">
                    {q.productTitle}
                  </p>
                  <div className="flex items-center justify-between text-xs text-[#34312C]/80 mt-1.5">
                    <span>
                      {q.customerName} · <strong className="tabular-nums">{q.packQty} adet</strong>
                    </span>
                    <span className="tabular-nums font-semibold text-[#20201F]">
                      {(q.quotedTotal ?? q.estimatedTotal).toLocaleString('tr-TR')} ₺
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Quote Detail & Action Desk */}
          {activeQuote && (
            <div className="xl:col-span-7 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#D5C6AE]/80">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular-nums font-editorial text-xl font-semibold text-[#20201F]">
                      {activeQuote.requestNumber}
                    </span>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-[4px] border text-[11px] font-semibold ${getQuoteStatusBadgeClasses(
                        activeQuote.status
                      )}`}
                    >
                      {activeQuote.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#34312C]/75 mt-1">
                    {activeQuote.productTitle} · Talep Tarihi: {activeQuote.createdAt}
                  </p>
                </div>

                {activeQuote.convertedOrderNumber && (
                  <span className="tabular-nums px-3 py-1.5 rounded-[6px] bg-[#16A34A]/10 text-[#15803D] border border-[#16A34A]/30 text-xs font-semibold">
                    Sipariş: {activeQuote.convertedOrderNumber}
                  </span>
                )}
              </div>

              {/* Customer & Event Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-[6px] bg-[#F5F0E8]/60 border border-[#D5C6AE]/70 space-y-1">
                  <p className="text-[10px] uppercase tracking-[0.1em] text-[#A58B68] font-semibold">
                    Müşteri ve İletişim
                  </p>
                  <p className="font-semibold text-[#20201F] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#A58B68]" />
                    <span>{activeQuote.customerName}</span>
                  </p>
                  <p className="tabular-nums text-[#34312C]">{activeQuote.customerContact}</p>
                  <p className="text-[#34312C]">
                    Adet: <strong className="tabular-nums">{activeQuote.packQty} adet</strong>
                    {activeQuote.selectedColor ? ` · ${activeQuote.selectedColor}` : ''}
                  </p>
                </div>

                <div className="p-3.5 rounded-[6px] bg-[#F5F0E8]/60 border border-[#D5C6AE]/70 space-y-1">
                  <p className="text-[10px] uppercase tracking-[0.1em] text-[#A58B68] font-semibold">
                    Etkinlik ve Teslimat Detayları
                  </p>
                  <p className="text-[#20201F] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#A58B68]" />
                    <span>
                      Etkinlik: <strong>{activeQuote.eventDate || 'Belirtilmedi'}</strong>
                    </span>
                  </p>
                  <p className="tabular-nums text-[#34312C]">
                    İstenen Teslim: <strong>{activeQuote.requestedDeliveryDate || 'Esnek'}</strong>
                  </p>
                  {activeQuote.customName && (
                    <p className="text-[#20201F] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#A58B68]" />
                      <span>Kişiselleştirme: {activeQuote.customName}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Special Note */}
              {activeQuote.specialNote && (
                <div className="p-3.5 rounded-[6px] bg-[#A58B68]/10 border border-[#A58B68]/30 text-xs text-[#20201F]">
                  <span className="font-semibold">Müşteri Talebi: </span>
                  <span>{activeQuote.specialNote}</span>
                </div>
              )}

              {/* Reference Photos */}
              <div>
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#34312C]/75 font-semibold mb-2">
                  Referans Fotoğrafları
                </p>
                <div className="flex flex-wrap gap-3">
                  {(activeQuote.referencePhotos?.length
                    ? activeQuote.referencePhotos
                    : [activeQuote.productImage]
                  ).map((img, i) => (
                    <MediaFrame
                      key={`${img}-${i}`}
                      src={img}
                      alt={`Referans ${i + 1}`}
                      className="w-24 h-24 rounded-[6px] border border-[#D5C6AE]"
                    />
                  ))}
                </div>
              </div>

              {/* Vendor Quote Builder Form */}
              <form
                onSubmit={handleSendQuote}
                className="p-4 rounded-[6px] bg-[#F5F0E8]/70 border border-[#D5C6AE] space-y-3"
              >
                <p className="text-[11px] uppercase tracking-[0.1em] text-[#20201F] font-semibold">
                  Üretici Fiyat Teklifi ve Üretim Süresi
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
                      Birim Teklif Fiyatı (₺)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={unitPriceDraft}
                      onChange={(e) => setUnitPriceDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs tabular-nums font-semibold text-[#20201F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
                      Toplam Teklif ({activeQuote.packQty} Adet)
                    </label>
                    <div className="px-3 py-2 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs tabular-nums font-semibold text-[#15803D]">
                      {computedTotal.toLocaleString('tr-TR')} ₺
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
                      Üretim Süresi (İş Günü)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={prepDaysDraft}
                      onChange={(e) => setPrepDaysDraft(e.target.value)}
                      className="w-full px-3 py-2 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs tabular-nums text-[#20201F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
                    Müşteriye Teklif Notu
                  </label>
                  <textarea
                    rows={2}
                    value={quoteNoteDraft}
                    onChange={(e) => setQuoteNoteDraft(e.target.value)}
                    placeholder="Kurdele, etiket, ön numune ve kargo detaylarını yazın..."
                    className="w-full px-3 py-2 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs text-[#20201F]"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={activeQuote.status === 'Siparişe dönüştürüldü'}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C] disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Fiyat Teklifi Gönder</span>
                    </button>

                    {activeQuote.status !== 'Siparişe dönüştürüldü' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSetStatus('Kabul edildi')}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-[6px] border border-[#16A34A]/50 bg-[#16A34A]/10 text-[#15803D] text-xs font-semibold hover:bg-[#16A34A]/20"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Kabul Et</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetStatus('Reddedildi')}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-[6px] border border-[#DC2626]/40 text-[#B91C1C] text-xs font-semibold hover:bg-[#DC2626]/10"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reddet</span>
                        </button>
                      </>
                    )}
                  </div>

                  {activeQuote.status !== 'Siparişe dönüştürüldü' && (
                    <button
                      type="button"
                      onClick={() => onConvertQuoteToOrder(activeQuote)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-[#A58B68] text-[#F5F0E8] text-xs font-semibold hover:bg-[#8E7554]"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Siparişe Dönüştür</span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

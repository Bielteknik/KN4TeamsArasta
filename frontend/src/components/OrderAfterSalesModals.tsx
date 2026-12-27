import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Info,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  AfterSalesAttachment,
  MasterOrder,
  Product,
} from '../types/mall';
import {
  canCustomerCancelSubOrder,
  canCustomerReturnSubOrder,
  estimateCancellationImpact,
  estimatePartialReturnImpact,
  formatKurusTRY,
  getOrderItemQuantityBreakdown,
} from '../utils/commerce';
import { MediaFrame } from './MediaFrame';

export const CANCEL_ORDER_REASONS = [
  'Teslimat planım değişti',
  'Ürün rengi veya ölçüsünü değiştirmek istiyorum',
  'Üretim veya teslimat süresi planıma uymuyor',
  'Siparişi yanlışlıkla oluşturdum',
  'Diğer',
];

export const RETURN_ORDER_REASONS = [
  'Ürün hasarlı geldi.',
  'Ürün açıklamayla uyuşmuyor.',
  'Yanlış ürün gönderildi.',
  'Ürün beklentimi karşılamadı.',
  'Diğer.',
];

interface CancelOrderModalProps {
  order: MasterOrder;
  initialSubOrderId?: string;
  onClose: () => void;
  onConfirmCancel: (
    masterOrderId: string,
    subOrderIds: string[],
    reason: string,
    explanation: string
  ) => void;
}

export const CancelOrderModal: React.FC<CancelOrderModalProps> = ({
  order,
  initialSubOrderId,
  onClose,
  onConfirmCancel,
}) => {
  const eligibilityBySub = useMemo(() => {
    const map = new Map<
      string,
      ReturnType<typeof canCustomerCancelSubOrder>
    >();
    order.subOrders.forEach((sub) => {
      map.set(sub.id, canCustomerCancelSubOrder(order, sub));
    });
    return map;
  }, [order]);

  const cancellableSubIds = useMemo(
    () =>
      order.subOrders
        .filter((s) => eligibilityBySub.get(s.id)?.allowed)
        .map((s) => s.id),
    [order.subOrders, eligibilityBySub]
  );

  const [selectedSubIds, setSelectedSubIds] = useState<string[]>(() => {
    if (initialSubOrderId && cancellableSubIds.includes(initialSubOrderId)) {
      return [initialSubOrderId];
    }
    return cancellableSubIds.length > 0 ? [cancellableSubIds[0]] : [];
  });
  const [reason, setReason] = useState(CANCEL_ORDER_REASONS[0]);
  const [explanation, setExplanation] = useState('');
  const [previewStep, setPreviewStep] = useState(false);

  const impact = useMemo(
    () => estimateCancellationImpact(order, selectedSubIds),
    [order, selectedSubIds]
  );

  const toggleSubOrder = (subId: string) => {
    setSelectedSubIds((prev) =>
      prev.includes(subId) ? prev.filter((id) => id !== subId) : [...prev, subId]
    );
  };

  const selectAllCancellable = () => {
    setSelectedSubIds(cancellableSubIds);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--theme-scrim)] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sipariş İptal Talebi"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--theme-border)] pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
              {previewStep ? 'Adım 2 / 2 · İptal Önizlemesi' : 'Adım 1 / 2 · Seçim & Gerekçe'}
            </p>
            <h3 className="font-editorial text-2xl font-semibold text-[var(--theme-text)] mt-0.5">
              Sipariş İptal Talebi · {order.orderNumber}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-2 rounded-[8px] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!previewStep ? (
          <div className="space-y-5">
            {/* Sub-order selection */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--theme-text)]">
                  İptal Edilecek Üretici Alt Siparişini Seçin
                </span>
                {cancellableSubIds.length > 1 && (
                  <button
                    type="button"
                    onClick={selectAllCancellable}
                    className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
                  >
                    Uygun Tüm Alt Siparişleri Seç ({cancellableSubIds.length})
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {order.subOrders.map((sub) => {
                  const elig = eligibilityBySub.get(sub.id)!;
                  const checked = selectedSubIds.includes(sub.id);
                  return (
                    <label
                      key={sub.id}
                      className={`flex items-start gap-3 p-3.5 rounded-[8px] border text-xs transition-colors ${
                        elig.allowed
                          ? checked
                            ? 'border-[var(--theme-primary)] bg-[var(--theme-surface-muted)] cursor-pointer'
                            : 'border-[var(--theme-border)] bg-[var(--theme-surface)] cursor-pointer'
                          : 'border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/60 opacity-75 cursor-not-allowed'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!elig.allowed}
                        checked={checked}
                        onChange={() => elig.allowed && toggleSubOrder(sub.id)}
                        className="mt-0.5"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--theme-text)]">
                            {sub.storeName} · {sub.subOrderNumber}
                          </span>
                          <span className="tabular-nums font-semibold text-[var(--theme-text)]">
                            {formatKurusTRY(sub.financials.adjustedPayableTotalKurus)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                          Durum: <strong className="text-[var(--theme-text)]">{sub.status}</strong> ·{' '}
                          {sub.items
                            .map((i) => `${i.quantity}× ${i.productTitle}`)
                            .join(', ')}
                        </p>
                        {!elig.allowed && elig.reasonIfBlocked && (
                          <p className="text-[11px] text-[var(--theme-danger)] mt-1">
                            {elig.reasonIfBlocked}
                          </p>
                        )}
                        {elig.allowed && elig.mode === 'request' && (
                          <p className="text-[11px] text-[var(--theme-warning)] mt-1">
                            Üretim/paketleme başladığı için talep üretici onayına gönderilir.
                          </p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Reason */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-[var(--theme-text)] block">
                İptal Nedeni
              </span>
              <div className="space-y-1.5">
                {CANCEL_ORDER_REASONS.map((itemReason) => (
                  <label
                    key={itemReason}
                    className="flex items-center gap-2.5 p-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs text-[var(--theme-text)] cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="cancelOrderReason"
                      checked={reason === itemReason}
                      onChange={() => setReason(itemReason)}
                    />
                    <span>{itemReason}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Explanation */}
            <label className="block text-xs">
              <span className="font-semibold text-[var(--theme-text)] block mb-1">
                Açıklama (İsteğe Bağlı)
              </span>
              <textarea
                rows={3}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Üreticiye iletmek istediğiniz ek notu yazabilirsiniz..."
                className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--theme-border)]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text-muted)]"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={impact.selectedSubOrders.length === 0}
                onClick={() => setPreviewStep(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-45"
              >
                <span>İptal Önizlemesine Geç</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] space-y-2.5">
              <p className="font-semibold text-[var(--theme-text)] text-sm">
                İptal Edilecek Alt Sipariş Özeti
              </p>
              <ul className="space-y-1.5">
                {impact.selectedSubOrders.map((sub) => {
                  const elig = eligibilityBySub.get(sub.id)!;
                  return (
                    <li
                      key={sub.id}
                      className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[var(--theme-border)] last:border-b-0 last:pb-0"
                    >
                      <div>
                        <span className="font-semibold text-[var(--theme-text)]">
                          {sub.storeName}
                        </span>{' '}
                        <span className="text-[var(--theme-text-muted)]">
                          ({sub.subOrderNumber}) ·{' '}
                          {elig.mode === 'immediate'
                            ? 'Doğrudan İptal Edilir'
                            : 'Üretici İncelemesine Gönderilir'}
                        </span>
                      </div>
                      <strong className="tabular-nums text-[var(--theme-text)]">
                        {formatKurusTRY(sub.financials.adjustedPayableTotalKurus)}
                      </strong>
                    </li>
                  );
                })}
              </ul>

              <div className="pt-2 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
                <span className="text-[var(--theme-text-muted)]">
                  Etkilenen Tahmini Tutar (Kargo dahil:{' '}
                  {formatKurusTRY(impact.shippingIncludedKurus)})
                </span>
                <strong className="tabular-nums text-base text-[var(--theme-text)]">
                  {formatKurusTRY(impact.estimatedRefundKurus)}
                </strong>
              </div>
            </div>

            <div className="p-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] space-y-1.5 text-[var(--theme-text-muted)]">
              <p>
                <strong className="text-[var(--theme-text)]">Seçilen Neden:</strong> {reason}
              </p>
              {explanation.trim() && (
                <p>
                  <strong className="text-[var(--theme-text)]">Açıklamanız:</strong>{' '}
                  {explanation.trim()}
                </p>
              )}
              {impact.untouchedStoreCount > 0 && (
                <p className="text-[var(--theme-success)] font-medium">
                  Diğer {impact.untouchedStoreCount} üreticinin alt siparişi bu iptalden etkilenmeden normal akışında devam edecektir.
                </p>
              )}
              {impact.hasVendorReviewRequired && (
                <p className="text-[var(--theme-warning)] font-medium">
                  Not: Üretimi veya paketlemesi başlamış alt siparişlerde iptal talebi “Üretici İnceliyor” olarak açılır ve üretici onayı gerektirir.
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-[var(--theme-border)]">
              <button
                type="button"
                onClick={() => setPreviewStep(false)}
                className="inline-flex items-center gap-1 px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text)]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Geri Dön
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirmCancel(
                    order.id,
                    impact.selectedSubOrders.map((s) => s.id),
                    reason,
                    explanation
                  );
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[8px] bg-[var(--theme-danger)] text-white text-xs font-semibold hover:opacity-95"
              >
                <XCircle className="w-3.5 h-3.5" />
                İptal Talebini Onayla
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface ReturnOrderWizardModalProps {
  order: MasterOrder;
  allProducts: Product[];
  initialSubOrderId?: string;
  initialItemId?: string;
  onClose: () => void;
  onSubmitReturn: (params: {
    masterOrderId: string;
    subOrderId: string;
    selections: Array<{ orderItemId: string; quantity: number }>;
    reason: string;
    explanation: string;
    attachments: AfterSalesAttachment[];
  }) => void;
}

export const ReturnOrderWizardModal: React.FC<ReturnOrderWizardModalProps> = ({
  order,
  allProducts,
  initialSubOrderId,
  initialItemId,
  onClose,
  onSubmitReturn,
}) => {
  const returnableSubs = useMemo(
    () =>
      order.subOrders.filter((sub) => canCustomerReturnSubOrder(order, sub).allowed),
    [order]
  );

  const [selectedSubId, setSelectedSubId] = useState<string>(() => {
    if (initialSubOrderId && returnableSubs.some((s) => s.id === initialSubOrderId)) {
      return initialSubOrderId;
    }
    return returnableSubs[0]?.id ?? '';
  });

  const activeSub = useMemo(
    () => returnableSubs.find((s) => s.id === selectedSubId) ?? null,
    [returnableSubs, selectedSubId]
  );

  const [qtyMap, setQtyMap] = useState<Record<string, number>>(() => {
    const sub =
      returnableSubs.find((s) => s.id === initialSubOrderId) ?? returnableSubs[0];
    if (!sub) return {};
    const next: Record<string, number> = {};
    sub.items.forEach((item, idx) => {
      const { activeQty } = getOrderItemQuantityBreakdown(item);
      if (activeQty <= 0) return;
      if (initialItemId) {
        next[item.id] = item.id === initialItemId ? 1 : 0;
      } else {
        next[item.id] = idx === 0 ? 1 : 0;
      }
    });
    return next;
  });

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [reason, setReason] = useState(RETURN_ORDER_REASONS[0]);
  const [explanation, setExplanation] = useState('');
  const [attachments, setAttachments] = useState<AfterSalesAttachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);

  const handleSelectSubOrder = (subId: string) => {
    setSelectedSubId(subId);
    const sub = returnableSubs.find((s) => s.id === subId);
    const next: Record<string, number> = {};
    sub?.items.forEach((item, idx) => {
      const { activeQty } = getOrderItemQuantityBreakdown(item);
      if (activeQty > 0) {
        next[item.id] = idx === 0 ? 1 : 0;
      }
    });
    setQtyMap(next);
  };

  const selections = useMemo(() => {
    if (!activeSub) return [];
    return activeSub.items
      .map((item) => ({
        orderItemId: item.id,
        quantity: qtyMap[item.id] ?? 0,
      }))
      .filter((s) => s.quantity > 0);
  }, [activeSub, qtyMap]);

  const impact = useMemo(
    () => estimatePartialReturnImpact(order, selectedSubId, selections),
    [order, selectedSubId, selections]
  );

  const relevantPolicies = useMemo(() => {
    if (!activeSub) return [];
    const seen = new Set<string>();
    const policies: Array<{ title: string; policy: string }> = [];
    for (const sel of selections) {
      const orderItem = activeSub.items.find((i) => i.id === sel.orderItemId);
      if (!orderItem) continue;
      const catalogProd = allProducts.find((p) => p.id === orderItem.productId);
      const policy =
        catalogProd?.returnPolicy ||
        'Standart ürünlerde yasal cayma süresi kapsamında iade koşulları geçerlidir. Kişiye özel veya siparişe göre özelleştirilen el emeği ürünlerde iade/değişim koşulları üretim durumuna göre üretici mağaza politikasına tabidir.';
      if (!seen.has(policy)) {
        seen.add(policy);
        policies.push({ title: orderItem.productTitle, policy });
      }
    }
    return policies;
  }, [activeSub, selections, allProducts]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 3 - attachments.length);
    const picked = files.slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setFileError('En fazla 3 adet destekleyici görsel ekleyebilirsiniz.');
    }

    picked.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        setFileError('Yalnızca görsel dosyaları (JPG, PNG, WEBP) eklenebilir.');
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        setFileError('Her görsel en fazla 3 MB boyutunda olmalıdır.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments((prev) => [
            ...prev.slice(0, 2),
            {
              id: `att-${Date.now()}-${Math.floor(Math.random() * 999)}`,
              name: file.name,
              dataUrl: reader.result as string,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (returnableSubs.length === 0) {
    return (
      <div
        className="fixed inset-0 z-50 bg-[var(--theme-scrim)] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="İade Bilgilendirmesi"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <h3 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
            İadeye Uygun Alt Sipariş Bulunamadı
          </h3>
          <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
            İade talebi yalnızca teslim edilmiş ve aktif ürün adedi bulunan üretici alt siparişleri için başlatılabilir.
          </p>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold"
            >
              Tamam
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--theme-scrim)] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="İade ve Değişim Talebi"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--theme-border)] pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
              Adım {step} / 3 ·{' '}
              {step === 1
                ? 'Üretici, Ürün & Miktar Seçimi'
                : step === 2
                  ? 'İade Nedeni & Görsel Eki'
                  : 'İade Talebi Özeti & Gönderim'}
            </p>
            <h3 className="font-editorial text-2xl font-semibold text-[var(--theme-text)] mt-0.5">
              İade Talebi Oluştur · {order.orderNumber}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-2 rounded-[8px] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2 text-[11px]">
          {[
            { num: 1, label: '1. Alt Sipariş & Ürünler' },
            { num: 2, label: '2. Neden & Fotoğraf' },
            { num: 3, label: '3. Özet & Gönder' },
          ].map((item) => (
            <div
              key={item.num}
              className={`px-3 py-2 rounded-[8px] border font-semibold ${
                step === item.num
                  ? 'border-[var(--theme-primary)] bg-[var(--theme-surface-muted)] text-[var(--theme-text)]'
                  : step > item.num
                    ? 'border-[var(--theme-border)] bg-[var(--theme-background)] text-[var(--theme-accent)]'
                    : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
              }`}
            >
              {item.label}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-5">
            {/* Step 1.1 Select Vendor Sub-Order */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-[var(--theme-text)] block">
                1. İade Edilecek Üretici Alt Siparişini Seçin
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {returnableSubs.map((sub) => {
                  const selected = sub.id === selectedSubId;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => handleSelectSubOrder(sub.id)}
                      className={`text-left p-3.5 rounded-[8px] border transition-colors text-xs ${
                        selected
                          ? 'border-[var(--theme-primary)] bg-[var(--theme-surface-muted)]'
                          : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]'
                      }`}
                    >
                      <p className="font-semibold text-[var(--theme-text)]">
                        {sub.storeName}
                      </p>
                      <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5 tabular-nums">
                        {sub.subOrderNumber} · {sub.status}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 1.2 & 1.3 Select Items & Quantities */}
            {activeSub && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--theme-text)]">
                    2. İade Edilecek Ürün(ler) ve Miktarları Seçin
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next: Record<string, number> = {};
                      activeSub.items.forEach((it) => {
                        const { activeQty } = getOrderItemQuantityBreakdown(it);
                        if (activeQty > 0) next[it.id] = activeQty;
                      });
                      setQtyMap(next);
                    }}
                    className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
                  >
                    Alt Siparişteki Tüm Aktif Ürünleri Seç
                  </button>
                </div>

                <div className="divide-y divide-[var(--theme-border)] rounded-[8px] border border-[var(--theme-border)]">
                  {activeSub.items.map((item) => {
                    const qtyInfo = getOrderItemQuantityBreakdown(item);
                    const selectedQty = qtyMap[item.id] ?? 0;
                    const isChecked = selectedQty > 0;
                    const canPick = qtyInfo.activeQty > 0;

                    return (
                      <div
                        key={item.id}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <input
                            type="checkbox"
                            disabled={!canPick}
                            checked={isChecked}
                            onChange={() => {
                              if (!canPick) return;
                              setQtyMap((prev) => ({
                                ...prev,
                                [item.id]: isChecked ? 0 : 1,
                              }));
                            }}
                            className="mt-1"
                          />
                          <MediaFrame
                            src={item.productImage}
                            alt={item.productTitle}
                            className="w-12 h-12 rounded-[6px] border border-[var(--theme-border)] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--theme-text)]">
                              {item.productTitle}
                            </p>
                            <p className="text-[11px] text-[var(--theme-text-muted)]">
                              Birim: {formatKurusTRY(item.unitPriceKurus)} · Aktif Adet:{' '}
                              <strong className="text-[var(--theme-text)]">
                                {qtyInfo.activeQty} / {qtyInfo.totalQty}
                              </strong>
                            </p>
                            {qtyInfo.returnedQty > 0 && (
                              <p className="text-[11px] text-[var(--theme-warning)]">
                                Daha önce {qtyInfo.returnedQty} adet için iade talebi oluşturuldu.
                              </p>
                            )}
                          </div>
                        </div>

                        {canPick && (
                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <span className="text-[11px] text-[var(--theme-text-muted)]">
                              İade Adedi:
                            </span>
                            <div className="inline-flex items-center rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]">
                              <button
                                type="button"
                                disabled={selectedQty <= 0}
                                onClick={() =>
                                  setQtyMap((prev) => ({
                                    ...prev,
                                    [item.id]: Math.max(0, selectedQty - 1),
                                  }))
                                }
                                aria-label="İade adedini azalt"
                                className="p-2 disabled:opacity-40"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="tabular-nums px-2.5 font-semibold text-[var(--theme-text)]">
                                {selectedQty}
                              </span>
                              <button
                                type="button"
                                disabled={selectedQty >= qtyInfo.activeQty}
                                onClick={() =>
                                  setQtyMap((prev) => ({
                                    ...prev,
                                    [item.id]: Math.min(qtyInfo.activeQty, selectedQty + 1),
                                  }))
                                }
                                aria-label="İade adedini artır"
                                className="p-2 disabled:opacity-40"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--theme-border)] text-xs">
              <div className="text-[var(--theme-text-muted)]">
                Tahmini Ürün İade Tutarı:{' '}
                <strong className="tabular-nums text-[var(--theme-text)]">
                  {formatKurusTRY(impact.estimatedProductRefundKurus)}
                </strong>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] font-medium text-[var(--theme-text-muted)]"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  disabled={impact.itemEstimates.length === 0}
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold hover:bg-[var(--theme-primary-hover)] disabled:opacity-45"
                >
                  <span>Devam Et</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5 text-xs">
            <div className="space-y-2">
              <span className="font-semibold text-[var(--theme-text)] block">
                3. İade Nedenini Seçin
              </span>
              <div className="space-y-1.5">
                {RETURN_ORDER_REASONS.map((r) => (
                  <label
                    key={r}
                    className="flex items-center gap-2.5 p-2.5 rounded-[8px] border border-[var(--theme-border)] text-[var(--theme-text)] cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="returnOrderReason"
                      checked={reason === r}
                      onChange={() => setReason(r)}
                    />
                    <span>{r}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="font-semibold text-[var(--theme-text)] block mb-1">
                4. Açıklama
              </span>
              <textarea
                rows={3}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Üründeki sorunu, ambalaj durumunu veya değişim/iade beklentinizi kısaca açıklayın..."
                className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]"
              />
            </label>

            {/* Photo Upload (Optional Client-Side Preview) */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--theme-text)]">
                  5. Fotoğraf Ekle (İsteğe Bağlı · En fazla 3 görsel)
                </span>
                <span className="text-[11px] text-[var(--theme-text-muted)]">
                  Yerel tarayıcı önizlemesi
                </span>
              </div>

              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] border border-dashed border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-[var(--theme-text)] font-medium cursor-pointer hover:border-[var(--theme-accent)]">
                <Camera className="w-4 h-4 text-[var(--theme-accent)]" />
                <span>Fotoğraf Seç</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              {fileError && (
                <p className="text-[11px] text-[var(--theme-danger)] flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {fileError}
                </p>
              )}

              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="relative w-20 h-20 rounded-[8px] border border-[var(--theme-border)] overflow-hidden"
                    >
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                        }
                        aria-label="Görseli kaldır"
                        className="absolute top-1 right-1 p-1 rounded-[4px] bg-[var(--theme-surface)] text-[var(--theme-danger)] border border-[var(--theme-border)]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Real Product Return Policy */}
            {relevantPolicies.length > 0 && (
              <div className="p-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] space-y-1.5">
                <p className="font-semibold text-[var(--theme-text)] flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                  Kayıtlı Ürün İade Koşulları
                </p>
                {relevantPolicies.map((pol, idx) => (
                  <p key={idx} className="text-[11px] text-[var(--theme-text-muted)] leading-relaxed">
                    <strong className="text-[var(--theme-text)]">{pol.title}:</strong>{' '}
                    {pol.policy}
                  </p>
                ))}
              </div>
            )}

            <div className="flex justify-between gap-2 pt-2 border-t border-[var(--theme-border)]">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] font-medium text-[var(--theme-text)]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Geri
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold hover:bg-[var(--theme-primary-hover)]"
              >
                <span>Özeti Görüntüle</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && activeSub && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-sm text-[var(--theme-text)]">
                  {activeSub.storeName} · {activeSub.subOrderNumber}
                </p>
                <span className="text-[11px] text-[var(--theme-warning)] font-semibold">
                  Üretici İncelemesine Gönderilecek
                </span>
              </div>

              <div className="divide-y divide-[var(--theme-border)] border-t border-[var(--theme-border)]">
                {impact.itemEstimates.map((est) => (
                  <div
                    key={est.orderItemId}
                    className="py-2 flex items-center justify-between gap-3"
                  >
                    <span>
                      <strong className="text-[var(--theme-text)]">
                        {est.quantity} adet
                      </strong>{' '}
                      × {est.productTitle}
                    </span>
                    <span className="tabular-nums font-semibold text-[var(--theme-text)]">
                      ~ {formatKurusTRY(est.estimatedAmountKurus)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[var(--theme-border)] space-y-1">
                <div className="flex items-center justify-between text-[var(--theme-text-muted)]">
                  <span>Tahmini Ürün İade Bedeli (İndirim payı düşülmüş)</span>
                  <span className="tabular-nums text-[var(--theme-text)]">
                    {formatKurusTRY(impact.estimatedProductRefundKurus)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--theme-text-muted)]">
                  <span>Kargo Bedeli Düzenlemesi</span>
                  <span className="tabular-nums text-[var(--theme-text)]">
                    {impact.shippingAdjustmentKurus > 0
                      ? `~ ${formatKurusTRY(impact.shippingAdjustmentKurus)} (Alt siparişte aktif ürün kalmadığı için)`
                      : '0,00 ₺ (Kısmi iade · diğer ürünler aktif)'}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-[var(--theme-border)] font-semibold text-sm text-[var(--theme-text)]">
                  <span>Tahmini Toplam İade Tutarı</span>
                  <span className="tabular-nums">
                    ~ {formatKurusTRY(impact.totalEstimatedRefundKurus)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] space-y-1.5 text-[var(--theme-text-muted)]">
              <p>
                <strong className="text-[var(--theme-text)]">İade Nedeni:</strong> {reason}
              </p>
              {explanation.trim() && (
                <p>
                  <strong className="text-[var(--theme-text)]">Açıklama:</strong>{' '}
                  {explanation.trim()}
                </p>
              )}
              {attachments.length > 0 && (
                <p>
                  <strong className="text-[var(--theme-text)]">Ekli Fotoğraflar:</strong>{' '}
                  {attachments.length} görsel
                </p>
              )}
              <p className="text-[11px] leading-relaxed pt-1">
                Bu tutar merkezi sipariş verisine göre hesaplanan <strong>tahmini</strong> tutardır. İade talebiniz otomatik olarak onaylanmaz; üretici incelemesi sonrası kesinleşir ve kısmi iade durumunda ana siparişinizin diğer ürünleri/üreticileri iptal edilmez.
              </p>
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-[var(--theme-border)]">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 px-4 py-2.5 rounded-[8px] border border-[var(--theme-border)] font-medium text-[var(--theme-text)]"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Geri
              </button>
              <button
                type="button"
                onClick={() => {
                  onSubmitReturn({
                    masterOrderId: order.id,
                    subOrderId: selectedSubId,
                    selections,
                    reason,
                    explanation,
                    attachments,
                  });
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold hover:bg-[var(--theme-primary-hover)]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                İade Talebini Gönder
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

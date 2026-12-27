import React, { useEffect, useState } from 'react';
import { Truck, PackageCheck, Printer, Check, Copy } from 'lucide-react';
import { ArtisanStore, VendorSettings } from '../../types/mall';
import {
  getOrderStatusBadgeClasses,
  VendorSubOrderRecord,
} from './vendorUiHelpers';

interface VendorShippingViewProps {
  store: ArtisanStore;
  vendorOrders: VendorSubOrderRecord[];
  settings: VendorSettings;
  onUpdateShippingInfo: (
    masterOrderId: string,
    subOrderId: string,
    carrierName: string,
    trackingCode: string,
    markAsShipped?: boolean
  ) => void;
  onUpdateSettings: (next: VendorSettings) => void;
  onNotify: (msg: string) => void;
}

const CARRIER_OPTIONS = [
  'Yurtiçi Kargo (Sigortalı Tekstil Paketi)',
  'MNG Kargo (Organik Bez Kese Gönderi)',
  'Aras Kargo (Özel Davet & Kutu Taşıma)',
  'Horoz / Yurtiçi Ahşap Korumalı Kargo',
  'UPS Kırılabilir Seramik & Cam Kargo',
];

export const VendorShippingView: React.FC<VendorShippingViewProps> = ({
  store,
  vendorOrders,
  settings,
  onUpdateShippingInfo,
  onUpdateSettings,
  onNotify,
}) => {
  const [tab, setTab] = useState<'ready' | 'shipped' | 'delivered'>('ready');
  const [draftTracking, setDraftTracking] = useState<Record<string, string>>({});
  const [draftCarrier, setDraftCarrier] = useState<Record<string, string>>({});
  const [labelPreview, setLabelPreview] = useState<VendorSubOrderRecord | null>(null);
  const [packagingNote, setPackagingNote] = useState(settings.packagingNote);

  useEffect(() => {
    if (!labelPreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLabelPreview(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [labelPreview]);

  const readyOrders = vendorOrders.filter((r) =>
    ['Sipariş onaylandı', 'Üretim bekliyor', 'Üretimde', 'Hazırlandı'].includes(
      r.subOrder.status
    )
  );
  const shippedOrders = vendorOrders.filter(
    (r) => r.subOrder.status === 'Kargoya verildi'
  );
  const deliveredOrders = vendorOrders.filter(
    (r) => r.subOrder.status === 'Teslim edildi'
  );

  const visibleList =
    tab === 'ready'
      ? readyOrders
      : tab === 'shipped'
        ? shippedOrders
        : deliveredOrders;

  const handleDispatch = (rec: VendorSubOrderRecord) => {
    const carrier = draftCarrier[rec.subOrder.id] || rec.subOrder.carrierName;
    const code =
      (draftTracking[rec.subOrder.id] || rec.subOrder.trackingCode || '').trim() ||
      `ARS-TRK-${Math.floor(100000 + Math.random() * 899999)}`;
    onUpdateShippingInfo(rec.masterOrder.id, rec.subOrder.id, carrier, code, true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Lojistik ve Paketleme
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            Kargo Yönetimi
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Gönderime hazır paketler için takip kodu oluşturun, kargo fişi önizleyin ve çıkışları onaylayın.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] tabular-nums">
            Ücretsiz Kargo Limiti:{' '}
            <strong>{settings.freeShippingThreshold.toLocaleString('tr-TR')} ₺</strong>
          </span>
        </div>
      </div>

      {/* Stage Switcher */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'ready' as const, label: 'Çıkış Bekleyen & Hazırlanan', count: readyOrders.length },
          { key: 'shipped' as const, label: 'Kargoya Verildi', count: shippedOrders.length },
          { key: 'delivered' as const, label: 'Teslim Edildi', count: deliveredOrders.length },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[6px] text-xs font-semibold border transition-colors ${
              tab === item.key
                ? 'bg-[#20201F] text-[#F5F0E8] border-[#20201F]'
                : 'bg-[#FFFDF9] text-[#34312C] border-[#D5C6AE] hover:border-[#A58B68]'
            }`}
          >
            <span>{item.label}</span>
            <span className="tabular-nums opacity-80">({item.count})</span>
          </button>
        ))}
      </div>

      {/* Shipments Table */}
      <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE]">
        {visibleList.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#34312C]/75">
            Bu aşamada bekleyen kargo gönderisi bulunmuyor.
          </div>
        ) : (
          <div className="divide-y divide-[#D5C6AE]/70">
            {visibleList.map((rec) => {
              const { masterOrder, subOrder } = rec;
              const currentCarrier =
                draftCarrier[subOrder.id] ?? subOrder.carrierName;
              const currentTracking =
                draftTracking[subOrder.id] ?? subOrder.trackingCode ?? '';

              return (
                <div
                  key={subOrder.id}
                  className="p-4 sm:p-5 flex flex-col xl:grid xl:grid-cols-12 xl:items-center gap-4 xl:gap-5"
                >
                  {/* Left: Order Information */}
                  <div className="xl:col-span-5 space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums text-sm font-semibold text-[#20201F]">
                        {subOrder.subOrderNumber}
                      </span>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-[4px] border text-[10px] font-semibold ${getOrderStatusBadgeClasses(
                          subOrder.status
                        )}`}
                      >
                        {subOrder.status}
                      </span>
                      <span className="text-xs text-[#34312C]/75">
                        Hedef:{' '}
                        <strong className="tabular-nums">
                          {subOrder.estimatedDeliveryDate}
                        </strong>
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#20201F]">
                      {masterOrder.shippingAddress.fullName} ·{' '}
                      {masterOrder.shippingAddress.district} /{' '}
                      {masterOrder.shippingAddress.city}
                    </p>
                    <p className="text-xs text-[#34312C]/75 line-clamp-2 sm:line-clamp-1">
                      {subOrder.items
                        .map((i) => `${i.quantity}× ${i.productTitle}`)
                        .join(', ')}
                    </p>
                  </div>

                  {/* Right: Responsive Shipping Controls (zero clipping on 390px–1920px) */}
                  <div className="xl:col-span-7 min-w-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1.4fr)_minmax(145px,0.9fr)_auto_auto] xl:grid-cols-2 min-[1440px]:grid-cols-[minmax(180px,1.4fr)_minmax(145px,0.9fr)_auto_auto] gap-2.5 items-center">
                    {/* 1. Kargo firması seçimi */}
                    <select
                      value={currentCarrier}
                      onChange={(e) =>
                        setDraftCarrier((prev) => ({
                          ...prev,
                          [subOrder.id]: e.target.value,
                        }))
                      }
                      aria-label="Kargo firması"
                      className="w-full min-w-0 px-2.5 py-2 min-h-[38px] rounded-[6px] bg-[#F5F0E8]/60 border border-[#D5C6AE] text-xs text-[#20201F] truncate focus:outline-none focus:border-[#A58B68]"
                    >
                      {!CARRIER_OPTIONS.includes(currentCarrier) && (
                        <option value={currentCarrier}>{currentCarrier}</option>
                      )}
                      {CARRIER_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    {/* 2. Takip kodu girişi */}
                    <input
                      type="text"
                      value={currentTracking}
                      onChange={(e) =>
                        setDraftTracking((prev) => ({
                          ...prev,
                          [subOrder.id]: e.target.value,
                        }))
                      }
                      placeholder="Takip kodu"
                      aria-label="Kargo takip kodu"
                      className="w-full min-w-0 px-2.5 py-2 min-h-[38px] rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs tabular-nums text-[#20201F] focus:outline-none focus:border-[#A58B68]"
                    />

                    {/* 3. Kargo etiketi yazdırma */}
                    <button
                      type="button"
                      onClick={() => setLabelPreview(rec)}
                      title="Kargo Fişi Önizle ve Yazdır"
                      className="w-full lg:w-auto xl:w-full min-[1440px]:w-auto min-w-[92px] min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[6px] border border-[#D5C6AE] bg-[#FFFDF9] text-xs font-semibold text-[#34312C] hover:border-[#20201F] hover:text-[#20201F] whitespace-nowrap shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5 shrink-0" />
                      <span>Etiket</span>
                    </button>

                    {/* 4. Kargoya verildi olarak işaretleme / Kodu kopyala */}
                    {tab === 'ready' ? (
                      <button
                        type="button"
                        onClick={() => handleDispatch(rec)}
                        className="w-full lg:w-auto xl:w-full min-[1440px]:w-auto min-w-[124px] min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C] whitespace-nowrap shrink-0"
                      >
                        <Truck className="w-3.5 h-3.5 shrink-0" />
                        <span>Kargoya Ver</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (subOrder.trackingCode) {
                            navigator.clipboard?.writeText(subOrder.trackingCode);
                            onNotify(`Takip kodu kopyalandı: ${subOrder.trackingCode}`);
                          }
                        }}
                        className="w-full lg:w-auto xl:w-full min-[1440px]:w-auto min-w-[124px] min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-[6px] border border-[#D5C6AE] bg-[#FFFDF9] text-xs font-semibold text-[#20201F] hover:bg-[#F5F0E8] whitespace-nowrap shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5 shrink-0" />
                        <span>Kodu Kopyala</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Store Standard Packaging Standard */}
      <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <PackageCheck className="w-4 h-4 text-[#A58B68]" />
          <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
            Atölye Paketleme ve Sevkiyat Standardı
          </h2>
        </div>
        <textarea
          rows={2}
          value={packagingNote}
          onChange={(e) => setPackagingNote(e.target.value)}
          className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/50 border border-[#D5C6AE] text-xs text-[#20201F] focus:outline-none focus:border-[#A58B68]"
        />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ ...settings, packagingNote });
              onNotify('Atölye paketleme standardı güncellendi.');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C]"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Standardı Kaydet</span>
          </button>
        </div>
      </div>

      {/* Printable Shipping Label Preview Modal */}
      {labelPreview && (
        <div
          className="fixed inset-0 z-50 bg-[#20201F]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ARASTA Kargo Fişi Önizleme"
          onClick={() => setLabelPreview(null)}
        >
          <div
            className="w-full max-w-md rounded-[8px] bg-[#FFFDF9] border border-[#20201F] p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#D5C6AE] pb-3">
              <div>
                <p className="font-editorial text-lg font-semibold tracking-[0.1em] text-[#20201F]">
                  ARASTA KARGO FİŞİ
                </p>
                <p className="tabular-nums text-xs text-[#34312C]">
                  {labelPreview.subOrder.subOrderNumber}
                </p>
              </div>
              <span className="text-[11px] font-semibold px-2 py-1 rounded-[4px] bg-[#F5F0E8] border border-[#D5C6AE]">
                Önizleme
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[10px] uppercase text-[#A58B68] font-semibold">Gönderici</p>
                <p className="font-semibold text-[#20201F] mt-0.5">{store.storeName}</p>
                <p className="text-[#34312C]">{store.artisanName}</p>
                <p className="text-[#34312C]">{store.city}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#A58B68] font-semibold">Alıcı</p>
                <p className="font-semibold text-[#20201F] mt-0.5">
                  {labelPreview.masterOrder.shippingAddress.fullName}
                </p>
                <p className="tabular-nums text-[#34312C]">
                  {labelPreview.masterOrder.shippingAddress.phone}
                </p>
                <p className="text-[#34312C]">
                  {labelPreview.masterOrder.shippingAddress.district} /{' '}
                  {labelPreview.masterOrder.shippingAddress.city}
                </p>
              </div>
            </div>

            <div className="p-3 rounded-[6px] bg-[#F5F0E8] border border-[#D5C6AE] text-xs space-y-1">
              <p className="font-semibold text-[#20201F]">
                {labelPreview.subOrder.carrierName}
              </p>
              <p className="tabular-nums text-[#34312C]">
                Takip Kodu: {labelPreview.subOrder.trackingCode || 'Atanmadı'}
              </p>
              <p className="text-[11px] text-[#34312C]/80 pt-1">
                Not: {settings.packagingNote}
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLabelPreview(null)}
                className="px-4 py-2 rounded-[6px] border border-[#D5C6AE] text-xs font-semibold text-[#20201F]"
              >
                Kapat
              </button>
              <button
                type="button"
                onClick={() => {
                  onNotify('Kargo etiketi yazdırma kuyruğuna gönderildi (Demo).');
                  setLabelPreview(null);
                }}
                className="px-4 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold"
              >
                Etiketi Yazdır
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

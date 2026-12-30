import React from 'react';
import { Download, Wallet, Percent, RotateCcw, TrendingUp, CheckCircle2 } from 'lucide-react';
import { ArtisanStore, VendorPayoutRecord } from '../../types/mall';
import { USE_BACKEND_COMMERCE } from '../../services/commerceApi';
import { formatKurusTRY } from '../../utils/commerce';
import { VendorFinanceBackendPanel } from './VendorFinanceBackendPanel';
import { VendorSubOrderRecord } from './vendorUiHelpers';

interface VendorFinanceViewProps {
  store: ArtisanStore;
  vendorOrders: VendorSubOrderRecord[];
  payouts: VendorPayoutRecord[];
  onNotify: (msg: string) => void;
}

export const VendorFinanceView: React.FC<VendorFinanceViewProps> = ({
  store,
  vendorOrders,
  payouts,
  onNotify,
}) => {
  if (USE_BACKEND_COMMERCE) {
    return <VendorFinanceBackendPanel store={store} onNotify={onNotify} />;
  }

  // Kuruş-exact live totals across orders + past payout periods
  const activeSalesKurus = vendorOrders.reduce(
    (s, r) => s + r.subOrder.financials.adjustedSubtotalKurus,
    0
  );
  const pastGrossKurus = payouts.reduce((s, p) => s + p.grossSalesKurus, 0);
  const totalSalesKurus = activeSalesKurus + pastGrossKurus;

  const pendingPayoutKurus = vendorOrders
    .filter((r) => r.subOrder.status !== 'Teslim edildi')
    .reduce(
      (s, r) => s + r.subOrder.financials.adjustedVendorNetPayoutKurus,
      0
    );

  const deliveredOrderPayoutKurus = vendorOrders
    .filter((r) => r.subOrder.status === 'Teslim edildi')
    .reduce(
      (s, r) => s + r.subOrder.financials.adjustedVendorNetPayoutKurus,
      0
    );

  const paidOutTotalKurus =
    payouts
      .filter((p) => p.status === 'Ödendi')
      .reduce((s, p) => s + p.netPaidKurus, 0) + deliveredOrderPayoutKurus;

  const totalCommissionKurus =
    vendorOrders.reduce(
      (s, r) => s + r.subOrder.financials.adjustedPlatformCommissionKurus,
      0
    ) + payouts.reduce((s, p) => s + p.commissionKurus, 0);

  const totalDeductionsKurus =
    vendorOrders.reduce(
      (s, r) =>
        s +
        r.subOrder.financials.cancelledAmountKurus +
        r.subOrder.financials.refundedAmountKurus,
      0
    ) + payouts.reduce((s, p) => s + p.refundDeductionKurus, 0);

  // Monthly visual chart data (demo trend + live December bar)
  const monthlyTrend = [
    { month: 'Tem', sales: 14200, net: 12496 },
    { month: 'Ağu', sales: 16800, net: 14784 },
    { month: 'Eyl', sales: 19400, net: 17072 },
    { month: 'Eki', sales: 21500, net: 18920 },
    { month: 'Kas', sales: 24800, net: 21824 },
    {
      month: 'Ara',
      sales: Math.round(totalSalesKurus / 100),
      net: Math.round((paidOutTotalKurus + pendingPayoutKurus) / 100),
    },
  ];
  const maxSales = Math.max(...monthlyTrend.map((m) => m.sales), 1);

  const handleDownloadCsv = () => {
    const header = [
      'Siparis No',
      'Tarih',
      'Musteri',
      'Durum',
      'Brut Tutar (TL)',
      'Indirim Payi (TL)',
      'Komisyon %12 (TL)',
      'Iade/Iptal (TL)',
      'Uretici Net Hakedis (TL)',
    ];
    const rows = vendorOrders.map(({ masterOrder, subOrder }) => [
      subOrder.subOrderNumber,
      masterOrder.createdAt,
      masterOrder.shippingAddress.fullName,
      subOrder.status,
      (subOrder.financials.adjustedSubtotalKurus / 100).toFixed(2),
      (subOrder.financials.adjustedDiscountShareKurus / 100).toFixed(2),
      (subOrder.financials.adjustedPlatformCommissionKurus / 100).toFixed(2),
      (
        (subOrder.financials.cancelledAmountKurus +
          subOrder.financials.refundedAmountKurus) /
        100
      ).toFixed(2),
      (subOrder.financials.adjustedVendorNetPayoutKurus / 100).toFixed(2),
    ]);

    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arasta-finans-raporu-${store.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Finansal rapor CSV dosyası indirildi.');
  };

  const kpis = [
    {
      label: 'Toplam Satış',
      value: formatKurusTRY(totalSalesKurus),
      icon: TrendingUp,
      tone: 'text-[#20201F]',
    },
    {
      label: 'Bekleyen Hakediş',
      value: formatKurusTRY(pendingPayoutKurus),
      icon: Wallet,
      tone: 'text-[#B45309]',
    },
    {
      label: 'Ödenen Tutar',
      value: formatKurusTRY(paidOutTotalKurus),
      icon: CheckCircle2,
      tone: 'text-[#15803D]',
    },
    {
      label: 'Platform Komisyonları (%12)',
      value: formatKurusTRY(totalCommissionKurus),
      icon: Percent,
      tone: 'text-[#34312C]',
    },
    {
      label: 'İade ve Kesintiler',
      value: formatKurusTRY(totalDeductionsKurus),
      icon: RotateCcw,
      tone: 'text-[#B91C1C]',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Kuruş Hassasiyetli Hakediş ve Komisyon Defteri
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            Satış ve Kazançlar
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Sipariş bazlı komisyon kesintileri, bekleyen hakedişler ve geçmiş ödeme dökümleri (Demo finansal önizleme).
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C] whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Finansal Rapor İndir (CSV)</span>
        </button>
      </div>

      {/* 5 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 xl:gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="min-w-0 p-4 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-[0.08em] font-semibold text-[#34312C]/75 truncate">
                  {k.label}
                </span>
                <Icon className="w-4 h-4 text-[#A58B68] shrink-0" />
              </div>
              <p className={`tabular-nums font-editorial text-xl xl:text-[22px] 2xl:text-2xl font-semibold mt-2.5 truncate ${k.tone}`}>
                {k.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Monthly Bar Chart + Payout History */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 xl:gap-6">
        <section className="xl:col-span-5 min-w-0 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#D5C6AE]/70">
            <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
              6 Aylık Satış ve Net Kazanç
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-[#34312C]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#D5C6AE] inline-block" />
                Brüt
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#20201F] inline-block" />
                Net
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-6 gap-3 items-end h-44">
            {monthlyTrend.map((m) => {
              const salesH = Math.max(12, Math.round((m.sales / maxSales) * 100));
              const netH = Math.max(10, Math.round((m.net / maxSales) * 100));
              return (
                <div key={m.month} className="flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-1 h-32">
                    <div
                      title={`Brüt: ${m.sales.toLocaleString('tr-TR')} ₺`}
                      className="w-3.5 rounded-t-[3px] bg-[#D5C6AE]"
                      style={{ height: `${salesH}%` }}
                    />
                    <div
                      title={`Net: ${m.net.toLocaleString('tr-TR')} ₺`}
                      className="w-3.5 rounded-t-[3px] bg-[#20201F]"
                      style={{ height: `${netH}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-[#34312C]">
                    {m.month}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Ödeme Geçmişi */}
        <section className="xl:col-span-7 min-w-0 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#D5C6AE]/70 flex items-center justify-between">
            <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
              Ödeme Geçmişi
            </h2>
            <span className="text-[11px] text-[#34312C]/70">
              15 günlük periyodik aktarım
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#D5C6AE]/70 bg-[#F5F0E8]/60 text-[11px] uppercase tracking-[0.08em] text-[#34312C]/75">
                  <th className="py-2.5 px-4 font-semibold">Dönem &amp; Ref</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Brüt Satış</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Komisyon</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Net Ödeme</th>
                  <th className="py-2.5 px-4 font-semibold">Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D5C6AE]/60">
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#20201F]">{p.periodLabel}</p>
                      <p className="tabular-nums text-[11px] text-[#34312C]/70">
                        {p.payoutRef} · {p.paidAt}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#34312C]">
                      {formatKurusTRY(p.grossSalesKurus)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#34312C]">
                      −{formatKurusTRY(p.commissionKurus)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#15803D]">
                      {formatKurusTRY(p.netPaidKurus)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-[4px] bg-[#16A34A]/10 text-[#15803D] border border-[#16A34A]/30 text-[10px] font-semibold">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Per-Order Ledger */}
      <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#D5C6AE]/70">
          <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
            Sipariş Bazlı Finansal Döküm
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#D5C6AE]/70 bg-[#F5F0E8]/60 text-[11px] uppercase tracking-[0.08em] text-[#34312C]/75">
                <th className="py-2.5 px-4 font-semibold">Sipariş No</th>
                <th className="py-2.5 px-4 font-semibold">Durum</th>
                <th className="py-2.5 px-4 font-semibold text-right">Ürün Tutarı</th>
                <th className="py-2.5 px-4 font-semibold text-right">Komisyon (%12)</th>
                <th className="py-2.5 px-4 font-semibold text-right">İptal / İade</th>
                <th className="py-2.5 px-4 font-semibold text-right">Net Hakediş</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D5C6AE]/60">
              {vendorOrders.map(({ subOrder }) => (
                <tr key={subOrder.id}>
                  <td className="py-3 px-4 tabular-nums font-semibold text-[#20201F]">
                    {subOrder.subOrderNumber}
                  </td>
                  <td className="py-3 px-4 text-[#34312C]">{subOrder.status}</td>
                  <td className="py-3 px-4 text-right tabular-nums">
                    {formatKurusTRY(subOrder.financials.adjustedSubtotalKurus)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#34312C]">
                    −{formatKurusTRY(subOrder.financials.adjustedPlatformCommissionKurus)}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#B91C1C]">
                    {formatKurusTRY(
                      subOrder.financials.cancelledAmountKurus +
                        subOrder.financials.refundedAmountKurus
                    )}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#15803D]">
                    {formatKurusTRY(subOrder.financials.adjustedVendorNetPayoutKurus)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

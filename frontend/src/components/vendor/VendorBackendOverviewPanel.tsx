import React from 'react';
import { AlertTriangle, ArrowRight, Package, ShoppingBag, TrendingUp, Wallet } from 'lucide-react';
import { VendorDashboardDto } from '../../services/vendorApi';
import { formatKurusTRY } from '../../utils/commerce';
import { VendorSectionId } from '../../types/mall';

interface VendorBackendOverviewPanelProps {
  dashboard: VendorDashboardDto;
  onNavigate: (section: VendorSectionId) => void;
}

export const VendorBackendOverviewPanel: React.FC<VendorBackendOverviewPanelProps> = ({
  dashboard,
  onNavigate,
}) => {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Gerçek Zamanlı Atölye Özeti
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            {dashboard.storeName}
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Para birimi: {dashboard.currency} · Son güncelleme:{' '}
            {new Date(dashboard.generatedAtUtc).toLocaleTimeString('tr-TR')}
          </p>
        </div>
      </div>

      {/* Honest capability banner */}
      <div className="rounded-[8px] border border-[#D5C6AE] bg-[#FFFDF9] px-4 py-2.5 text-xs text-[#34312C]">
        Banka/EFT entegrasyonu ve SMTP e-posta gönderimi henüz yapılandırılmamıştır; SMS kapalıdır. Bildirimler uygulama içi olarak sunulur.
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-[8px] border border-[#D5C6AE] bg-[#FFFDF9] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#6B6257]">
            <span>Günlük / Haftalık / Aylık Satış</span>
            <TrendingUp className="w-4 h-4 text-[#A58B68]" />
          </div>
          <p className="text-xl font-bold text-[#20201F] tabular-nums">
            {formatKurusTRY(dashboard.sales.monthlySalesKurus)}
          </p>
          <p className="text-[11px] text-[#6B6257] tabular-nums">
            Bugün: {formatKurusTRY(dashboard.sales.dailySalesKurus)} · 7 Gün:{' '}
            {formatKurusTRY(dashboard.sales.weeklySalesKurus)}
          </p>
        </div>

        <div className="rounded-[8px] border border-[#D5C6AE] bg-[#FFFDF9] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#6B6257]">
            <span>Siparişler</span>
            <ShoppingBag className="w-4 h-4 text-[#A58B68]" />
          </div>
          <p className="text-xl font-bold text-[#20201F] tabular-nums">
            {dashboard.orders.totalCount}
          </p>
          <p className="text-[11px] text-[#6B6257] tabular-nums">
            Bekleyen: {dashboard.orders.pendingCount} · Hazırlanan:{' '}
            {dashboard.orders.inProductionCount} · Kargoya Hazır:{' '}
            {dashboard.orders.readyToShipCount}
          </p>
        </div>

        <div className="rounded-[8px] border border-[#D5C6AE] bg-[#FFFDF9] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#6B6257]">
            <span>Ürün Durumu</span>
            <Package className="w-4 h-4 text-[#A58B68]" />
          </div>
          <p className="text-xl font-bold text-[#20201F] tabular-nums">
            {dashboard.products.publishedCount} / {dashboard.products.totalCount} Yayında
          </p>
          <p className="text-[11px] text-[#6B6257] tabular-nums">
            Moderasyon: {dashboard.products.pendingModerationCount} · Red:{' '}
            {dashboard.products.rejectedCount}
          </p>
        </div>

        <div className="rounded-[8px] border border-[#D5C6AE] bg-[#FFFDF9] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#6B6257]">
            <span>Finansal Özet</span>
            <Wallet className="w-4 h-4 text-[#A58B68]" />
          </div>
          <p className="text-xl font-bold text-[#20201F] tabular-nums">
            {formatKurusTRY(dashboard.sales.pendingNetPayableKurus)}
          </p>
          <p className="text-[11px] text-[#6B6257] tabular-nums">
            Bekleyen Hakediş · Ödenen: {formatKurusTRY(dashboard.sales.paidNetPayableKurus)}
          </p>
        </div>
      </div>

      {/* Low stock & Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-[8px] border border-[#D5C6AE] bg-[#FFFDF9] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#20201F] flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-[#B45309]" />
              <span>Stok Uyarıları ({dashboard.products.lowStockCount})</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F] inline-flex items-center gap-1"
            >
              <span>Ürünlerim</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {dashboard.lowStockAlerts.length === 0 ? (
            <p className="text-xs text-[#6B6257]">Kritik stok uyarısı bulunmuyor.</p>
          ) : (
            <ul className="divide-y divide-[#D5C6AE]/60 text-xs">
              {dashboard.lowStockAlerts.map((item) => (
                <li key={item.productId} className="py-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-[#20201F] truncate">{item.title}</span>
                  <span className="px-2 py-0.5 rounded-[4px] bg-[#FEF3C7] text-[#92400E] font-semibold tabular-nums shrink-0">
                    {item.availableStock} adet
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[8px] border border-[#D5C6AE] bg-[#FFFDF9] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#20201F]">Son Siparişler</h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F] inline-flex items-center gap-1"
            >
              <span>Tüm Siparişler</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {dashboard.recentOrders.length === 0 ? (
            <p className="text-xs text-[#6B6257]">Henüz alt sipariş bulunmuyor.</p>
          ) : (
            <ul className="divide-y divide-[#D5C6AE]/60 text-xs">
              {dashboard.recentOrders.map((ord) => (
                <li key={ord.subOrderId} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#20201F]">{ord.orderNumber}</p>
                    <p className="text-[11px] text-[#6B6257]">
                      {ord.status} · {ord.itemCount} kalem
                    </p>
                  </div>
                  <span className="font-bold text-[#20201F] tabular-nums shrink-0">
                    {formatKurusTRY(ord.subtotalKurus)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

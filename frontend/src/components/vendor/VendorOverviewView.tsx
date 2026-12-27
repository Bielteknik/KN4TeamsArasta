import React from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  MessageSquare,
  Package,
  AlertTriangle,
  Star,
  TrendingUp,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  ArtisanStore,
  BulkQuoteRequest,
  Product,
  ProductionTask,
  VendorConversation,
  VendorReviewItem,
  VendorSectionId,
  VendorSettings,
} from '../../types/mall';
import { formatKurusTRY } from '../../utils/commerce';
import {
  getOrderStatusBadgeClasses,
  VendorSubOrderRecord,
} from './vendorUiHelpers';
import { MediaFrame } from '../MediaFrame';

interface VendorOverviewViewProps {
  store: ArtisanStore;
  vendorOrders: VendorSubOrderRecord[];
  products: Product[];
  tasks: ProductionTask[];
  conversations: VendorConversation[];
  quotes: BulkQuoteRequest[];
  reviews: VendorReviewItem[];
  settings: VendorSettings;
  onNavigate: (section: VendorSectionId) => void;
  onSelectOrder: (subOrderId: string) => void;
  onSelectConversation: (conversationId: string) => void;
}

export const VendorOverviewView: React.FC<VendorOverviewViewProps> = ({
  store,
  vendorOrders,
  products,
  tasks,
  conversations,
  quotes,
  reviews,
  settings,
  onNavigate,
  onSelectOrder,
  onSelectConversation,
}) => {
  // Compute real live KPIs from kuruş-exact financials
  const totalSalesKurus = vendorOrders.reduce(
    (sum, r) => sum + r.subOrder.financials.adjustedSubtotalKurus,
    0
  );
  const monthlyNetPayoutKurus = vendorOrders.reduce(
    (sum, r) => sum + r.subOrder.financials.adjustedVendorNetPayoutKurus,
    0
  );

  const pendingOrdersCount = vendorOrders.filter((r) =>
    ['Sipariş alındı', 'Sipariş onaylandı', 'Üretim bekliyor'].includes(
      r.subOrder.status
    )
  ).length;

  const inProductionCount = vendorOrders.filter(
    (r) => r.subOrder.status === 'Üretimde'
  ).length;

  const readyToShipCount = vendorOrders.filter(
    (r) => r.subOrder.status === 'Hazırlandı'
  ).length;

  const delayedTasks = tasks.filter(
    (t) => t.isDelayed && t.stage !== 'Tamamlandı'
  );

  const todayDate = '2026-12-21';
  const todayTasks = tasks.filter((t) => t.scheduledDate === todayDate);
  const todayUsedUnits = todayTasks.reduce((s, t) => s + t.capacityUnits, 0);
  const capacityRatio = Math.min(
    100,
    Math.round((todayUsedUnits / Math.max(1, settings.dailyProductionCapacity)) * 100)
  );

  // Best-selling products derived from active orders + catalog fallback
  const productSalesMap = new Map<
    string,
    { productId: string; title: string; image: string; units: number; revenueKurus: number }
  >();
  for (const { subOrder } of vendorOrders) {
    for (const item of subOrder.items) {
      if (item.itemStatus !== 'Aktif') continue;
      const existing = productSalesMap.get(item.productId);
      if (existing) {
        existing.units += item.quantity;
        existing.revenueKurus += item.netRevenueKurus;
      } else {
        productSalesMap.set(item.productId, {
          productId: item.productId,
          title: item.productTitle,
          image: item.productImage,
          units: item.quantity,
          revenueKurus: item.netRevenueKurus,
        });
      }
    }
  }
  const topProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.revenueKurus - a.revenueKurus)
    .slice(0, 4);

  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
        ).toFixed(1)
      : '5.0';

  const openQuoteCount = quotes.filter((q) =>
    ['Teklif talebi alındı', 'Üretici inceliyor', 'Fiyat teklifi gönderildi'].includes(
      q.status
    )
  ).length;

  const kpis = [
    {
      label: 'Toplam Satış',
      value: formatKurusTRY(totalSalesKurus),
      sub: `${vendorOrders.length} aktif/geçmiş sipariş`,
      icon: TrendingUp,
      action: () => onNavigate('finance'),
    },
    {
      label: 'Bekleyen Sipariş',
      value: String(pendingOrdersCount),
      sub: openQuoteCount > 0 ? `+ ${openQuoteCount} özel teklif` : 'Onay ve sıra bekleyen',
      icon: Clock,
      action: () => onNavigate('orders'),
    },
    {
      label: 'Üretimdeki Sipariş',
      value: String(inProductionCount),
      sub: `${delayedTasks.length} gecikme uyarısı`,
      icon: Package,
      action: () => onNavigate('calendar'),
    },
    {
      label: 'Gönderime Hazır',
      value: String(readyToShipCount),
      sub: 'Kargo çıkışı bekleyen',
      icon: Truck,
      action: () => onNavigate('shipping'),
    },
    {
      label: 'Bu Ayki Net Kazanç',
      value: formatKurusTRY(monthlyNetPayoutKurus),
      sub: '%12 komisyon sonrası hakediş',
      icon: Wallet,
      action: () => onNavigate('finance'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Welcome & Date Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Atölye Operasyon Özeti · 21 Aralık 2026
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            {store.storeName}
          </h1>
          <p className="text-xs sm:text-sm text-[#34312C]/80 mt-0.5">
            {store.artisanName} · {store.city} · {products.length} listelenen ürün
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {delayedTasks.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] text-xs font-semibold bg-[#DC2626]/10 text-[#B91C1C] border border-[#DC2626]/30 hover:bg-[#DC2626]/15 transition-colors"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span className="tabular-nums">{delayedTasks.length} Geciken Üretim</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('custom-quotes')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[6px] text-xs font-semibold bg-[#FFFDF9] text-[#20201F] border border-[#D5C6AE] hover:border-[#A58B68] transition-colors"
          >
            <span>Özel Teklifler</span>
            <span className="tabular-nums text-[#A58B68]">({quotes.length})</span>
          </button>
        </div>
      </div>

      {/* Top 5 KPI Cards — Equal width single row on desktop (1280px+), responsive below */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 xl:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.action}
              className="min-w-0 text-left p-4 2xl:p-5 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] hover:border-[#A58B68] transition-colors flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#34312C]/75 truncate">
                  {kpi.label}
                </span>
                <Icon className="w-4 h-4 text-[#A58B68] shrink-0" strokeWidth={1.7} />
              </div>
              <p className="tabular-nums font-editorial text-xl xl:text-[22px] 2xl:text-2xl font-semibold text-[#20201F] mt-2.5 truncate">
                {kpi.value}
              </p>
              <p className="text-[11px] text-[#34312C]/70 mt-1 truncate">{kpi.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Main 12-Col Grid: Recent Orders + Production Calendar Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 xl:gap-6 items-stretch">
        {/* Son Siparişler */}
        <section className="xl:col-span-8 min-w-0 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#D5C6AE]/80 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
                Son Siparişler
              </h2>
              <p className="text-xs text-[#34312C]/75">
                Detayı incelemek veya durum güncellemek için siparişe tıklayın
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#20201F] hover:text-[#A58B68]"
            >
              <span>Tüm Siparişler</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {vendorOrders.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#34312C]">Henüz bu mağaza için kayıtlı sipariş bulunmuyor.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#D5C6AE]/70 bg-[#F5F0E8]/60 text-[11px] uppercase tracking-[0.08em] text-[#34312C]/75">
                    <th className="py-2.5 px-4 font-semibold">Sipariş No</th>
                    <th className="py-2.5 px-4 font-semibold">Müşteri &amp; Ürün</th>
                    <th className="hidden 2xl:table-cell py-2.5 px-4 font-semibold">Üretim Türü</th>
                    <th className="py-2.5 px-4 font-semibold">Teslim</th>
                    <th className="py-2.5 px-4 font-semibold">Durum</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Net Hakediş</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D5C6AE]/50 text-xs">
                  {vendorOrders.slice(0, 5).map(({ masterOrder, subOrder }) => (
                    <tr
                      key={subOrder.id}
                      onClick={() => onSelectOrder(subOrder.id)}
                      className="hover:bg-[#F5F0E8]/60 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <span className="tabular-nums font-semibold text-[#20201F] block">
                          {subOrder.subOrderNumber}
                        </span>
                        <span className="text-[11px] text-[#34312C]/65">
                          {masterOrder.createdAt.split(' · ')[0]}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-middle">
                        <p className="font-medium text-[#20201F] line-clamp-1">
                          {subOrder.items[0]?.productTitle}
                          {subOrder.items.length > 1
                            ? ` (+${subOrder.items.length - 1})`
                            : ''}
                        </p>
                        <p className="text-[11px] text-[#34312C]/70">
                          {masterOrder.shippingAddress.fullName} · {masterOrder.shippingAddress.city}
                        </p>
                      </td>
                      <td className="hidden 2xl:table-cell py-3 px-4 align-middle whitespace-nowrap text-[#34312C]">
                        {subOrder.items[0]?.productionType || 'El Yapımı'}
                      </td>
                      <td className="py-3 px-4 align-middle whitespace-nowrap tabular-nums text-[#34312C]">
                        {subOrder.estimatedDeliveryDate}
                      </td>
                      <td className="py-3 px-4 align-middle whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-[4px] border text-[11px] font-semibold ${getOrderStatusBadgeClasses(
                            subOrder.status
                          )}`}
                        >
                          {subOrder.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-middle whitespace-nowrap text-right tabular-nums font-semibold text-[#20201F]">
                        {formatKurusTRY(subOrder.financials.adjustedVendorNetPayoutKurus)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Üretim Takvimi Özeti + Yaklaşan Teslim Tarihleri */}
        <section className="xl:col-span-4 min-w-0 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D5C6AE]/70">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#A58B68]" />
                <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
                  Üretim Takvimi Özeti
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F]"
              >
                Takvime Git
              </button>
            </div>

            {/* Daily Capacity Bar */}
            <div className="mt-3.5 p-3 rounded-[6px] bg-[#F5F0E8]/80 border border-[#D5C6AE]/70">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#34312C]">Bugünkü Atölye Kapasitesi</span>
                <span className="tabular-nums font-semibold text-[#20201F]">
                  {todayUsedUnits} / {settings.dailyProductionCapacity} iş birimi
                </span>
              </div>
              <div className="mt-2 h-2 rounded-[4px] bg-[#D5C6AE]/50 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    todayUsedUnits > settings.dailyProductionCapacity
                      ? 'bg-[#DC2626]'
                      : capacityRatio >= 75
                        ? 'bg-[#D97706]'
                        : 'bg-[#20201F]'
                  }`}
                  style={{ width: `${capacityRatio}%` }}
                />
              </div>
              <p className="text-[11px] text-[#34312C]/75 mt-1.5">
                {todayUsedUnits > settings.dailyProductionCapacity
                  ? 'Günlük kapasite aşıldı — bazı işleri yarına kaydırabilirsiniz.'
                  : `${Math.max(0, settings.dailyProductionCapacity - todayUsedUnits)} birimlik yeni özel sipariş kontenjanı müsait.`}
              </p>
            </div>

            {/* Yaklaşan Teslim Tarihleri */}
            <div className="mt-4">
              <p className="text-[11px] uppercase tracking-[0.1em] text-[#34312C]/70 font-semibold mb-2">
                Yaklaşan Teslim Tarihleri
              </p>
              <div className="space-y-2">
                {tasks
                  .filter((t) => t.stage !== 'Tamamlandı')
                  .slice(0, 4)
                  .map((task) => (
                    <div
                      key={task.id}
                      className="flex items-start justify-between gap-2 py-2 border-b border-[#D5C6AE]/50 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#20201F] truncate">
                          {task.productTitle}
                        </p>
                        <p className="text-[11px] text-[#34312C]/75">
                          {task.orderNumber} · {task.customerName}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`tabular-nums inline-block px-1.5 py-0.5 rounded-[4px] text-[10px] font-semibold border ${
                            task.isDelayed
                              ? 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/30'
                              : 'bg-[#F5F0E8] text-[#34312C] border-[#D5C6AE]'
                          }`}
                        >
                          {task.isDelayed ? `Gecikti · ${task.dueDate}` : task.dueDate}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="w-full py-2 px-3 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C] transition-colors"
          >
            Günlük / Haftalık Planı Yönet
          </button>
        </section>
      </div>

      {/* Secondary Grid: Best Sellers, Messages, Store Performance, Recent Reviews */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5 xl:gap-6">
        {/* En Çok Satan Ürünler */}
        <section className="xl:col-span-4 min-w-0 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D5C6AE]/70">
            <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
              En Çok Satan Ürünler
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F]"
            >
              Ürünlerim
            </button>
          </div>

          <div className="mt-3 divide-y divide-[#D5C6AE]/50">
            {topProducts.length === 0 ? (
              <p className="text-xs text-[#34312C]/75 py-4">Henüz satış kaydı bulunmuyor.</p>
            ) : (
              topProducts.map((item) => (
                <div key={item.productId} className="py-2.5 flex items-center gap-3">
                  <MediaFrame
                    src={item.image}
                    alt={item.title}
                    className="w-11 h-11 rounded-[6px] shrink-0 border border-[#D5C6AE]/70"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[#20201F] truncate">
                      {item.title}
                    </p>
                    <p className="tabular-nums text-[11px] text-[#34312C]/75">
                      {item.units} adet satıldı
                    </p>
                  </div>
                  <span className="tabular-nums text-xs font-semibold text-[#20201F] shrink-0">
                    {formatKurusTRY(item.revenueKurus)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Müşteri Mesajları */}
        <section className="xl:col-span-4 min-w-0 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D5C6AE]/70">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#A58B68]" />
              <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
                Müşteri Mesajları
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('messages')}
              className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F]"
            >
              Tümünü Aç
            </button>
          </div>

          <div className="mt-3 divide-y divide-[#D5C6AE]/50">
            {conversations.length === 0 ? (
              <p className="text-xs text-[#34312C]/75 py-4">Okunmamış müşteri mesajı yok.</p>
            ) : (
              conversations.slice(0, 3).map((conv) => {
                const last = conv.messages[conv.messages.length - 1];
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className="w-full text-left py-2.5 hover:bg-[#F5F0E8]/60 -mx-2 px-2 rounded-[6px] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#20201F]">
                        {conv.customerName}
                      </span>
                      <span className="tabular-nums text-[10px] text-[#34312C]/65">
                        {conv.lastMessageAt}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A58B68] font-medium">
                      {conv.orderNumber} · {conv.productTitle}
                    </p>
                    <p className="text-xs text-[#34312C]/80 line-clamp-1 mt-0.5">
                      {last?.text}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Mağaza Performansı & Son Değerlendirmeler */}
        <section className="md:col-span-2 xl:col-span-4 min-w-0 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#D5C6AE]/70">
              <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
                Mağaza Performansı
              </h2>
              <span className="text-[10px] uppercase tracking-[0.08em] text-[#34312C]/65">
                Demo Metrikler
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-3">
              <div className="p-2.5 rounded-[6px] bg-[#F5F0E8]/70 border border-[#D5C6AE]/60">
                <p className="text-[11px] text-[#34312C]/75">Ortalama Puan</p>
                <p className="tabular-nums text-base font-semibold text-[#20201F] mt-0.5 flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 text-[#A58B68] fill-[#A58B68]" />
                  <span>{avgRating} / 5,0</span>
                </p>
              </div>
              <div className="p-2.5 rounded-[6px] bg-[#F5F0E8]/70 border border-[#D5C6AE]/60">
                <p className="text-[11px] text-[#34312C]/75">Yanıt Süresi</p>
                <p className="text-base font-semibold text-[#20201F] mt-0.5 truncate">
                  {store.responseTime}
                </p>
              </div>
              <div className="p-2.5 rounded-[6px] bg-[#F5F0E8]/70 border border-[#D5C6AE]/60">
                <p className="text-[11px] text-[#34312C]/75">Zamanında Kargo</p>
                <p className="tabular-nums text-base font-semibold text-[#15803D] mt-0.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>%96</span>
                </p>
              </div>
              <div className="p-2.5 rounded-[6px] bg-[#F5F0E8]/70 border border-[#D5C6AE]/60">
                <p className="text-[11px] text-[#34312C]/75">Yanıt Bekleyen Yorum</p>
                <p className="tabular-nums text-base font-semibold text-[#20201F] mt-0.5">
                  {reviews.filter((r) => !r.vendorReply).length}
                </p>
              </div>
            </div>

            {reviews[0] && (
              <div className="mt-3.5 pt-3 border-t border-[#D5C6AE]/60">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#20201F]">
                    Son Değerlendirme · {reviews[0].author}
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('reviews')}
                    className="font-semibold text-[#A58B68] hover:text-[#20201F]"
                  >
                    Yanıtla
                  </button>
                </div>
                <p className="text-xs text-[#34312C]/85 mt-1 line-clamp-2">
                  “{reviews[0].comment}”
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

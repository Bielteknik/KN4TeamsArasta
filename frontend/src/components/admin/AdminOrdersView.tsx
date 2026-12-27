import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  Package,
  RefreshCw,
  Truck,
  User,
} from 'lucide-react';
import { AdminUserSession } from '../../types/admin';
import { MasterOrder, OrderStatus, SubOrder } from '../../types/mall';
import { hasAdminPermission } from '../../utils/adminRbac';
import {
  ALLOWED_SUBORDER_TRANSITIONS,
  deriveMasterOrderStatus,
  formatKurusTRY,
  getOrderPaymentStatusInfo,
} from '../../utils/commerce';
import {
  AdminDataTable,
  AdminDetailDrawer,
  AdminPermissionNotice,
  AdminStatusTag,
  AdminStatusTone,
  AdminTableColumn,
} from './shared/AdminPrimitives';

interface AdminOrdersViewProps {
  session: AdminUserSession;
  orders: MasterOrder[];
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
  onAdminUpdateSubOrderStatus: (
    orderId: string,
    subOrderId: string,
    nextStatus: OrderStatus,
    note?: string
  ) => void;
}

interface FlatSubOrderRow {
  id: string;
  order: MasterOrder;
  subOrder: SubOrder;
  hasAfterSales: boolean;
}

const ORDER_TABS = [
  { id: 'ana-siparisler', label: 'Ana Siparişler' },
  { id: 'alt-siparisler', label: 'Üretici Alt Siparişleri' },
  { id: 'iptal-iade', label: 'İptal ve İade Talepleri' },
] as const;

function getStatusTone(label: string): AdminStatusTone {
  if (
    label.includes('Teslim') ||
    label.includes('Doğrulandı') ||
    label.includes('Onaylandı')
  ) {
    return 'success';
  }
  if (label.includes('Başarısız') || label.includes('İptal')) {
    return 'danger';
  }
  if (
    label.includes('İade') ||
    label.includes('Bekleniyor') ||
    label.includes('Hazırlanıyor')
  ) {
    return 'warning';
  }
  if (label.includes('Kargo') || label.includes('Dağıtım')) {
    return 'info';
  }
  return 'neutral';
}

export const AdminOrdersView: React.FC<AdminOrdersViewProps> = ({
  session,
  orders,
  activeSubView,
  onChangeSubView,
  onAdminUpdateSubOrderStatus,
}) => {
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [statusNoteBySubId, setStatusNoteBySubId] = useState<
    Record<string, string>
  >({});

  const canEditOrder = hasAdminPermission(session, 'siparisler', 'edit');

  const normalizedSubView = ORDER_TABS.some((t) => t.id === activeSubView)
    ? activeSubView
    : 'ana-siparisler';

  const flatSubOrders = useMemo<FlatSubOrderRow[]>(() => {
    const list: FlatSubOrderRow[] = [];
    for (const order of orders) {
      for (const subOrder of order.subOrders) {
        const hasAfterSales =
          subOrder.status === 'İptal talebi oluşturuldu' ||
          subOrder.status === 'İptal edildi' ||
          subOrder.status === 'İade talebi oluşturuldu' ||
          subOrder.status === 'İade sürecinde' ||
          subOrder.status === 'İade tamamlandı' ||
          (subOrder.afterSalesRequests?.length ?? 0) > 0;
        list.push({
          id: `${order.id}::${subOrder.id}`,
          order,
          subOrder,
          hasAfterSales,
        });
      }
    }
    return list;
  }, [orders]);

  const afterSalesRows = useMemo(
    () => flatSubOrders.filter((r) => r.hasAfterSales),
    [flatSubOrders]
  );

  const filteredMasterOrders = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    return orders.filter((order) => {
      const pay = getOrderPaymentStatusInfo(order);
      if (paymentFilter !== 'all' && pay.code !== paymentFilter) return false;
      if (!q) return true;
      return (
        order.orderNumber.toLocaleLowerCase('tr').includes(q) ||
        order.shippingAddress.fullName.toLocaleLowerCase('tr').includes(q) ||
        order.subOrders.some((s) =>
          s.storeName.toLocaleLowerCase('tr').includes(q)
        )
      );
    });
  }, [orders, paymentFilter, search]);

  const filteredSubOrders = useMemo(() => {
    const base =
      normalizedSubView === 'iptal-iade' ? afterSalesRows : flatSubOrders;
    const q = search.trim().toLocaleLowerCase('tr');
    return base.filter((row) => {
      const pay = getOrderPaymentStatusInfo(row.order);
      if (paymentFilter !== 'all' && pay.code !== paymentFilter) return false;
      if (!q) return true;
      return (
        row.order.orderNumber.toLocaleLowerCase('tr').includes(q) ||
        row.subOrder.subOrderNumber.toLocaleLowerCase('tr').includes(q) ||
        row.subOrder.storeName.toLocaleLowerCase('tr').includes(q) ||
        row.order.shippingAddress.fullName.toLocaleLowerCase('tr').includes(q)
      );
    });
  }, [flatSubOrders, afterSalesRows, normalizedSubView, paymentFilter, search]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const masterColumns: AdminTableColumn<MasterOrder>[] = [
    {
      key: 'orderNumber',
      header: 'Ana Sipariş No',
      minWidthClass: 'min-w-[160px]',
      render: (o) => (
        <div>
          <p className="font-extrabold text-[#0F172A] font-mono text-[11px]">
            {o.orderNumber}
          </p>
          <p className="text-[11px] text-[#64748B] tabular-nums">
            {o.createdAt}
          </p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Müşteri',
      minWidthClass: 'min-w-[170px]',
      render: (o) => (
        <div>
          <p className="font-bold text-[#0F172A]">
            {o.shippingAddress.fullName}
          </p>
          <p className="text-[11px] text-[#64748B]">
            {o.shippingAddress.district}, {o.shippingAddress.city}
          </p>
        </div>
      ),
    },
    {
      key: 'vendors',
      header: 'Üretici / Paket',
      render: (o) => (
        <div className="tabular-nums">
          <p className="font-semibold text-[#0F172A]">
            {o.subOrders.length} Üretici
          </p>
          <p className="text-[11px] text-[#64748B] truncate max-w-[180px]">
            {o.subOrders.map((s) => s.storeName).join(', ')}
          </p>
        </div>
      ),
    },
    {
      key: 'payment',
      header: 'Ödeme Durumu',
      render: (o) => {
        const pay = getOrderPaymentStatusInfo(o);
        return (
          <AdminStatusTag
            label={pay.shortLabel}
            tone={
              pay.code === 'verified'
                ? 'success'
                : pay.code === 'failed'
                  ? 'danger'
                  : 'warning'
            }
          />
        );
      },
    },
    {
      key: 'status',
      header: 'Genel Durum',
      render: (o) => {
        const label = deriveMasterOrderStatus(o);
        return <AdminStatusTag label={label} tone={getStatusTone(label)} />;
      },
    },
    {
      key: 'total',
      header: 'Toplam / Komisyon',
      align: 'right',
      render: (o) => (
        <div className="tabular-nums">
          <p className="font-extrabold text-[#0F172A]">
            {formatKurusTRY(o.financials.adjustedGrandTotalKurus)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            Kom: {formatKurusTRY(o.financials.adjustedPlatformCommissionKurus)}
          </p>
        </div>
      ),
    },
    {
      key: 'inspect',
      header: 'İşlem',
      align: 'right',
      render: (o) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedOrderId(o.id);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Detay</span>
        </button>
      ),
    },
  ];

  const subColumns: AdminTableColumn<FlatSubOrderRow>[] = [
    {
      key: 'subNo',
      header: 'Alt Sipariş / Ana No',
      minWidthClass: 'min-w-[170px]',
      render: (r) => (
        <div>
          <p className="font-extrabold text-[#0F172A] font-mono text-[11px]">
            {r.subOrder.subOrderNumber}
          </p>
          <p className="text-[11px] text-[#64748B] font-mono">
            {r.order.orderNumber}
          </p>
        </div>
      ),
    },
    {
      key: 'store',
      header: 'Üretici',
      minWidthClass: 'min-w-[180px]',
      render: (r) => (
        <div>
          <p className="font-bold text-[#0F172A]">{r.subOrder.storeName}</p>
          <p className="text-[11px] text-[#64748B]">
            {r.subOrder.artisanName} · {r.subOrder.artisanCity}
          </p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Müşteri',
      render: (r) => (
        <div>
          <p className="font-semibold text-[#0F172A]">
            {r.order.shippingAddress.fullName}
          </p>
          <p className="text-[11px] text-[#64748B]">
            {r.subOrder.items.reduce((sum, i) => sum + i.quantity, 0)} ürün
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Alt Sipariş & Kargo',
      render: (r) => (
        <div className="space-y-1">
          <AdminStatusTag
            label={r.subOrder.status}
            tone={getStatusTone(r.subOrder.status)}
          />
          <p className="text-[11px] text-[#64748B]">
            {r.subOrder.shippingStatus}
          </p>
        </div>
      ),
    },
    {
      key: 'payout',
      header: 'Tutar / Hakediş',
      align: 'right',
      render: (r) => (
        <div className="tabular-nums">
          <p className="font-bold text-[#0F172A]">
            {formatKurusTRY(r.subOrder.financials.adjustedPayableTotalKurus)}
          </p>
          <p className="text-[11px] text-[#166534]">
            Net: {formatKurusTRY(r.subOrder.financials.vendorNetPayoutKurus)}
          </p>
        </div>
      ),
    },
    {
      key: 'inspect',
      header: 'İşlem',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedOrderId(r.order.id);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>İncele</span>
        </button>
      ),
    },
  ];

  const counts = {
    'ana-siparisler': orders.length,
    'alt-siparisler': flatSubOrders.length,
    'iptal-iade': afterSalesRows.length,
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
          Sipariş Yönetimi
        </h1>
        <p className="text-xs text-[#475569] mt-0.5">
          Mevcut MasterOrder / SubOrder ticaret mimarisi üzerinden çok satıcılı
          siparişleri, kargo akışlarını ve iptal/iade taleplerini yönetin.
        </p>
      </div>

      {/* Sub-view Tabs */}
      <div
        role="tablist"
        aria-label="Sipariş sekmeleri"
        className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-2.5"
      >
        {ORDER_TABS.map((tab) => {
          const isActive = normalizedSubView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChangeSubView(tab.id)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-bold transition-colors inline-flex items-center gap-1.5 ${
                isActive
                  ? 'bg-[#0F172A] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#334155] border border-[#CBD5E1] hover:bg-[#F1F5F9]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-[4px] ${
                  isActive
                    ? 'bg-[#334155] text-[#FFFFFF]'
                    : 'bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                {counts[tab.id]}
              </span>
            </button>
          );
        })}
      </div>

      {!canEditOrder && (
        <AdminPermissionNotice
          requiredPermission="siparisler:edit"
          roleName={session.role.name}
        />
      )}

      {normalizedSubView === 'ana-siparisler' ? (
        <AdminDataTable
          rows={filteredMasterOrders}
          columns={masterColumns}
          rowKey={(o) => o.id}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Sipariş no, müşteri adı veya üretici ara..."
          selectedRowId={selectedOrderId}
          onRowClick={(o) => setSelectedOrderId(o.id)}
          filterSlot={
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              aria-label="Ödeme durumu filtresi"
              className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
            >
              <option value="all">Tüm Ödeme Durumları</option>
              <option value="verified">Ödeme Doğrulandı</option>
              <option value="pending">Ödeme Bekleniyor</option>
              <option value="failed">Ödeme Başarısız</option>
            </select>
          }
          emptyTitle="Sipariş kaydı bulunamadı"
          emptyDescription="Mevcut filtrelere uygun ana sipariş yer almıyor."
        />
      ) : (
        <AdminDataTable
          rows={filteredSubOrders}
          columns={subColumns}
          rowKey={(r) => r.id}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Alt sipariş no, üretici veya müşteri ara..."
          onRowClick={(r) => setSelectedOrderId(r.order.id)}
          filterSlot={
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              aria-label="Ödeme durumu filtresi"
              className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
            >
              <option value="all">Tüm Ödeme Durumları</option>
              <option value="verified">Ödeme Doğrulandı</option>
              <option value="pending">Ödeme Bekleniyor</option>
              <option value="failed">Ödeme Başarısız</option>
            </select>
          }
          emptyTitle={
            normalizedSubView === 'iptal-iade'
              ? 'Aktif iptal veya iade talebi yok'
              : 'Alt sipariş kaydı bulunamadı'
          }
          emptyDescription="Yeni sipariş veya satış sonrası talepler oluştuğunda burada listelenir."
        />
      )}

      {/* MasterOrder & SubOrder Inspection Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedOrder)}
        title={
          selectedOrder ? `Sipariş ${selectedOrder.orderNumber}` : 'Sipariş Detayı'
        }
        subtitle={
          selectedOrder
            ? `${selectedOrder.createdAt} · ${selectedOrder.subOrders.length} Üretici Alt Siparişi`
            : undefined
        }
        onClose={() => setSelectedOrderId(null)}
        widthClass="max-w-3xl"
      >
        {selectedOrder && (() => {
          const payInfo = getOrderPaymentStatusInfo(selectedOrder);
          const masterStatus = deriveMasterOrderStatus(selectedOrder);
          return (
            <>
              {/* Header Status & Financials */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                <div className="flex flex-wrap items-center gap-2">
                  <AdminStatusTag
                    label={masterStatus}
                    tone={getStatusTone(masterStatus)}
                  />
                  <AdminStatusTag
                    label={payInfo.label}
                    tone={
                      payInfo.code === 'verified'
                        ? 'success'
                        : payInfo.code === 'failed'
                          ? 'danger'
                          : 'warning'
                    }
                  />
                </div>
                <span className="text-[11px] font-mono text-[#64748B]">
                  Ref: {selectedOrder.paymentGateway.transactionRef}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                  <p className="text-[11px] font-bold uppercase text-[#64748B]">
                    Ödenen Toplam
                  </p>
                  <p className="text-sm font-extrabold text-[#0F172A] tabular-nums mt-1">
                    {formatKurusTRY(
                      selectedOrder.financials.adjustedGrandTotalKurus
                    )}
                  </p>
                </div>
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                  <p className="text-[11px] font-bold uppercase text-[#64748B]">
                    Platform Komisyonu
                  </p>
                  <p className="text-sm font-extrabold text-[#1E40AF] tabular-nums mt-1">
                    {formatKurusTRY(
                      selectedOrder.financials.adjustedPlatformCommissionKurus
                    )}
                  </p>
                </div>
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                  <p className="text-[11px] font-bold uppercase text-[#64748B]">
                    Üretici Hakedişi
                  </p>
                  <p className="text-sm font-extrabold text-[#166534] tabular-nums mt-1">
                    {formatKurusTRY(
                      selectedOrder.financials.adjustedVendorNetPayoutKurus
                    )}
                  </p>
                </div>
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                  <p className="text-[11px] font-bold uppercase text-[#64748B]">
                    İade / İptal Tutarı
                  </p>
                  <p className="text-sm font-extrabold text-[#991B1B] tabular-nums mt-1">
                    {formatKurusTRY(
                      selectedOrder.financials.cancelledTotalKurus +
                        selectedOrder.financials.refundedTotalKurus
                    )}
                  </p>
                </div>
              </div>

              {/* Customer & Address */}
              <div className="border border-[#E2E8F0] rounded-[8px] p-3.5 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-extrabold uppercase tracking-[0.05em] text-[#0F172A]">
                  <User className="w-3.5 h-3.5" />
                  <span>Müşteri ve Teslimat Bilgileri</span>
                </div>
                <p className="text-[#0F172A] font-semibold">
                  {selectedOrder.shippingAddress.fullName} ·{' '}
                  {selectedOrder.shippingAddress.phone}
                </p>
                <p className="text-[#475569]">
                  {selectedOrder.shippingAddress.addressLine},{' '}
                  {selectedOrder.shippingAddress.district} /{' '}
                  {selectedOrder.shippingAddress.city}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Ödeme Yöntemi: {selectedOrder.paymentGateway.methodLabel} · Fatura:{' '}
                  {selectedOrder.invoiceInfo.invoiceType} (
                  {selectedOrder.invoiceInfo.fullNameOrTitle})
                </p>
              </div>

              {/* Vendor Sub-Orders Breakdown */}
              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A] flex items-center gap-1.5">
                  <Package className="w-4 h-4" />
                  <span>
                    Üretici Alt Siparişleri ({selectedOrder.subOrders.length})
                  </span>
                </h3>

                {selectedOrder.subOrders.map((sub) => {
                  const allowedNext =
                    ALLOWED_SUBORDER_TRANSITIONS[sub.status] ?? [];
                  return (
                    <div
                      key={sub.id}
                      className="border border-[#CBD5E1] rounded-[8px] overflow-hidden bg-[#FFFFFF]"
                    >
                      <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-[#0F172A]">
                            {sub.storeName}{' '}
                            <span className="font-mono text-[11px] font-normal text-[#64748B]">
                              ({sub.subOrderNumber})
                            </span>
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {sub.artisanName} · {sub.artisanCity} ·{' '}
                            {sub.carrierName}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <AdminStatusTag
                            label={sub.status}
                            tone={getStatusTone(sub.status)}
                          />
                        </div>
                      </div>

                      <div className="p-4 space-y-3 text-xs">
                        {/* Items */}
                        <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-[6px]">
                          {sub.items.map((item) => (
                            <div
                              key={item.id}
                              className="p-2.5 flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={item.productImage}
                                  alt={item.productTitle}
                                  className="w-8 h-8 rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="font-bold text-[#0F172A] truncate">
                                    {item.productTitle}
                                  </p>
                                  <p className="text-[11px] text-[#64748B]">
                                    {item.quantity} adet ×{' '}
                                    {formatKurusTRY(item.unitPriceKurus)} ·{' '}
                                    {item.itemStatus}
                                  </p>
                                </div>
                              </div>
                              <span className="font-bold text-[#0F172A] tabular-nums shrink-0">
                                {formatKurusTRY(item.lineTotalKurus)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Shipping & Financial Line */}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] px-3 py-2">
                          <span className="inline-flex items-center gap-1.5">
                            <Truck className="w-3.5 h-3.5" />
                            <span>
                              Kargo: <strong>{sub.shippingStatus}</strong>
                              {sub.trackingCode
                                ? ` · Takip: ${sub.trackingCode}`
                                : ' · Takip kodu henüz girilmedi'}
                            </span>
                          </span>
                          <span className="tabular-nums font-semibold text-[#0F172A]">
                            Net Hakediş:{' '}
                            {formatKurusTRY(sub.financials.vendorNetPayoutKurus)}
                          </span>
                        </div>

                        {/* After-Sales Requests */}
                        {sub.afterSalesRequests &&
                          sub.afterSalesRequests.length > 0 && (
                            <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[6px] p-2.5 space-y-1.5">
                              <p className="font-bold text-[#92400E] flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>
                                  İptal / İade Talepleri (
                                  {sub.afterSalesRequests.length})
                                </span>
                              </p>
                              {sub.afterSalesRequests.map((req) => (
                                <div
                                  key={req.id}
                                  className="text-[11px] text-[#78350F] border-t border-[#FDE68A] pt-1.5"
                                >
                                  <p className="font-semibold">
                                    {req.type === 'cancel' ? 'İptal Talebi' : 'İade Talebi'}{' '}
                                    · {req.status} · {req.requestedAt}
                                  </p>
                                  <p>Gerekçe: {req.reason}</p>
                                  {req.affectedAmountKurus > 0 && (
                                    <p className="tabular-nums">
                                      Etkilenen Tutar:{' '}
                                      {formatKurusTRY(req.affectedAmountKurus)}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                        {/* Admin Status Transition Action (RBAC-Guarded) */}
                        {allowedNext.length > 0 && (
                          <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#334155] flex items-center gap-1">
                                <RefreshCw className="w-3 h-3" />
                                <span>Yönetici Durum Güncellemesi</span>
                              </span>
                              {!canEditOrder && (
                                <span className="text-[11px] text-[#92400E]">
                                  Salt okunur (siparisler:edit gerekli)
                                </span>
                              )}
                            </div>

                            {canEditOrder && (
                              <div className="space-y-2">
                                <input
                                  type="text"
                                  value={statusNoteBySubId[sub.id] ?? ''}
                                  onChange={(e) =>
                                    setStatusNoteBySubId((prev) => ({
                                      ...prev,
                                      [sub.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="İsteğe bağlı yönetici işlem notu..."
                                  className="w-full px-2.5 py-1.5 rounded-[6px] border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                                />
                                <div className="flex flex-wrap gap-1.5">
                                  {allowedNext.map((nextStatus) => (
                                    <button
                                      key={nextStatus}
                                      type="button"
                                      onClick={() => {
                                        onAdminUpdateSubOrderStatus(
                                          selectedOrder.id,
                                          sub.id,
                                          nextStatus,
                                          statusNoteBySubId[sub.id]?.trim() ||
                                            undefined
                                        );
                                        setStatusNoteBySubId((prev) => ({
                                          ...prev,
                                          [sub.id]: '',
                                        }));
                                      }}
                                      className="px-2.5 py-1.5 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] hover:bg-[#0F172A] hover:text-[#FFFFFF] hover:border-[#0F172A] text-[11px] font-bold text-[#0F172A] transition-colors"
                                    >
                                      → {nextStatus}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          );
        })()}
      </AdminDetailDrawer>
    </div>
  );
};

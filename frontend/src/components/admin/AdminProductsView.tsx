import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, Layers, PackageCheck, XCircle } from 'lucide-react';
import {
  AdminProductModerationRow,
  AdminProductModerationStatus,
  AdminUserSession,
} from '../../types/admin';
import { hasAdminPermission } from '../../utils/adminRbac';
import { formatTRY } from '../../utils/commerce';
import {
  AdminConfirmModal,
  AdminDataTable,
  AdminDetailDrawer,
  AdminPermissionNotice,
  AdminStatusTag,
  AdminStatusTone,
  AdminTableColumn,
} from './shared/AdminPrimitives';

interface AdminProductsViewProps {
  session: AdminUserSession;
  productRows: AdminProductModerationRow[];
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
  onApproveProduct: (productId: string) => void;
  onRejectProduct: (productId: string, reason: string) => void;
}

const MODERATION_STATUS_META: Record<
  AdminProductModerationStatus,
  { label: string; tone: AdminStatusTone }
> = {
  approved: { label: 'Yayında (Onaylı)', tone: 'success' },
  pending: { label: 'Onay Bekliyor', tone: 'warning' },
  rejected: { label: 'Reddedildi', tone: 'danger' },
};

const PRODUCT_TABS: Array<{
  id: string;
  label: string;
  status?: AdminProductModerationStatus;
}> = [
  { id: 'tumu', label: 'Tüm Ürünler' },
  { id: 'bekleyenler', label: 'Onay Bekleyenler', status: 'pending' },
  { id: 'yayinda', label: 'Yayındaki Ürünler', status: 'approved' },
  { id: 'reddedilenler', label: 'Reddedilenler', status: 'rejected' },
];

export const AdminProductsView: React.FC<AdminProductsViewProps> = ({
  session,
  productRows,
  activeSubView,
  onChangeSubView,
  onApproveProduct,
  onRejectProduct,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [storeFilter, setStoreFilter] = useState('all');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null
  );
  const [rejectTarget, setRejectTarget] =
    useState<AdminProductModerationRow | null>(null);

  const canApprove = hasAdminPermission(session, 'urunler', 'approve');
  const canReject = hasAdminPermission(session, 'urunler', 'reject');

  const normalizedSubView = PRODUCT_TABS.some((t) => t.id === activeSubView)
    ? activeSubView
    : 'tumu';

  const categories = useMemo(
    () =>
      Array.from(
        new Set(productRows.map((r) => r.product.categoryLabel))
      ).sort((a, b) => a.localeCompare(b, 'tr')),
    [productRows]
  );

  const storeNames = useMemo(
    () =>
      Array.from(new Set(productRows.map((r) => r.product.storeName))).sort(
        (a, b) => a.localeCompare(b, 'tr')
      ),
    [productRows]
  );

  const counts = useMemo(
    () => ({
      tumu: productRows.length,
      bekleyenler: productRows.filter((r) => r.moderation.status === 'pending')
        .length,
      yayinda: productRows.filter((r) => r.moderation.status === 'approved')
        .length,
      reddedilenler: productRows.filter(
        (r) => r.moderation.status === 'rejected'
      ).length,
    }),
    [productRows]
  );

  const filteredRows = useMemo(() => {
    const activeTab = PRODUCT_TABS.find((t) => t.id === normalizedSubView);
    const q = search.trim().toLocaleLowerCase('tr');

    return productRows.filter((row) => {
      if (activeTab?.status && row.moderation.status !== activeTab.status) {
        return false;
      }
      if (
        categoryFilter !== 'all' &&
        row.product.categoryLabel !== categoryFilter
      ) {
        return false;
      }
      if (storeFilter !== 'all' && row.product.storeName !== storeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.product.title.toLocaleLowerCase('tr').includes(q) ||
        row.product.storeName.toLocaleLowerCase('tr').includes(q) ||
        row.product.subCraft.toLocaleLowerCase('tr').includes(q) ||
        row.product.id.toLocaleLowerCase('tr').includes(q)
      );
    });
  }, [productRows, normalizedSubView, categoryFilter, storeFilter, search]);

  const selectedRow = useMemo(
    () => productRows.find((r) => r.product.id === selectedProductId) ?? null,
    [productRows, selectedProductId]
  );

  const columns: AdminTableColumn<AdminProductModerationRow>[] = [
    {
      key: 'product',
      header: 'Ürün',
      minWidthClass: 'min-w-[260px]',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <img
            src={row.product.image}
            alt={row.product.title}
            className="w-9 h-9 rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
          />
          <div className="min-w-0">
            <p className="font-bold text-[#0F172A] truncate max-w-[260px]">
              {row.product.title}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              {row.product.categoryLabel} · {row.product.subCraft}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'store',
      header: 'Üretici / Mağaza',
      minWidthClass: 'min-w-[180px]',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#0F172A] truncate max-w-[190px]">
            {row.product.storeName}
          </p>
          <p className="text-[11px] text-[#64748B]">{row.product.artisanName}</p>
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Fiyat',
      align: 'right',
      render: (row) => (
        <span className="font-bold text-[#0F172A] tabular-nums whitespace-nowrap">
          {formatTRY(row.product.price)}
        </span>
      ),
    },
    {
      key: 'stock',
      header: 'Stok / Tür',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#0F172A] tabular-nums">
            {typeof row.product.stock === 'number'
              ? `${row.product.stock} adet`
              : 'Siparişe Özel'}
          </p>
          <p className="text-[11px] text-[#64748B]">
            {row.product.productionType}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Moderasyon Durumu',
      render: (row) => {
        const meta = MODERATION_STATUS_META[row.moderation.status];
        return <AdminStatusTag label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'actions',
      header: 'İşlem',
      align: 'right',
      render: (row) => (
        <div
          className="flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setSelectedProductId(row.product.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>İncele</span>
          </button>
          {row.moderation.status !== 'approved' && canApprove && (
            <button
              type="button"
              onClick={() => onApproveProduct(row.product.id)}
              className="px-2.5 py-1 rounded-[6px] bg-[#16A34A] hover:bg-[#15803D] text-[#FFFFFF] text-[11px] font-bold"
            >
              Onayla
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
          Ürün Moderasyonu
        </h1>
        <p className="text-xs text-[#475569] mt-0.5">
          El emeği standartları, görsel kalitesi ve malzeme beyanlarına göre
          ürünleri onaylayın veya gerekçeli olarak reddedin.
        </p>
      </div>

      {/* Sub-view Tabs */}
      <div
        role="tablist"
        aria-label="Ürün moderasyon sekmeleri"
        className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-2.5"
      >
        {PRODUCT_TABS.map((tab) => {
          const isActive = normalizedSubView === tab.id;
          const tabCount = counts[tab.id as keyof typeof counts] ?? 0;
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
                {tabCount}
              </span>
            </button>
          );
        })}
      </div>

      {!canApprove && !canReject && (
        <AdminPermissionNotice
          requiredPermission="urunler:approve / urunler:reject"
          roleName={session.role.name}
        />
      )}

      <AdminDataTable
        rows={filteredRows}
        columns={columns}
        rowKey={(r) => r.product.id}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Ürün adı, zanaat dalı, mağaza veya ürün kodu ara..."
        selectedRowId={selectedProductId}
        onRowClick={(row) => setSelectedProductId(row.product.id)}
        filterSlot={
          <>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Kategori filtresi"
              className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
            >
              <option value="all">Tüm Kategoriler</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <select
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              aria-label="Üretici filtresi"
              className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
            >
              <option value="all">Tüm Üreticiler</option>
              {storeNames.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </>
        }
        emptyTitle="Eşleşen ürün bulunamadı"
        emptyDescription="Filtreleri değiştirerek diğer ürünleri görüntüleyebilirsiniz."
      />

      {/* Product Moderation Detail Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedRow)}
        title={selectedRow?.product.title ?? ''}
        subtitle={
          selectedRow
            ? `${selectedRow.product.storeName} · Kod: ${selectedRow.product.id}`
            : undefined
        }
        onClose={() => setSelectedProductId(null)}
        footer={
          selectedRow ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#64748B]">
                Onaylanan ürünler Çarşı kataloğunda yayına alınır.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canReject}
                  onClick={() => setRejectTarget(selectedRow)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reddet (Gerekçeli)</span>
                </button>
                {selectedRow.moderation.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={!canApprove}
                    onClick={() => onApproveProduct(selectedRow.product.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#16A34A] hover:bg-[#15803D] text-[#FFFFFF] text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Ürünü Onayla ve Yayına Al</span>
                  </button>
                )}
              </div>
            </div>
          ) : null
        }
      >
        {selectedRow && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
              <AdminStatusTag
                label={MODERATION_STATUS_META[selectedRow.moderation.status].label}
                tone={MODERATION_STATUS_META[selectedRow.moderation.status].tone}
              />
              <span className="text-[11px] text-[#475569] tabular-nums">
                Gönderim: {selectedRow.moderation.submittedAt}
                {selectedRow.moderation.reviewedBy
                  ? ` · İnceleyen: ${selectedRow.moderation.reviewedBy}`
                  : ''}
              </span>
            </div>

            {selectedRow.moderation.rejectionReason && (
              <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] p-3 text-xs text-[#991B1B]">
                <p className="font-bold">Kayıtlı Red Gerekçesi</p>
                <p className="mt-1 leading-relaxed">
                  {selectedRow.moderation.rejectionReason}
                </p>
              </div>
            )}

            {/* Product Photo & Core Specs */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-5">
                <img
                  src={selectedRow.product.image}
                  alt={selectedRow.product.title}
                  className="w-full aspect-[4/3] object-cover rounded-[8px] border border-[#E2E8F0]"
                />
              </div>
              <div className="sm:col-span-7 space-y-2 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Satış Fiyatı</span>
                  <span className="font-extrabold text-sm text-[#0F172A] tabular-nums">
                    {formatTRY(selectedRow.product.price)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Kategori / Zanaat</span>
                  <span className="font-semibold text-[#0F172A]">
                    {selectedRow.product.categoryLabel} ·{' '}
                    {selectedRow.product.subCraft}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Üretim Türü</span>
                  <span className="font-semibold text-[#0F172A]">
                    {selectedRow.product.productionType}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-[#E2E8F0]">
                  <span className="text-[#64748B]">Hazırlama &amp; Kargo</span>
                  <span className="font-semibold text-[#0F172A]">
                    {selectedRow.product.craftPrepTime} /{' '}
                    {selectedRow.product.shippingTime}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-[#64748B]">Stok</span>
                  <span className="font-semibold text-[#0F172A] tabular-nums">
                    {typeof selectedRow.product.stock === 'number'
                      ? `${selectedRow.product.stock} adet`
                      : 'Sipariş üzerine'}
                  </span>
                </div>
              </div>
            </div>

            {/* Craftsmanship & Material Details */}
            <div className="border border-[#E2E8F0] rounded-[8px] p-4 space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0F172A]" />
                <h3 className="text-xs font-extrabold uppercase tracking-[0.05em] text-[#0F172A]">
                  Malzeme, Ölçü ve Usta Beyanı
                </h3>
              </div>
              <p className="text-[#334155]">
                <span className="text-[#64748B]">Malzeme:</span>{' '}
                <strong>{selectedRow.product.material}</strong>
              </p>
              <p className="text-[#334155]">
                <span className="text-[#64748B]">Ölçüler:</span>{' '}
                <strong>{selectedRow.product.dimensions}</strong>
              </p>
              <p className="text-[#475569] leading-relaxed pt-2 border-t border-[#E2E8F0]">
                {selectedRow.product.description}
              </p>
              {selectedRow.moderation.qualityScoreNote && (
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] p-2.5 flex items-start gap-2 text-[11px] text-[#334155]">
                  <PackageCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                  <span>
                    <strong>Ön Kontrol Notu:</strong>{' '}
                    {selectedRow.moderation.qualityScoreNote}
                  </span>
                </div>
              )}
            </div>
          </>
        )}
      </AdminDetailDrawer>

      {/* Mandatory Rejection Reason Modal */}
      <AdminConfirmModal
        open={Boolean(rejectTarget)}
        title="Ürünü Moderasyon Reddi ile İşaretle"
        description={
          rejectTarget
            ? `"${rejectTarget.product.title}" ürünü reddedilecek, yayından kaldırılacak ve red gerekçesi üreticiye/denetim kaydına kaydedilecektir.`
            : ''
        }
        confirmLabel="Reddet ve Gerekçeyi Kaydet"
        confirmTone="danger"
        requireReason
        reasonLabel="Red Gerekçesi (Zorunlu)"
        reasonPlaceholder="Örn: El işçiliği detay fotoğrafı eksik veya malzeme açıklaması yetersiz..."
        onCancel={() => setRejectTarget(null)}
        onConfirm={(reason) => {
          if (!rejectTarget) return;
          onRejectProduct(rejectTarget.product.id, reason);
          setRejectTarget(null);
        }}
      />
    </div>
  );
};

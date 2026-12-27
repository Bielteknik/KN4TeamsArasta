import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileCheck2,
  Mail,
  MapPin,
  PauseCircle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  AdminUserSession,
  AdminVendorStatus,
  AdminVendorViewRow,
} from '../../types/admin';
import { hasAdminPermission } from '../../utils/adminRbac';
import { formatKurusTRY } from '../../utils/commerce';
import {
  AdminConfirmModal,
  AdminDataTable,
  AdminDetailDrawer,
  AdminPermissionNotice,
  AdminStatusTag,
  AdminStatusTone,
  AdminTableColumn,
} from './shared/AdminPrimitives';

interface AdminVendorsViewProps {
  session: AdminUserSession;
  vendorRows: AdminVendorViewRow[];
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
  onApproveVendor: (storeId: string) => void;
  onRejectVendor: (storeId: string, reason: string) => void;
  onSuspendVendor: (storeId: string, reason: string) => void;
  onReactivateVendor: (storeId: string) => void;
}

const VENDOR_STATUS_META: Record<
  AdminVendorStatus,
  { label: string; tone: AdminStatusTone }
> = {
  approved: { label: 'Onaylandı', tone: 'success' },
  pending: { label: 'Başvuru Bekliyor', tone: 'warning' },
  rejected: { label: 'Reddedildi', tone: 'danger' },
  suspended: { label: 'Askıya Alındı', tone: 'neutral' },
};

const SUBVIEW_TABS: Array<{
  id: string;
  label: string;
  filterStatus?: AdminVendorStatus;
}> = [
  { id: 'tumu', label: 'Üretici Listesi' },
  { id: 'bekleyenler', label: 'Başvuru Bekleyenler', filterStatus: 'pending' },
  { id: 'onaylananlar', label: 'Onaylananlar', filterStatus: 'approved' },
  { id: 'reddedilenler', label: 'Reddedilenler', filterStatus: 'rejected' },
  {
    id: 'askiya-alinanlar',
    label: 'Askıya Alınanlar',
    filterStatus: 'suspended',
  },
];

export const AdminVendorsView: React.FC<AdminVendorsViewProps> = ({
  session,
  vendorRows,
  activeSubView,
  onChangeSubView,
  onApproveVendor,
  onRejectVendor,
  onSuspendVendor,
  onReactivateVendor,
}) => {
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [modalAction, setModalAction] = useState<{
    type: 'reject' | 'suspend';
    row: AdminVendorViewRow;
  } | null>(null);

  const canApprove = hasAdminPermission(session, 'ureticiler', 'approve');
  const canReject = hasAdminPermission(session, 'ureticiler', 'reject');

  const normalizedSubView = SUBVIEW_TABS.some((t) => t.id === activeSubView)
    ? activeSubView
    : 'tumu';

  const cities = useMemo(
    () =>
      Array.from(new Set(vendorRows.map((v) => v.store.city))).sort((a, b) =>
        a.localeCompare(b, 'tr')
      ),
    [vendorRows]
  );

  const counts = useMemo(
    () => ({
      tumu: vendorRows.length,
      bekleyenler: vendorRows.filter((v) => v.governance.status === 'pending')
        .length,
      onaylananlar: vendorRows.filter((v) => v.governance.status === 'approved')
        .length,
      reddedilenler: vendorRows.filter(
        (v) => v.governance.status === 'rejected'
      ).length,
      'askiya-alinanlar': vendorRows.filter(
        (v) => v.governance.status === 'suspended'
      ).length,
    }),
    [vendorRows]
  );

  const filteredRows = useMemo(() => {
    const activeTab = SUBVIEW_TABS.find((t) => t.id === normalizedSubView);
    const q = search.trim().toLocaleLowerCase('tr');
    return vendorRows.filter((row) => {
      if (
        activeTab?.filterStatus &&
        row.governance.status !== activeTab.filterStatus
      ) {
        return false;
      }
      if (cityFilter !== 'all' && row.store.city !== cityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.store.storeName.toLocaleLowerCase('tr').includes(q) ||
        row.store.artisanName.toLocaleLowerCase('tr').includes(q) ||
        row.store.specialty.toLocaleLowerCase('tr').includes(q) ||
        row.governance.applicationNumber.toLocaleLowerCase('tr').includes(q) ||
        row.store.city.toLocaleLowerCase('tr').includes(q)
      );
    });
  }, [vendorRows, normalizedSubView, cityFilter, search]);

  const selectedRow = useMemo(
    () => vendorRows.find((r) => r.store.id === selectedStoreId) ?? null,
    [vendorRows, selectedStoreId]
  );

  const columns: AdminTableColumn<AdminVendorViewRow>[] = [
    {
      key: 'vendor',
      header: 'Üretici / Atölye',
      minWidthClass: 'min-w-[240px]',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <img
            src={row.store.profileImage}
            alt={row.store.storeName}
            className="w-8 h-8 rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
          />
          <div className="min-w-0">
            <p className="font-bold text-[#0F172A] truncate">
              {row.store.storeName}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              {row.store.artisanName} · {row.governance.applicationNumber}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'region',
      header: 'Şehir & Uzmanlık',
      minWidthClass: 'min-w-[180px]',
      render: (row) => (
        <div>
          <p className="font-semibold text-[#0F172A]">{row.store.city}</p>
          <p className="text-[11px] text-[#64748B] truncate max-w-[200px]">
            {row.store.specialty}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Durum',
      render: (row) => {
        const meta = VENDOR_STATUS_META[row.governance.status];
        return <AdminStatusTag label={meta.label} tone={meta.tone} />;
      },
    },
    {
      key: 'products',
      header: 'Ürün',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums font-semibold text-[#0F172A]">
          {row.activeProductCount} / {row.productCount}
        </span>
      ),
    },
    {
      key: 'sales',
      header: 'Satış Hacmi',
      align: 'right',
      render: (row) => (
        <div className="tabular-nums">
          <p className="font-bold text-[#0F172A]">
            {formatKurusTRY(row.grossSalesKurus)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            {row.subOrderCount} alt sipariş
          </p>
        </div>
      ),
    },
    {
      key: 'appliedAt',
      header: 'Başvuru Tarihi',
      render: (row) => (
        <span className="text-[11px] text-[#475569] whitespace-nowrap tabular-nums">
          {row.governance.appliedAt}
        </span>
      ),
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
            onClick={() => setSelectedStoreId(row.store.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>İncele</span>
          </button>
          {row.governance.status === 'pending' && canApprove && (
            <button
              type="button"
              onClick={() => onApproveVendor(row.store.id)}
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
            Üretici Yönetimi
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            Atölye başvurularını inceleyin, belge doğrulamalarını kontrol edin;
            üretici onay, red ve askıya alma işlemlerini yürütün.
          </p>
        </div>
      </div>

      {/* Sub-view Filter Tabs */}
      <div
        role="tablist"
        aria-label="Üretici durum sekmeleri"
        className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-2.5"
      >
        {SUBVIEW_TABS.map((tab) => {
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
          requiredPermission="ureticiler:approve / ureticiler:reject"
          roleName={session.role.name}
        />
      )}

      <AdminDataTable
        rows={filteredRows}
        columns={columns}
        rowKey={(r) => r.store.id}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Üretici adı, usta, şehir veya başvuru no ara..."
        selectedRowId={selectedStoreId}
        onRowClick={(row) => setSelectedStoreId(row.store.id)}
        filterSlot={
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="Şehir filtresi"
            className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
          >
            <option value="all">Tüm Şehirler</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        }
        emptyTitle="Eşleşen üretici bulunamadı"
        emptyDescription="Filtreyi sıfırlayarak diğer üretici durumlarını inceleyebilirsiniz."
      />

      {/* Vendor Detail & Application Review Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedRow)}
        title={selectedRow?.store.storeName ?? ''}
        subtitle={
          selectedRow
            ? `${selectedRow.store.artisanName} · ${selectedRow.governance.applicationNumber}`
            : undefined
        }
        onClose={() => setSelectedStoreId(null)}
        footer={
          selectedRow ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#64748B]">
                Tüm aksiyonlar Denetim Kayıtlarına yazılır.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {selectedRow.governance.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      disabled={!canReject}
                      onClick={() =>
                        setModalAction({ type: 'reject', row: selectedRow })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Başvuruyu Reddet</span>
                    </button>
                    <button
                      type="button"
                      disabled={!canApprove}
                      onClick={() => onApproveVendor(selectedRow.store.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#16A34A] hover:bg-[#15803D] text-[#FFFFFF] text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Üreticiyi Onayla</span>
                    </button>
                  </>
                )}

                {selectedRow.governance.status === 'approved' && (
                  <button
                    type="button"
                    disabled={!canReject}
                    onClick={() =>
                      setModalAction({ type: 'suspend', row: selectedRow })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>Üreticiyi Askıya Al</span>
                  </button>
                )}

                {(selectedRow.governance.status === 'suspended' ||
                  selectedRow.governance.status === 'rejected') && (
                  <button
                    type="button"
                    disabled={!canApprove}
                    onClick={() => onReactivateVendor(selectedRow.store.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Onayla ve Tekrar Aktifleştir</span>
                  </button>
                )}
              </div>
            </div>
          ) : null
        }
      >
        {selectedRow && (
          <>
            {/* Status & Quick Metrics */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <AdminStatusTag
                  label={VENDOR_STATUS_META[selectedRow.governance.status].label}
                  tone={VENDOR_STATUS_META[selectedRow.governance.status].tone}
                />
                <span className="text-xs text-[#64748B]">
                  Başvuru: {selectedRow.governance.appliedAt}
                </span>
              </div>
              {selectedRow.governance.reviewedBy && (
                <span className="text-[11px] text-[#475569]">
                  Son İnceleme: <strong>{selectedRow.governance.reviewedBy}</strong>{' '}
                  ({selectedRow.governance.reviewedAt})
                </span>
              )}
            </div>

            {selectedRow.governance.rejectionReason && (
              <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] p-3 text-xs text-[#991B1B]">
                <p className="font-bold">Red Gerekçesi</p>
                <p className="mt-1 leading-relaxed">
                  {selectedRow.governance.rejectionReason}
                </p>
              </div>
            )}

            {selectedRow.governance.suspensionReason && (
              <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-[8px] p-3 text-xs text-[#92400E]">
                <p className="font-bold">Askıya Alma Gerekçesi</p>
                <p className="mt-1 leading-relaxed">
                  {selectedRow.governance.suspensionReason}
                </p>
              </div>
            )}

            {/* Profile Card */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                <p className="text-[11px] font-bold uppercase text-[#64748B]">
                  Satış Hacmi
                </p>
                <p className="text-base font-extrabold text-[#0F172A] tabular-nums mt-1">
                  {formatKurusTRY(selectedRow.grossSalesKurus)}
                </p>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                <p className="text-[11px] font-bold uppercase text-[#64748B]">
                  Net Hakediş
                </p>
                <p className="text-base font-extrabold text-[#166534] tabular-nums mt-1">
                  {formatKurusTRY(selectedRow.netPayoutKurus)}
                </p>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                <p className="text-[11px] font-bold uppercase text-[#64748B]">
                  Katalog Ürün
                </p>
                <p className="text-base font-extrabold text-[#0F172A] tabular-nums mt-1">
                  {selectedRow.activeProductCount} Yayında /{' '}
                  {selectedRow.productCount}
                </p>
              </div>
            </div>

            {/* Atelier Information */}
            <div className="border border-[#E2E8F0] rounded-[8px] p-4 space-y-2.5 text-xs">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.05em] text-[#0F172A]">
                Atölye ve Başvuru Bilgileri
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <p className="flex items-center gap-1.5 text-[#334155]">
                  <MapPin className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>
                    {selectedRow.store.city} · {selectedRow.store.title}
                  </span>
                </p>
                <p className="flex items-center gap-1.5 text-[#334155]">
                  <Mail className="w-3.5 h-3.5 text-[#64748B]" />
                  <span className="truncate">
                    {selectedRow.governance.contactEmail}
                  </span>
                </p>
                <p className="text-[#334155]">
                  <span className="text-[#64748B]">Uzmanlık:</span>{' '}
                  <strong>{selectedRow.store.specialty}</strong>
                </p>
                <p className="text-[#334155]">
                  <span className="text-[#64748B]">Vergi / Muafiyet No:</span>{' '}
                  <strong className="font-mono">
                    {selectedRow.governance.taxNumberMasked}
                  </strong>
                </p>
                <p className="text-[#334155]">
                  <span className="text-[#64748B]">Ustalık Deneyimi:</span>{' '}
                  <strong className="tabular-nums">
                    {selectedRow.store.yearsOfCraft} yıl
                  </strong>
                </p>
                <p className="text-[#334155]">
                  <span className="text-[#64748B]">Yanıt Süresi:</span>{' '}
                  <strong>{selectedRow.store.responseTime}</strong>
                </p>
              </div>
              <p className="text-[#475569] leading-relaxed pt-2 border-t border-[#E2E8F0]">
                {selectedRow.store.shortDescription}
              </p>
              <p className="text-[11px] text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] p-2.5">
                <strong>Başvuru Notu:</strong>{' '}
                {selectedRow.governance.applicationNote}
              </p>
            </div>

            {/* Document Checklist */}
            <div className="border border-[#E2E8F0] rounded-[8px] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#0F172A]" />
                <h3 className="text-xs font-extrabold uppercase tracking-[0.05em] text-[#0F172A]">
                  Belge ve Doğrulama Kontrol Listesi (Demo)
                </h3>
              </div>
              <div className="divide-y divide-[#E2E8F0]">
                {selectedRow.governance.documents.map((doc) => (
                  <div
                    key={doc.label}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#0F172A]">
                        {doc.label}
                      </p>
                      {doc.note && (
                        <p className="text-[11px] text-[#92400E] mt-0.5">
                          {doc.note}
                        </p>
                      )}
                    </div>
                    <AdminStatusTag
                      label={doc.verified ? 'Doğrulandı' : 'Eksik / Bekliyor'}
                      tone={doc.verified ? 'success' : 'warning'}
                    />
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </AdminDetailDrawer>

      {/* Reject / Suspend Mandatory Reason Modal */}
      <AdminConfirmModal
        open={Boolean(modalAction)}
        title={
          modalAction?.type === 'reject'
            ? 'Üretici Başvurusunu Reddet'
            : 'Üretici Hesabını Askıya Al'
        }
        description={
          modalAction
            ? modalAction.type === 'reject'
              ? `"${modalAction.row.store.storeName}" üretici başvurusu reddedilecek ve gerekçe denetim kaydına işlenecektir.`
              : `"${modalAction.row.store.storeName}" mağazası geçici olarak askıya alınacaktır. Lütfen zorunlu gerekçeyi belirtiniz.`
            : ''
        }
        confirmLabel={
          modalAction?.type === 'reject'
            ? 'Reddet ve Kaydet'
            : 'Askıya Al ve Kaydet'
        }
        confirmTone="danger"
        requireReason
        onCancel={() => setModalAction(null)}
        onConfirm={(reason) => {
          if (!modalAction) return;
          if (modalAction.type === 'reject') {
            onRejectVendor(modalAction.row.store.id, reason);
          } else {
            onSuspendVendor(modalAction.row.store.id, reason);
          }
          setModalAction(null);
        }}
      />
    </div>
  );
};

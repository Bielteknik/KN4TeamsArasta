import React, { useMemo, useState } from 'react';
import { BarChart3, Download, Filter } from 'lucide-react';
import { CATEGORIES } from '../../data/mallData';
import {
  AdminCampaignUsageRecord,
  AdminFinancialLedgerEntry,
  AdminReportFilter,
  AdminReportResult,
  AdminReportType,
  AdminUserSession,
} from '../../types/admin';
import { ArtisanStore, MasterOrder, OrderStatus, Product } from '../../types/mall';
import { hasAdminPermission } from '../../utils/adminRbac';
import { generateAdminReport } from '../../utils/adminSecondaryServices';
import {
  AdminDataTable,
  AdminDemoNoticeBanner,
  AdminKpiCard,
  AdminPermissionNotice,
  AdminStatusTag,
  AdminTableColumn,
} from './shared/AdminPrimitives';

interface AdminReportsViewProps {
  session: AdminUserSession;
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
  orders: MasterOrder[];
  stores: ArtisanStore[];
  products: Product[];
  ledgerEntries: AdminFinancialLedgerEntry[];
  campaignUsages: AdminCampaignUsageRecord[];
  onExportReportCsv: (report: AdminReportResult) => void;
}

const REPORT_TABS: Array<{ id: AdminReportType; label: string }> = [
  { id: 'sales', label: 'Satış Raporu' },
  { id: 'orders', label: 'Sipariş Raporu' },
  { id: 'vendors', label: 'Üretici Performansı' },
  { id: 'products', label: 'Ürün Performansı' },
  { id: 'commission', label: 'Komisyon Raporu' },
  { id: 'returns', label: 'İade & İptal Raporu' },
  { id: 'campaigns', label: 'Kampanya Kullanımı' },
];

const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'Sipariş alındı',
  'Sipariş onaylandı',
  'Üretim bekliyor',
  'Üretimde',
  'Hazırlandı',
  'Kargoya verildi',
  'Dağıtımda',
  'Teslim edildi',
  'İptal talebi oluşturuldu',
  'İptal edildi',
  'İade talebi oluşturuldu',
  'İade sürecinde',
  'İade tamamlandı',
];

export const AdminReportsView: React.FC<AdminReportsViewProps> = ({
  session,
  activeSubView,
  onChangeSubView,
  orders,
  stores,
  products,
  ledgerEntries,
  campaignUsages,
  onExportReportCsv,
}) => {
  const reportType: AdminReportType = REPORT_TABS.some(
    (t) => t.id === activeSubView
  )
    ? (activeSubView as AdminReportType)
    : 'sales';

  const [filter, setFilter] = useState<AdminReportFilter>({
    dateFrom: '',
    dateTo: '',
    storeId: 'all',
    categorySlug: 'all',
    status: 'all',
  });
  const [search, setSearch] = useState('');

  const canExport = hasAdminPermission(session, 'raporlar', 'export');

  const report = useMemo(
    () =>
      generateAdminReport({
        reportType,
        filter,
        orders,
        stores,
        products,
        ledgerEntries,
        campaignUsages,
      }),
    [reportType, filter, orders, stores, products, ledgerEntries, campaignUsages]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    if (!q) return report.rows;
    return report.rows.filter((row) =>
      Object.values(row).some((val) =>
        String(val).toLocaleLowerCase('tr').includes(q)
      )
    );
  }, [report.rows, search]);

  const columns: AdminTableColumn<Record<string, string | number>>[] = useMemo(
    () =>
      report.columnKeys.map((colKey, idx) => ({
        key: colKey,
        header: report.headers[idx] ?? colKey,
        align:
          typeof report.rows[0]?.[colKey] === 'number' ||
          (report.headers[idx] ?? '').includes('TL') ||
          (report.headers[idx] ?? '').includes('Toplam') ||
          (report.headers[idx] ?? '').includes('Hakediş') ||
          (report.headers[idx] ?? '').includes('Komisyon') ||
          (report.headers[idx] ?? '').includes('Ciro')
            ? 'right'
            : 'left',
        render: (row) => (
          <span className="tabular-nums text-xs text-[#0F172A]">
            {String(row[colKey] ?? '—')}
          </span>
        ),
      })),
    [report.columnKeys, report.headers, report.rows]
  );

  const handleResetFilters = () => {
    setFilter({
      dateFrom: '',
      dateTo: '',
      storeId: 'all',
      categorySlug: 'all',
      status: 'all',
    });
    setSearch('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A]">
            Raporlama ve CSV Dışa Aktarım
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            Satış, sipariş, üretici, ürün, komisyon, iade/iptal ve kampanya
            raporları. Tüm veriler kaynak sipariş ve finans defterinden üretilir.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminStatusTag
            label={`Oluşturma: ${report.generatedAt}`}
            tone="neutral"
          />
          <button
            type="button"
            disabled={!canExport}
            onClick={() =>
              onExportReportCsv({
                ...report,
                rows: filteredRows,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV Dışa Aktar ({filteredRows.length} Satır)</span>
          </button>
        </div>
      </div>

      <AdminDemoNoticeBanner
        compact
        message="Raporlar mevcut tarayıcı oturumundaki sipariş, finans defteri ve kampanya verilerinden anlık olarak üretilir. CSV çıktısı ekranda görüntülenen kaynak rapor satırlarıyla birebir eşleşir ve denetim kaydına yazılır."
      />

      {!canExport && (
        <AdminPermissionNotice
          roleName={session.role.name}
          requiredPermission="raporlar:export"
        />
      )}

      {/* 7 Report Type Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-2">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeSubView(t.id)}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold transition-colors ${
              reportType === t.id
                ? 'bg-[#0F172A] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] text-[#475569] border border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#475569] inline-flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" />
            <span>Rapor Filtreleri</span>
          </span>
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-[11px] font-bold text-[#1E40AF] hover:underline"
          >
            Filtreleri Sıfırla
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Üretici / Mağaza
            </label>
            <select
              value={filter.storeId}
              onChange={(e) =>
                setFilter({ ...filter, storeId: e.target.value })
              }
              className="w-full h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]"
            >
              <option value="all">Tüm Üreticiler</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.storeName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Kategori
            </label>
            <select
              value={filter.categorySlug}
              onChange={(e) =>
                setFilter({ ...filter, categorySlug: e.target.value })
              }
              className="w-full h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]"
            >
              <option value="all">Tüm Kategoriler</option>
              {CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Sipariş Durumu
            </label>
            <select
              value={filter.status}
              onChange={(e) =>
                setFilter({ ...filter, status: e.target.value })
              }
              className="w-full h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]"
            >
              <option value="all">Tüm Durumlar</option>
              {ORDER_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Başlangıç Tarihi (Referans)
            </label>
            <input
              type="date"
              value={filter.dateFrom ?? ''}
              onChange={(e) =>
                setFilter({ ...filter, dateFrom: e.target.value })
              }
              className="w-full h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs tabular-nums"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
              Bitiş Tarihi (Referans)
            </label>
            <input
              type="date"
              value={filter.dateTo ?? ''}
              onChange={(e) =>
                setFilter({ ...filter, dateTo: e.target.value })
              }
              className="w-full h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Report Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {report.summaryMetrics.map((m) => (
          <AdminKpiCard
            key={m.label}
            label={m.label}
            value={m.value}
            tone="info"
          />
        ))}
        <AdminKpiCard
          label="Görüntülenen Satır"
          value={`${filteredRows.length}`}
          subtext={report.title}
          tone="neutral"
        />
      </div>

      {/* Report Table */}
      <AdminDataTable
        rows={filteredRows}
        columns={columns}
        rowKey={(row) =>
          `${report.type}-${report.columnKeys.map((k) => String(row[k] ?? '')).join('|')}`
        }
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={`${report.title} içinde ara...`}
        actionSlot={
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#475569]">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{report.title}</span>
          </span>
        }
        emptyTitle="Seçili filtrelere uygun rapor satırı bulunamadı"
      />
    </div>
  );
};

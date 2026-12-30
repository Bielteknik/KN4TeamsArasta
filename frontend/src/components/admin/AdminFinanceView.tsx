import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Eye,
  Percent,
  Scale,
  Wallet,
} from 'lucide-react';
import {
  AdminCommissionConfig,
  AdminFinancialLedgerEntry,
  AdminPayoutPeriod,
  AdminReconciliationRecord,
  AdminUserSession,
  AdminVendorBalanceSummary,
} from '../../types/admin';
import { hasAdminPermission } from '../../utils/adminRbac';
import { formatKurusTRY } from '../../utils/commerce';
import { AdminFinanceBackendView } from './AdminFinanceBackendView';
import {
  AdminConfirmModal,
  AdminDataTable,
  AdminDemoNoticeBanner,
  AdminDetailDrawer,
  AdminKpiCard,
  AdminPermissionNotice,
  AdminStatusTag,
  AdminTableColumn,
} from './shared/AdminPrimitives';

interface AdminFinanceViewProps {
  session: AdminUserSession;
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
  commissionConfig: AdminCommissionConfig;
  ledgerEntries: AdminFinancialLedgerEntry[];
  vendorBalances: AdminVendorBalanceSummary[];
  payoutPeriods: AdminPayoutPeriod[];
  reconciliations: AdminReconciliationRecord[];
  onUpdateCommissionRate: (nextRatePercent: number, reason: string) => void;
  onApprovePayoutPeriodSimulation: (periodId: string, reason: string) => void;
}

const FINANCE_TABS = [
  { id: 'ozet', label: 'Finans Genel Bakış' },
  { id: 'bakiyeler', label: 'Üretici Bakiyeleri' },
  { id: 'komisyonlar', label: 'Komisyon Hareketleri' },
  { id: 'hakedisler', label: 'Hakediş Hareketleri' },
  { id: 'donemler', label: 'Ödeme Dönemleri' },
  { id: 'kesintiler', label: 'İade ve Kesintiler' },
  { id: 'mutabakat', label: 'Mutabakat Listesi' },
] as const;

export const AdminFinanceView: React.FC<AdminFinanceViewProps> = ({
  session,
  activeSubView,
  onChangeSubView,
  commissionConfig,
  ledgerEntries,
  vendorBalances,
  payoutPeriods,
  reconciliations,
  onUpdateCommissionRate,
  onApprovePayoutPeriodSimulation,
}) => {
  if (session.authMode === 'backend_jwt') {
    return (
      <AdminFinanceBackendView
        session={session}
        activeSubView={activeSubView}
        onChangeSubView={onChangeSubView}
      />
    );
  }

  const [search, setSearch] = useState('');
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [rateDraft, setRateDraft] = useState<string>(
    String(commissionConfig.defaultRatePercent)
  );
  const [commissionModalOpen, setCommissionModalOpen] = useState(false);
  const [simPeriodTarget, setSimPeriodTarget] =
    useState<AdminPayoutPeriod | null>(null);

  const canFinancialAction = hasAdminPermission(
    session,
    'finans',
    'financial_action'
  );

  const normalizedSubView = FINANCE_TABS.some((t) => t.id === activeSubView)
    ? activeSubView
    : 'ozet';

  const totals = useMemo(() => {
    let gross = 0;
    let discount = 0;
    let shipping = 0;
    let commission = 0;
    let deductions = 0;
    let netPayout = 0;
    let eligiblePayout = 0;

    for (const e of ledgerEntries) {
      if (e.paymentCode === 'failed') continue;
      gross += e.originalSubtotalKurus;
      discount += e.discountShareKurus;
      shipping += e.shippingFeeKurus;
      commission += e.platformCommissionKurus;
      deductions += e.cancelledAmountKurus + e.refundedAmountKurus;
      netPayout += e.vendorNetPayoutKurus;
      if (e.isEligibleForPayout) eligiblePayout += e.vendorNetPayoutKurus;
    }

    return {
      gross,
      discount,
      shipping,
      commission,
      deductions,
      netPayout,
      eligiblePayout,
    };
  }, [ledgerEntries]);

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    const base =
      normalizedSubView === 'kesintiler'
        ? ledgerEntries.filter(
            (e) =>
              e.cancelledAmountKurus > 0 ||
              e.refundedAmountKurus > 0 ||
              e.subOrderStatus.includes('İptal') ||
              e.subOrderStatus.includes('İade')
          )
        : ledgerEntries;

    if (!q) return base;
    return base.filter(
      (e) =>
        e.orderNumber.toLocaleLowerCase('tr').includes(q) ||
        e.subOrderNumber.toLocaleLowerCase('tr').includes(q) ||
        e.storeName.toLocaleLowerCase('tr').includes(q)
    );
  }, [ledgerEntries, normalizedSubView, search]);

  const filteredVendorBalances = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    if (!q) return vendorBalances;
    return vendorBalances.filter(
      (v) =>
        v.storeName.toLocaleLowerCase('tr').includes(q) ||
        v.artisanName.toLocaleLowerCase('tr').includes(q) ||
        v.city.toLocaleLowerCase('tr').includes(q)
    );
  }, [vendorBalances, search]);

  const selectedVendor = useMemo(
    () => vendorBalances.find((v) => v.storeId === selectedVendorId) ?? null,
    [vendorBalances, selectedVendorId]
  );

  const vendorBalanceColumns: AdminTableColumn<AdminVendorBalanceSummary>[] = [
    {
      key: 'vendor',
      header: 'Üretici / Mağaza',
      minWidthClass: 'min-w-[210px]',
      render: (v) => (
        <div>
          <p className="font-bold text-[#0F172A]">{v.storeName}</p>
          <p className="text-[11px] text-[#64748B]">
            {v.artisanName} · {v.city}
          </p>
        </div>
      ),
    },
    {
      key: 'subOrders',
      header: 'Alt Sipariş',
      align: 'right',
      render: (v) => (
        <span className="tabular-nums font-semibold">{v.subOrderCount}</span>
      ),
    },
    {
      key: 'gross',
      header: 'Brüt Ürün',
      align: 'right',
      render: (v) => (
        <span className="tabular-nums">{formatKurusTRY(v.grossProductKurus)}</span>
      ),
    },
    {
      key: 'deductions',
      header: 'İptal / İade',
      align: 'right',
      render: (v) => (
        <span className="tabular-nums text-[#991B1B] font-semibold">
          {formatKurusTRY(v.cancelledAndRefundedKurus)}
        </span>
      ),
    },
    {
      key: 'commission',
      header: 'Komisyon',
      align: 'right',
      render: (v) => (
        <span className="tabular-nums text-[#1E40AF] font-semibold">
          {formatKurusTRY(v.commissionTotalKurus)}
        </span>
      ),
    },
    {
      key: 'net',
      header: 'Net Hakediş',
      align: 'right',
      render: (v) => (
        <div className="tabular-nums">
          <p className="font-extrabold text-[#166534]">
            {formatKurusTRY(v.netPayableBalanceKurus)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            Uygun: {formatKurusTRY(v.deliveredEligibleBalanceKurus)}
          </p>
        </div>
      ),
    },
    {
      key: 'detail',
      header: 'Detay',
      align: 'right',
      render: (v) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedVendorId(v.storeId);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Finans Detay</span>
        </button>
      ),
    },
  ];

  const ledgerColumns: AdminTableColumn<AdminFinancialLedgerEntry>[] = [
    {
      key: 'ref',
      header: 'Kaynak Sipariş / Alt Sipariş',
      minWidthClass: 'min-w-[175px]',
      render: (e) => (
        <div>
          <p className="font-mono text-[11px] font-bold text-[#0F172A]">
            {e.subOrderNumber}
          </p>
          <p className="text-[11px] text-[#64748B] font-mono">
            {e.orderNumber} · {e.orderDate}
          </p>
        </div>
      ),
    },
    {
      key: 'store',
      header: 'Üretici',
      minWidthClass: 'min-w-[160px]',
      render: (e) => (
        <div>
          <p className="font-bold text-[#0F172A]">{e.storeName}</p>
          <p className="text-[11px] text-[#64748B]">{e.subOrderStatus}</p>
        </div>
      ),
    },
    {
      key: 'grossDisc',
      header: 'Brüt / İndirim',
      align: 'right',
      render: (e) => (
        <div className="tabular-nums">
          <p className="font-semibold text-[#0F172A]">
            {formatKurusTRY(e.originalSubtotalKurus)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            İnd: -{formatKurusTRY(e.discountShareKurus)}
          </p>
        </div>
      ),
    },
    {
      key: 'ship',
      header: 'Kargo',
      align: 'right',
      render: (e) => (
        <span className="tabular-nums text-[#334155]">
          {formatKurusTRY(e.shippingFeeKurus)}
        </span>
      ),
    },
    {
      key: 'ded',
      header: 'İptal / Kısmi İade',
      align: 'right',
      render: (e) => (
        <div className="tabular-nums">
          <p className="font-semibold text-[#991B1B]">
            {formatKurusTRY(e.cancelledAmountKurus + e.refundedAmountKurus)}
          </p>
          {e.partialReturnItemCount > 0 && (
            <p className="text-[11px] text-[#92400E]">
              {e.partialReturnItemCount} adet kısmi iade
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'comm',
      header: 'Komisyon',
      align: 'right',
      render: (e) => (
        <div className="tabular-nums">
          <p className="font-bold text-[#1E40AF]">
            {formatKurusTRY(e.platformCommissionKurus)}
          </p>
          <p className="text-[11px] text-[#64748B]">
            %{e.commissionRatePercent}
          </p>
        </div>
      ),
    },
    {
      key: 'payout',
      header: 'Üretici Net Hakediş',
      align: 'right',
      render: (e) => (
        <div className="tabular-nums">
          <p className="font-extrabold text-[#166534]">
            {formatKurusTRY(e.vendorNetPayoutKurus)}
          </p>
          <AdminStatusTag
            label={
              e.paymentCode === 'failed'
                ? 'Ödeme Başarısız'
                : e.isEligibleForPayout
                  ? 'Hakedişe Uygun'
                  : 'Blokede / Süreçte'
            }
            tone={
              e.paymentCode === 'failed'
                ? 'danger'
                : e.isEligibleForPayout
                  ? 'success'
                  : 'warning'
            }
          />
        </div>
      ),
    },
  ];

  const reconColumns: AdminTableColumn<AdminReconciliationRecord>[] = [
    {
      key: 'ref',
      header: 'Sipariş / Alt Sipariş',
      render: (r) => (
        <div>
          <p className="font-mono text-[11px] font-bold text-[#0F172A]">
            {r.subOrderNumber}
          </p>
          <p className="text-[11px] text-[#64748B] font-mono">{r.orderNumber}</p>
        </div>
      ),
    },
    {
      key: 'store',
      header: 'Üretici',
      render: (r) => <span className="font-semibold">{r.storeName}</span>,
    },
    {
      key: 'expected',
      header: 'Sipariş Kaydı Neti',
      align: 'right',
      render: (r) => (
        <span className="tabular-nums">
          {formatKurusTRY(r.expectedNetPayoutKurus)}
        </span>
      ),
    },
    {
      key: 'ledger',
      header: 'Defter Hesabı Neti',
      align: 'right',
      render: (r) => (
        <span className="tabular-nums font-bold">
          {formatKurusTRY(r.recordedLedgerKurus)}
        </span>
      ),
    },
    {
      key: 'var',
      header: 'Fark (Kuruş)',
      align: 'right',
      render: (r) => (
        <span
          className={`tabular-nums font-bold ${
            r.varianceKurus === 0 ? 'text-[#166534]' : 'text-[#991B1B]'
          }`}
        >
          {formatKurusTRY(r.varianceKurus)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Mutabakat Durumu',
      render: (r) => (
        <AdminStatusTag
          label={r.status}
          tone={r.status.includes('Eşleşti') ? 'success' : 'warning'}
        />
      ),
    },
  ];

  const parsedRate = Number(rateDraft);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
            Finans ve Hakedişler
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            Kuruş hassasiyetinde sipariş/kısmi iade defteri, yönetilebilir
            komisyon tarifesi, üretici bakiyeleri ve demo ödeme dönemi
            simülasyonu.
          </p>
        </div>
        <AdminStatusTag
          label="Demo Simülasyon · Gerçek Banka Aktarımı Yok"
          tone="warning"
        />
      </div>

      <AdminDemoNoticeBanner
        compact
        message="Tüm ödeme dönemi onayları ve mutabakat kayıtları demo simülasyondur. Gerçek banka EFT/havale aktarımı veya canlı POS tahsilatı yapılmaz."
      />

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Finans ekran sekmeleri"
        className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-2.5"
      >
        {FINANCE_TABS.map((tab) => {
          const active = normalizedSubView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeSubView(tab.id)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-bold transition-colors ${
                active
                  ? 'bg-[#0F172A] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#334155] border border-[#CBD5E1] hover:bg-[#F1F5F9]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {!canFinancialAction && (
        <AdminPermissionNotice
          requiredPermission="finans:financial_action"
          roleName={session.role.name}
        />
      )}

      {/* TAB 1: OVERVIEW + CONFIGURABLE COMMISSION RATE */}
      {normalizedSubView === 'ozet' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <AdminKpiCard
              label="Brüt Ürün Hacmi"
              value={formatKurusTRY(totals.gross)}
              subtext={`İndirim: -${formatKurusTRY(totals.discount)} · Kargo: ${formatKurusTRY(totals.shipping)}`}
              tone="info"
              icon={<Banknote className="w-4 h-4" />}
            />
            <AdminKpiCard
              label="Platform Komisyonu"
              value={formatKurusTRY(totals.commission)}
              subtext={`Varsayılan tarife: %${commissionConfig.defaultRatePercent}`}
              tone="neutral"
              icon={<Percent className="w-4 h-4" />}
            />
            <AdminKpiCard
              label="Üretici Net Hakedişi"
              value={formatKurusTRY(totals.netPayout)}
              subtext={`Ödemeye uygun: ${formatKurusTRY(totals.eligiblePayout)}`}
              tone="success"
              icon={<Wallet className="w-4 h-4" />}
            />
            <AdminKpiCard
              label="İptal ve Kısmi İade Kesintisi"
              value={formatKurusTRY(totals.deductions)}
              subtext="Yalnızca etkilenen kalem ve adetlerden düşülür"
              tone="danger"
              icon={<AlertTriangle className="w-4 h-4" />}
            />
          </div>

          {/* Configurable Commission Rate Panel */}
          <section className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A]">
                  Yönetilebilir Platform Komisyon Tarifesi
                </h2>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Sabit kodlu değildir; yapılan değişiklik yeni sepet
                  hesaplamalarına ve finans defterine anlık yansır (Demo).
                </p>
              </div>
              <span className="text-[11px] text-[#475569]">
                Son Güncelleme: <strong>{commissionConfig.updatedBy}</strong> (
                {commissionConfig.updatedAt})
              </span>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="admin-commission-rate"
                  className="block text-[11px] font-bold uppercase text-[#334155] mb-1"
                >
                  Varsayılan Komisyon Oranı (%)
                </label>
                <input
                  id="admin-commission-rate"
                  type="number"
                  min={1}
                  max={35}
                  step={0.5}
                  disabled={!canFinancialAction}
                  value={rateDraft}
                  onChange={(e) => setRateDraft(e.target.value)}
                  className="w-36 h-[36px] px-3 rounded-[8px] border border-[#CBD5E1] text-xs font-bold text-[#0F172A] tabular-nums disabled:bg-[#F1F5F9]"
                />
              </div>
              <button
                type="button"
                disabled={
                  !canFinancialAction ||
                  !Number.isFinite(parsedRate) ||
                  parsedRate < 1 ||
                  parsedRate > 35
                }
                onClick={() => setCommissionModalOpen(true)}
                className="h-[36px] px-4 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Oranı Güncelle (Gerekçeli)
              </button>
              {commissionConfig.lastChangeReason && (
                <p className="text-[11px] text-[#475569] flex-1 min-w-[220px]">
                  <strong>Son Gerekçe:</strong>{' '}
                  {commissionConfig.lastChangeReason}
                </p>
              )}
            </div>
          </section>

          <AdminDataTable
            rows={filteredVendorBalances}
            columns={vendorBalanceColumns}
            rowKey={(v) => v.storeId}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Üretici veya şehir ara..."
            onRowClick={(v) => setSelectedVendorId(v.storeId)}
          />
        </div>
      )}

      {/* TAB 2: VENDOR BALANCES */}
      {normalizedSubView === 'bakiyeler' && (
        <AdminDataTable
          rows={filteredVendorBalances}
          columns={vendorBalanceColumns}
          rowKey={(v) => v.storeId}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Üretici bakiyesi ara..."
          onRowClick={(v) => setSelectedVendorId(v.storeId)}
        />
      )}

      {/* TABS 3, 4, 6: LEDGER TABLES */}
      {(normalizedSubView === 'komisyonlar' ||
        normalizedSubView === 'hakedisler' ||
        normalizedSubView === 'kesintiler') && (
        <AdminDataTable
          rows={filteredLedger}
          columns={ledgerColumns}
          rowKey={(e) => e.id}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Sipariş no, alt sipariş no veya üretici ara..."
          emptyTitle={
            normalizedSubView === 'kesintiler'
              ? 'İade veya kesinti kaydı bulunamadı'
              : 'Finansal hareket bulunamadı'
          }
        />
      )}

      {/* TAB 5: PAYOUT PERIODS (SIMULATION ONLY) */}
      {normalizedSubView === 'donemler' && (
        <div className="space-y-3">
          {payoutPeriods.map((period) => (
            <div
              key={period.id}
              className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#0F172A]" />
                  <h3 className="text-sm font-extrabold text-[#0F172A]">
                    {period.label}
                  </h3>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    {period.periodCode}
                  </span>
                  <AdminStatusTag
                    label={period.status}
                    tone={
                      period.status.includes('Onaylandı')
                        ? 'info'
                        : period.status === 'Açık Dönem'
                          ? 'warning'
                          : 'neutral'
                    }
                  />
                </div>
                <p className="text-xs text-[#475569]">
                  {period.dateRange} · {period.vendorCount} üretici
                </p>
                <p className="text-[11px] text-[#92400E]">
                  {period.simulationNote}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="grid grid-cols-3 gap-3 text-right tabular-nums text-xs">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-[#64748B]">
                      Komisyon
                    </p>
                    <p className="font-bold text-[#1E40AF]">
                      {formatKurusTRY(period.commissionTotalKurus)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-[#64748B]">
                      Kesinti
                    </p>
                    <p className="font-bold text-[#991B1B]">
                      {formatKurusTRY(period.deductionTotalKurus)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase font-bold text-[#64748B]">
                      Net Hakediş
                    </p>
                    <p className="font-extrabold text-[#166534]">
                      {formatKurusTRY(period.netPayoutTotalKurus)}
                    </p>
                  </div>
                </div>

                {period.status !== 'Simülasyon Onaylandı (Demo)' && (
                  <button
                    type="button"
                    disabled={!canFinancialAction}
                    onClick={() => setSimPeriodTarget(period)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Simülasyon Onayı Ver (Demo)</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 7: RECONCILIATION LIST */}
      {normalizedSubView === 'mutabakat' && (
        <div className="space-y-3">
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] px-4 py-2.5 flex items-center gap-2 text-xs text-[#334155]">
            <Scale className="w-4 h-4 text-[#0F172A]" />
            <span>
              Sipariş alt-kayıtları ile güncel komisyon tarifesine göre
              hesaplanan defter hakedişlerinin kuruş bazlı mutabakat karşılaştırması.
            </span>
          </div>
          <AdminDataTable
            rows={reconciliations}
            columns={reconColumns}
            rowKey={(r) => r.id}
            emptyTitle="Mutabakat kaydı yok"
          />
        </div>
      )}

      {/* VENDOR FINANCIAL DETAIL DRAWER */}
      <AdminDetailDrawer
        open={Boolean(selectedVendor)}
        title={selectedVendor?.storeName ?? ''}
        subtitle={
          selectedVendor
            ? `${selectedVendor.artisanName} · ${selectedVendor.city} · Üretici Finansal Detay`
            : undefined
        }
        onClose={() => setSelectedVendorId(null)}
        widthClass="max-w-3xl"
      >
        {selectedVendor && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                <p className="text-[10px] font-bold uppercase text-[#64748B]">
                  Brüt Ürün
                </p>
                <p className="text-sm font-extrabold text-[#0F172A] tabular-nums mt-1">
                  {formatKurusTRY(selectedVendor.grossProductKurus)}
                </p>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                <p className="text-[10px] font-bold uppercase text-[#64748B]">
                  Komisyon
                </p>
                <p className="text-sm font-extrabold text-[#1E40AF] tabular-nums mt-1">
                  {formatKurusTRY(selectedVendor.commissionTotalKurus)}
                </p>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                <p className="text-[10px] font-bold uppercase text-[#64748B]">
                  İptal / İade
                </p>
                <p className="text-sm font-extrabold text-[#991B1B] tabular-nums mt-1">
                  {formatKurusTRY(selectedVendor.cancelledAndRefundedKurus)}
                </p>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3">
                <p className="text-[10px] font-bold uppercase text-[#64748B]">
                  Net Bakiye
                </p>
                <p className="text-sm font-extrabold text-[#166534] tabular-nums mt-1">
                  {formatKurusTRY(selectedVendor.netPayableBalanceKurus)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A]">
                Kaynak Sipariş Hareketleri ({selectedVendor.ledgerEntries.length})
              </h3>
              {selectedVendor.ledgerEntries.length === 0 ? (
                <p className="text-xs text-[#64748B] border border-[#E2E8F0] rounded-[8px] p-4">
                  Bu üreticiye ait henüz sipariş hareketi bulunmuyor.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-[8px]">
                  {selectedVendor.ledgerEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-mono font-bold text-[#0F172A]">
                          {entry.subOrderNumber} ({entry.orderNumber})
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          {entry.orderDate} · {entry.subOrderStatus} · Komisyon %
                          {entry.commissionRatePercent}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-extrabold text-[#166534]">
                          Net: {formatKurusTRY(entry.vendorNetPayoutKurus)}
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          Brüt: {formatKurusTRY(entry.originalSubtotalKurus)} ·
                          Kom: {formatKurusTRY(entry.platformCommissionKurus)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </AdminDetailDrawer>

      {/* Commission Rate Confirmation Modal */}
      <AdminConfirmModal
        open={commissionModalOpen}
        title="Platform Komisyon Oranını Güncelle"
        description={`Varsayılan komisyon oranı %${commissionConfig.defaultRatePercent} → %${parsedRate} olarak güncellenecektir. Bu değişiklik denetim kaydına yazılır.`}
        confirmLabel="Oranı Güncelle"
        confirmTone="primary"
        requireReason
        onCancel={() => setCommissionModalOpen(false)}
        onConfirm={(reason) => {
          onUpdateCommissionRate(parsedRate, reason);
          setCommissionModalOpen(false);
        }}
      />

      {/* Payout Period Simulation Approval Modal */}
      <AdminConfirmModal
        open={Boolean(simPeriodTarget)}
        title="Ödeme Dönemi Simülasyon Onayı (Demo)"
        description={
          simPeriodTarget
            ? `"${simPeriodTarget.label}" dönemi (${formatKurusTRY(simPeriodTarget.netPayoutTotalKurus)}) simülasyon olarak onaylanacaktır. Gerçek banka transferi veya IBAN çıkışı YAPILMAZ.`
            : ''
        }
        confirmLabel="Simülasyon Onayını Kaydet"
        confirmTone="primary"
        requireReason
        onCancel={() => setSimPeriodTarget(null)}
        onConfirm={(reason) => {
          if (!simPeriodTarget) return;
          onApprovePayoutPeriodSimulation(simPeriodTarget.id, reason);
          setSimPeriodTarget(null);
        }}
      />
    </div>
  );
};

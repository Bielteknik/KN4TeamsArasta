import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Eye,
  Info,
  Plus,
  RefreshCw,
  Scale,
  Send,
  Wallet,
} from 'lucide-react';
import { ArastaApiError } from '../../services/apiClient';
import {
  approveAdminVendorPayout,
  BackendFinanceLedgerEntryDto,
  BackendFinanceOverviewDto,
  BackendFinanceReconciliationDto,
  BackendPayoutPeriodDto,
  BackendVendorPayoutDetailDto,
  BackendVendorPayoutStatus,
  BackendVendorPayoutSummaryDto,
  calculateAdminVendorPayout,
  createAdminPayoutPeriod,
  createAdminVendorPayout,
  getAdminFinanceOverview,
  getAdminVendorPayoutById,
  listAdminFinanceLedger,
  listAdminPayoutPeriods,
  listAdminReconciliations,
  listAdminVendorPayouts,
  markAdminVendorPayoutPaid,
  runAdminReconciliation,
  submitAdminVendorPayout,
} from '../../services/financeApi';
import { AdminUserSession } from '../../types/admin';
import { hasAdminPermission } from '../../utils/adminRbac';
import { formatKurusTRY } from '../../utils/commerce';
import {
  AdminDetailDrawer,
  AdminKpiCard,
  AdminStatusTag,
  AdminStatusTone,
} from './shared/AdminPrimitives';

interface AdminFinanceBackendViewProps {
  session: AdminUserSession;
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
}

const FINANCE_TABS = [
  { id: 'ozet', label: 'Finans Özeti' },
  { id: 'hakedisler', label: 'Üretici Hakedişleri' },
  { id: 'donemler', label: 'Hakediş Dönemleri' },
  { id: 'mutabakat', label: 'Mutabakat Raporları' },
  { id: 'hareketler', label: 'Finans Defteri' },
] as const;

const PAYOUT_STATUS_TONE: Record<BackendVendorPayoutStatus, AdminStatusTone> = {
  Draft: 'neutral',
  Calculated: 'info',
  PendingApproval: 'warning',
  Approved: 'info',
  Processing: 'warning',
  Paid: 'success',
  Failed: 'danger',
  Cancelled: 'danger',
};

export const AdminFinanceBackendView: React.FC<AdminFinanceBackendViewProps> = ({
  session,
  activeSubView,
  onChangeSubView,
}) => {
  const canEdit = hasAdminPermission(session, 'finans', 'edit');
  const canApprove = hasAdminPermission(session, 'finans', 'approve');
  const canFinancialAction = hasAdminPermission(session, 'finans', 'financial_action');

  const tab = FINANCE_TABS.some((t) => t.id === activeSubView) ? activeSubView : 'ozet';

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [overview, setOverview] = useState<BackendFinanceOverviewDto | null>(null);
  const [periods, setPeriods] = useState<BackendPayoutPeriodDto[]>([]);
  const [payouts, setPayouts] = useState<BackendVendorPayoutSummaryDto[]>([]);
  const [payoutStatusFilter, setPayoutStatusFilter] = useState('');
  const [reconciliations, setReconciliations] = useState<BackendFinanceReconciliationDto[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<BackendFinanceLedgerEntryDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedPayout, setSelectedPayout] = useState<BackendVendorPayoutDetailDto | null>(null);
  const [selectedRec, setSelectedRec] = useState<BackendFinanceReconciliationDto | null>(null);

  // Modals / Forms
  const [periodCode, setPeriodCode] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [newPayoutVendorId, setNewPayoutVendorId] = useState('');
  const [newPayoutPeriodId, setNewPayoutPeriodId] = useState('');
  const [recCode, setRecCode] = useState('');
  const [recPeriodId, setRecPeriodId] = useState('');
  const [markPaidTarget, setMarkPaidTarget] = useState<BackendVendorPayoutSummaryDto | null>(null);
  const [paymentRefInput, setPaymentRefInput] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'ozet') {
        const [ov, recs] = await Promise.all([
          getAdminFinanceOverview(),
          listAdminReconciliations(),
        ]);
        setOverview(ov);
        setReconciliations(recs.slice(0, 5));
      } else if (tab === 'donemler') {
        setPeriods(await listAdminPayoutPeriods());
      } else if (tab === 'hakedisler') {
        const [pRes, perRes] = await Promise.all([
          listAdminVendorPayouts({
            status: payoutStatusFilter ? (payoutStatusFilter as BackendVendorPayoutStatus) : undefined,
            page,
            pageSize: 20,
          }),
          listAdminPayoutPeriods(),
        ]);
        setPayouts(pRes.items);
        setTotalPages(Math.max(1, pRes.totalPages));
        setPeriods(perRes);
      } else if (tab === 'mutabakat') {
        const [recs, pers] = await Promise.all([
          listAdminReconciliations(),
          listAdminPayoutPeriods(),
        ]);
        setReconciliations(recs);
        setPeriods(pers);
      } else if (tab === 'hareketler') {
        const lRes = await listAdminFinanceLedger({ page, pageSize: 25 });
        setLedgerEntries(lRes.items);
        setTotalPages(Math.max(1, lRes.totalPages));
      }
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'Finans verileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [tab, payoutStatusFilter, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreatePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createAdminPayoutPeriod({
        periodCode: periodCode.trim(),
        startDateUtc: new Date(periodStart).toISOString(),
        endDateUtc: new Date(periodEnd).toISOString(),
      });
      setPeriodCode('');
      setBanner({ tone: 'success', text: 'Hakediş dönemi oluşturuldu.' });
      await loadData();
    } catch (err) {
      setBanner({ tone: 'error', text: err instanceof ArastaApiError ? err.message : 'Dönem oluşturulamadı.' });
    }
  };

  const handleCreatePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createAdminVendorPayout({
        vendorId: newPayoutVendorId.trim(),
        payoutPeriodId: newPayoutPeriodId,
      });
      setNewPayoutVendorId('');
      setBanner({ tone: 'success', text: 'Üretici hakediş taslağı oluşturuldu.' });
      await loadData();
    } catch (err) {
      setBanner({ tone: 'error', text: err instanceof ArastaApiError ? err.message : 'Hakediş oluşturulamadı.' });
    }
  };

  const handlePayoutAction = async (action: () => Promise<BackendVendorPayoutDetailDto>, successText: string) => {
    try {
      const updated = await action();
      if (selectedPayout?.id === updated.id) {
        setSelectedPayout(updated);
      }
      setBanner({ tone: 'success', text: successText });
      await loadData();
    } catch (err) {
      setBanner({ tone: 'error', text: err instanceof ArastaApiError ? err.message : 'Finans işlemi başarısız.' });
    }
  };

  const handleRunReconciliation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const rec = await runAdminReconciliation({
        reconciliationCode: recCode.trim(),
        periodId: recPeriodId || null,
      });
      setRecCode('');
      setBanner({
        tone: rec.status === 'Matched' ? 'success' : 'error',
        text: `Mutabakat tamamlandı: ${rec.status} (Fark: ${formatKurusTRY(rec.differenceAmountKurus)})`,
      });
      await loadData();
    } catch (err) {
      setBanner({ tone: 'error', text: err instanceof ArastaApiError ? err.message : 'Mutabakat çalıştırılamadı.' });
    }
  };

  return (
    <div className="space-y-4">
      {/* Honest bank boundary notice */}
      <div className="bg-[#FFFFFF] border border-[#CBD5E1] rounded-[8px] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#334155]">
        <Info className="w-4 h-4 text-[#0F172A] shrink-0 mt-0.5" />
        <span>
          <strong className="text-[#0F172A]">Banka & Ödeme Sınırı:</strong> Otomatik banka/EFT entegrasyonu henüz aktif değildir. Hakediş ödemeleri yalnızca operatör tarafından doğrulanan dekont/transfer referansı (`PaymentReference`) girilerek `Paid` olarak işaretlenir.
        </span>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {FINANCE_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setPage(1);
                onChangeSubView(t.id);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] border transition-colors ${
                tab === t.id
                  ? 'bg-[#0F172A] text-[#FFFFFF] border-[#0F172A]'
                  : 'bg-[#FFFFFF] text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] rounded-[8px] inline-flex items-center gap-1"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Yenile
        </button>
      </div>

      {banner && (
        <div
          className={`px-3.5 py-2.5 rounded-[8px] border text-xs flex items-center justify-between gap-2 ${
            banner.tone === 'success'
              ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="font-bold">
            Kapat
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-8 text-center text-xs text-[#64748B]">
          Finans verileri yükleniyor...
        </div>
      ) : error ? (
        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] p-4 flex items-center justify-between text-xs text-[#991B1B]">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-2.5 py-1 bg-[#FFFFFF] border border-[#FECACA] rounded-[8px] font-semibold"
          >
            Tekrar Dene
          </button>
        </div>
      ) : tab === 'ozet' && overview ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <AdminKpiCard
            label="Toplam Tahsilat"
            value={formatKurusTRY(overview.totalOrderPaymentsKurus)}
            tone="info"
            icon={<Banknote className="w-4 h-4" />}
          />
          <AdminKpiCard
            label="Platform Komisyonu"
            value={formatKurusTRY(overview.totalPlatformCommissionKurus)}
            subtext={`İade geri alımı: ${formatKurusTRY(overview.totalCommissionReversalsKurus)}`}
            tone="success"
            icon={<Scale className="w-4 h-4" />}
          />
          <AdminKpiCard
            label="Onay Bekleyen Hakediş"
            value={formatKurusTRY(overview.pendingApprovalNetKurus)}
            subtext={`${overview.pendingApprovalPayoutsCount} adet hakediş`}
            tone="warning"
            icon={<CalendarClock className="w-4 h-4" />}
            onClick={() => onChangeSubView('hakedisler')}
          />
          <AdminKpiCard
            label="Ödenen Hakediş"
            value={formatKurusTRY(overview.paidPayoutsNetKurus)}
            subtext={`Açık uyuşmazlık: ${overview.unresolvedDiscrepanciesCount}`}
            tone={overview.unresolvedDiscrepanciesCount > 0 ? 'danger' : 'success'}
            icon={<Wallet className="w-4 h-4" />}
          />
        </div>
      ) : tab === 'donemler' ? (
        <div className="space-y-4">
          {canFinancialAction && (
            <form
              onSubmit={handleCreatePeriod}
              className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-3.5 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs items-end"
            >
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Dönem Kodu</label>
                <input
                  type="text"
                  required
                  value={periodCode}
                  onChange={(e) => setPeriodCode(e.target.value)}
                  placeholder="2026-12-W4"
                  className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Başlangıç (UTC)</label>
                <input
                  type="datetime-local"
                  required
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Bitiş (UTC)</label>
                <input
                  type="datetime-local"
                  required
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                />
              </div>
              <button
                type="submit"
                className="py-1.5 px-3 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px] inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Dönem Oluştur
              </button>
            </form>
          )}

          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <th className="py-2.5 px-3 font-bold">Dönem Kodu</th>
                  <th className="py-2.5 px-3 font-bold">Başlangıç</th>
                  <th className="py-2.5 px-3 font-bold">Bitiş</th>
                  <th className="py-2.5 px-3 font-bold">Durum</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {periods.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-[#64748B]">
                      Henüz hakediş dönemi oluşturulmamış.
                    </td>
                  </tr>
                ) : (
                  periods.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 font-bold text-[#0F172A]">{p.periodCode}</td>
                      <td className="py-2.5 px-3">{new Date(p.startDateUtc).toLocaleString('tr-TR')}</td>
                      <td className="py-2.5 px-3">{new Date(p.endDateUtc).toLocaleString('tr-TR')}</td>
                      <td className="py-2.5 px-3">
                        <AdminStatusTag label={p.status} tone={p.status === 'Closed' ? 'success' : 'info'} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'hakedisler' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-3">
            <select
              value={payoutStatusFilter}
              onChange={(e) => {
                setPage(1);
                setPayoutStatusFilter(e.target.value);
              }}
              className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] bg-[#FFFFFF]"
            >
              <option value="">Tüm Hakediş Durumları</option>
              <option value="Draft">Draft</option>
              <option value="Calculated">Calculated</option>
              <option value="PendingApproval">PendingApproval</option>
              <option value="Approved">Approved</option>
              <option value="Paid">Paid</option>
              <option value="Failed">Failed</option>
            </select>

            {canFinancialAction && (
              <form onSubmit={handleCreatePayout} className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="text"
                  required
                  value={newPayoutVendorId}
                  onChange={(e) => setNewPayoutVendorId(e.target.value)}
                  placeholder="Üretici UUID"
                  className="px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] font-mono w-56"
                />
                <select
                  required
                  value={newPayoutPeriodId}
                  onChange={(e) => setNewPayoutPeriodId(e.target.value)}
                  className="px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] bg-[#FFFFFF]"
                >
                  <option value="">Dönem Seç...</option>
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.periodCode}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px]"
                >
                  Hakediş Oluştur
                </button>
              </form>
            )}
          </div>

          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <th className="py-2.5 px-3 font-bold">Üretici</th>
                  <th className="py-2.5 px-3 font-bold">Brüt</th>
                  <th className="py-2.5 px-3 font-bold">Komisyon</th>
                  <th className="py-2.5 px-3 font-bold">İade</th>
                  <th className="py-2.5 px-3 font-bold">Net Ödenecek</th>
                  <th className="py-2.5 px-3 font-bold">Durum</th>
                  <th className="py-2.5 px-3 font-bold text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {payouts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[#64748B]">
                      Kayıtlı hakediş bulunamadı.
                    </td>
                  </tr>
                ) : (
                  payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{p.vendorId}</td>
                      <td className="py-2.5 px-3 tabular-nums">{formatKurusTRY(p.grossSalesKurus)}</td>
                      <td className="py-2.5 px-3 tabular-nums">{formatKurusTRY(p.commissionKurus)}</td>
                      <td className="py-2.5 px-3 tabular-nums">{formatKurusTRY(p.refundAmountKurus)}</td>
                      <td className="py-2.5 px-3 font-bold tabular-nums">{formatKurusTRY(p.netPayableKurus)}</td>
                      <td className="py-2.5 px-3">
                        <AdminStatusTag label={p.status} tone={PAYOUT_STATUS_TONE[p.status]} />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap justify-end gap-1">
                          <button
                            type="button"
                            onClick={async () => setSelectedPayout(await getAdminVendorPayoutById(p.id))}
                            className="p-1.5 border border-[#CBD5E1] rounded-[6px]"
                            title="Detay"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canFinancialAction && (p.status === 'Draft' || p.status === 'Calculated') && (
                            <button
                              type="button"
                              onClick={() =>
                                void handlePayoutAction(
                                  () => calculateAdminVendorPayout(p.id),
                                  'Hakediş hesaplandı.'
                                )
                              }
                              className="px-2 py-1 border border-[#CBD5E1] rounded-[6px] font-semibold inline-flex items-center gap-1"
                            >
                              <Calculator className="w-3 h-3" />
                              Hesapla
                            </button>
                          )}
                          {canEdit && p.status === 'Calculated' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handlePayoutAction(
                                  () => submitAdminVendorPayout(p.id),
                                  'Hakediş onaya gönderildi.'
                                )
                              }
                              className="px-2 py-1 border border-[#CBD5E1] rounded-[6px] font-semibold inline-flex items-center gap-1"
                            >
                              <Send className="w-3 h-3" />
                              Onaya Gönder
                            </button>
                          )}
                          {canApprove && canFinancialAction && p.status === 'PendingApproval' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handlePayoutAction(
                                  () => approveAdminVendorPayout(p.id, { reason: 'Operasyon onayı' }),
                                  'Hakediş onaylandı.'
                                )
                              }
                              className="px-2 py-1 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] rounded-[6px] font-semibold inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Onayla
                            </button>
                          )}
                          {canFinancialAction && p.status === 'Approved' && (
                            <button
                              type="button"
                              onClick={() => {
                                setPaymentRefInput('');
                                setMarkPaidTarget(p);
                              }}
                              className="px-2 py-1 bg-[#ECFDF5] border border-[#BBF7D0] text-[#166534] rounded-[6px] font-semibold"
                            >
                              Ödendi İşaretle
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'mutabakat' ? (
        <div className="space-y-4">
          {canFinancialAction && (
            <form
              onSubmit={handleRunReconciliation}
              className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-3.5 flex flex-wrap items-end gap-2 text-xs"
            >
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Mutabakat Kodu</label>
                <input
                  type="text"
                  required
                  value={recCode}
                  onChange={(e) => setRecCode(e.target.value)}
                  placeholder="REC-2026-12"
                  className="px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#334155] mb-1">Dönem (İsteğe Bağlı)</label>
                <select
                  value={recPeriodId}
                  onChange={(e) => setRecPeriodId(e.target.value)}
                  className="px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] bg-[#FFFFFF]"
                >
                  <option value="">Tüm Kayıtlar</option>
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.periodCode}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="py-1.5 px-3 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px]"
              >
                Mutabakat Çalıştır
              </button>
            </form>
          )}

          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <th className="py-2.5 px-3 font-bold">Kod</th>
                  <th className="py-2.5 px-3 font-bold">Beklenen</th>
                  <th className="py-2.5 px-3 font-bold">Gerçekleşen</th>
                  <th className="py-2.5 px-3 font-bold">Fark</th>
                  <th className="py-2.5 px-3 font-bold">Durum</th>
                  <th className="py-2.5 px-3 font-bold text-right">Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {reconciliations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-[#64748B]">
                      Kayıtlı mutabakat bulunamadı.
                    </td>
                  </tr>
                ) : (
                  reconciliations.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-3 font-bold">{r.reconciliationCode}</td>
                      <td className="py-2.5 px-3 tabular-nums">{formatKurusTRY(r.expectedAmountKurus)}</td>
                      <td className="py-2.5 px-3 tabular-nums">{formatKurusTRY(r.actualAmountKurus)}</td>
                      <td className="py-2.5 px-3 tabular-nums font-bold">{formatKurusTRY(r.differenceAmountKurus)}</td>
                      <td className="py-2.5 px-3">
                        <AdminStatusTag
                          label={r.status}
                          tone={r.status === 'Matched' || r.status === 'Resolved' ? 'success' : 'danger'}
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedRec(r)}
                          className="p-1.5 border border-[#CBD5E1] rounded-[6px]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                <th className="py-2.5 px-3 font-bold">Tarih</th>
                <th className="py-2.5 px-3 font-bold">Tür</th>
                <th className="py-2.5 px-3 font-bold">Yön</th>
                <th className="py-2.5 px-3 font-bold">Tutar</th>
                <th className="py-2.5 px-3 font-bold">Açıklama</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {ledgerEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#64748B]">
                    Finans defteri kaydı bulunamadı.
                  </td>
                </tr>
              ) : (
                ledgerEntries.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 px-3">{new Date(e.occurredAtUtc).toLocaleString('tr-TR')}</td>
                    <td className="py-2.5 px-3 font-semibold">{e.transactionType}</td>
                    <td className="py-2.5 px-3">{e.direction}</td>
                    <td className="py-2.5 px-3 tabular-nums font-bold">{formatKurusTRY(e.amountKurus)}</td>
                    <td className="py-2.5 px-3 text-[#475569]">{e.description}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (tab === 'hakedisler' || tab === 'hareketler') && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-2.5 py-1 border border-[#CBD5E1] rounded-[8px] disabled:opacity-40"
          >
            Önceki
          </button>
          <span>
            Sayfa {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-2.5 py-1 border border-[#CBD5E1] rounded-[8px] disabled:opacity-40"
          >
            Sonraki
          </button>
        </div>
      )}

      {/* Payout Detail Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedPayout)}
        title="Hakediş Detayı"
        subtitle={selectedPayout?.id}
        onClose={() => setSelectedPayout(null)}
      >
        {selectedPayout && (
          <div className="space-y-3 text-xs">
            <AdminStatusTag label={selectedPayout.status} tone={PAYOUT_STATUS_TONE[selectedPayout.status]} />
            <div className="grid grid-cols-2 gap-2 p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px]">
              <span>Brüt Satış:</span>
              <strong className="text-right">{formatKurusTRY(selectedPayout.grossSalesKurus)}</strong>
              <span>Komisyon:</span>
              <strong className="text-right">{formatKurusTRY(selectedPayout.commissionKurus)}</strong>
              <span>İadeler:</span>
              <strong className="text-right">{formatKurusTRY(selectedPayout.refundAmountKurus)}</strong>
              <span>Net Ödenecek:</span>
              <strong className="text-right">{formatKurusTRY(selectedPayout.netPayableKurus)}</strong>
            </div>
            <p className="font-bold text-[#0F172A]">Defter Kalemleri ({selectedPayout.items.length})</p>
            {selectedPayout.items.map((item) => (
              <div key={item.id} className="p-2 border border-[#E2E8F0] rounded-[8px] flex justify-between">
                <span>{item.entryType}</span>
                <strong className="tabular-nums">{formatKurusTRY(item.amountKurus)}</strong>
              </div>
            ))}
          </div>
        )}
      </AdminDetailDrawer>

      {/* Reconciliation Detail Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedRec)}
        title={selectedRec?.reconciliationCode ?? 'Mutabakat Detayı'}
        subtitle={selectedRec?.status}
        onClose={() => setSelectedRec(null)}
      >
        {selectedRec && (
          <pre className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] text-[11px] overflow-x-auto">
            {JSON.stringify(JSON.parse(selectedRec.findingsJson || '{}'), null, 2)}
          </pre>
        )}
      </AdminDetailDrawer>

      {/* Mark Paid Reference Modal */}
      {markPaidTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border border-[#CBD5E1] rounded-[8px] w-full max-w-sm p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#0F172A]">Operatör Ödeme Referansı</h3>
            <p className="text-[#475569]">
              Net Tutar: <strong>{formatKurusTRY(markPaidTarget.netPayableKurus)}</strong>
            </p>
            <input
              type="text"
              value={paymentRefInput}
              onChange={(e) => setPaymentRefInput(e.target.value)}
              placeholder="EFT / Dekont Referans No (zorunlu)"
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMarkPaidTarget(null)}
                className="px-3 py-1.5 border border-[#CBD5E1] rounded-[8px]"
              >
                İptal
              </button>
              <button
                type="button"
                disabled={!paymentRefInput.trim()}
                onClick={async () => {
                  const target = markPaidTarget;
                  const ref = paymentRefInput.trim();
                  setMarkPaidTarget(null);
                  await handlePayoutAction(
                    () =>
                      markAdminVendorPayoutPaid(target.id, {
                        paymentReference: ref,
                        operatorNote: 'Operatör tarafından ödendi işaretlendi',
                      }),
                    `Hakediş '${ref}' referansıyla ödendi işaretlendi.`
                  );
                }}
                className="px-3 py-1.5 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px] disabled:opacity-40"
              >
                Ödendi İşaretle
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

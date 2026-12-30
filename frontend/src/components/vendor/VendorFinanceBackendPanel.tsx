import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Percent,
  RefreshCw,
  RotateCcw,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { ArastaApiError } from '../../services/apiClient';
import {
  BackendVendorFinanceSummaryDto,
  BackendVendorPayoutDetailDto,
  BackendVendorPayoutSummaryDto,
  getVendorFinancePayoutById,
  getVendorFinanceSummary,
  listVendorFinancePayouts,
} from '../../services/financeApi';
import { ArtisanStore } from '../../types/mall';
import { formatKurusTRY } from '../../utils/commerce';

interface VendorFinanceBackendPanelProps {
  store: ArtisanStore;
  onNotify: (msg: string) => void;
}

export const VendorFinanceBackendPanel: React.FC<VendorFinanceBackendPanelProps> = ({
  store,
  onNotify,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<BackendVendorFinanceSummaryDto | null>(null);
  const [payouts, setPayouts] = useState<BackendVendorPayoutSummaryDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedDetail, setSelectedDetail] = useState<BackendVendorPayoutDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, payRes] = await Promise.all([
        getVendorFinanceSummary(),
        listVendorFinancePayouts(page, 20),
      ]);
      setSummary(sumRes);
      setPayouts(payRes.items);
      setTotalPages(Math.max(1, payRes.totalPages));
    } catch (err) {
      setSummary(null);
      setPayouts([]);
      setError(
        err instanceof ArastaApiError
          ? err.message
          : 'Üretici finans verileri sunucudan alınamadı.'
      );
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const handleOpenDetail = async (id: string) => {
    setDetailLoading(true);
    try {
      const detail = await getVendorFinancePayoutById(id);
      setSelectedDetail(detail);
    } catch (err) {
      onNotify(
        err instanceof ArastaApiError
          ? err.message
          : 'Hakediş detayı yüklenemedi.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-[8px] p-8 text-center text-xs text-[var(--theme-text-muted)]">
        Üretici finans özeti ve hakediş kayıtları yükleniyor...
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#991B1B]">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadFinance()}
          className="px-3 py-1.5 bg-white border border-[#FECACA] rounded-[8px] font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Tekrar Dene
        </button>
      </div>
    );
  }

  const kpis = [
    {
      label: 'Toplam Satış',
      value: formatKurusTRY(summary?.totalGrossSalesKurus ?? 0),
      sub: `${store.storeName} onaylı hakediş brütü`,
      icon: <TrendingUp className="w-4 h-4 text-[var(--theme-accent)]" />,
    },
    {
      label: 'Bekleyen Hakediş',
      value: formatKurusTRY(summary?.pendingNetPayableKurus ?? 0),
      sub: 'Hesaplanan / onay bekleyen / onaylı',
      icon: <Wallet className="w-4 h-4 text-[#B7791F]" />,
    },
    {
      label: 'Ödenmiş Hakediş',
      value: formatKurusTRY(summary?.paidNetPayableKurus ?? 0),
      sub: `${summary?.payoutCount ?? 0} toplam dönem kaydı`,
      icon: <CheckCircle2 className="w-4 h-4 text-[#2F6B48]" />,
    },
    {
      label: 'Komisyon & İade',
      value: formatKurusTRY(summary?.totalCommissionKurus ?? 0),
      sub: `İade kesintisi: ${formatKurusTRY(summary?.totalRefundAmountKurus ?? 0)}`,
      icon: <Percent className="w-4 h-4 text-[var(--theme-text-muted)]" />,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[var(--theme-text)]">
          Üretici Finans & Hakediş Özeti
        </h2>
        <button
          type="button"
          onClick={() => void loadFinance()}
          className="px-3 py-1.5 text-xs font-semibold border border-[var(--theme-border)] rounded-[8px] bg-[var(--theme-surface)] inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Yenile
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-[8px] p-4 space-y-1.5"
          >
            <div className="flex items-center justify-between text-xs text-[var(--theme-text-muted)]">
              <span className="font-semibold">{kpi.label}</span>
              {kpi.icon}
            </div>
            <p className="text-lg font-extrabold text-[var(--theme-text)] tabular-nums">
              {kpi.value}
            </p>
            <p className="text-[11px] text-[var(--theme-text-muted)]">{kpi.sub}</p>
          </div>
        ))}
      </div>

      <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-[8px] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[var(--theme-border)] bg-[var(--theme-background)] text-[var(--theme-text-muted)]">
              <th className="py-2.5 px-3 font-bold">Dönem ID</th>
              <th className="py-2.5 px-3 font-bold">Brüt Satış</th>
              <th className="py-2.5 px-3 font-bold">Komisyon</th>
              <th className="py-2.5 px-3 font-bold">İade</th>
              <th className="py-2.5 px-3 font-bold">Net Hakediş</th>
              <th className="py-2.5 px-3 font-bold">Durum</th>
              <th className="py-2.5 px-3 font-bold text-right">Detay</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--theme-border)]">
            {payouts.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-[var(--theme-text-muted)]">
                  Mağazanıza ait henüz oluşturulmuş hakediş kaydı bulunmuyor.
                </td>
              </tr>
            ) : (
              payouts.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 px-3 font-mono text-[11px]">{p.payoutPeriodId}</td>
                  <td className="py-2.5 px-3 tabular-nums">{formatKurusTRY(p.grossSalesKurus)}</td>
                  <td className="py-2.5 px-3 tabular-nums">{formatKurusTRY(p.commissionKurus)}</td>
                  <td className="py-2.5 px-3 tabular-nums">{formatKurusTRY(p.refundAmountKurus)}</td>
                  <td className="py-2.5 px-3 font-bold tabular-nums">{formatKurusTRY(p.netPayableKurus)}</td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded-[6px] border border-[var(--theme-border)] text-[11px] font-semibold">
                      {p.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      disabled={detailLoading}
                      onClick={() => void handleOpenDetail(p.id)}
                      className="px-2.5 py-1 border border-[var(--theme-border)] rounded-[6px] inline-flex items-center gap-1 font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      İncele
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-2.5 py-1 border border-[var(--theme-border)] rounded-[8px] disabled:opacity-40"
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
            className="px-2.5 py-1 border border-[var(--theme-border)] rounded-[8px] disabled:opacity-40"
          >
            Sonraki
          </button>
        </div>
      )}

      {selectedDetail && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[var(--theme-surface)] border border-[var(--theme-border)] rounded-[8px] w-full max-w-lg p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--theme-text)]">Hakediş Detayı</h3>
                <p className="text-[11px] font-mono text-[var(--theme-text-muted)]">{selectedDetail.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="p-1 rounded-[6px] border border-[var(--theme-border)]"
                aria-label="Hakediş detayını kapat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-3 bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-[8px]">
              <span>Durum:</span>
              <strong className="text-right">{selectedDetail.status}</strong>
              <span>Brüt Satış:</span>
              <strong className="text-right">{formatKurusTRY(selectedDetail.grossSalesKurus)}</strong>
              <span>Komisyon:</span>
              <strong className="text-right">{formatKurusTRY(selectedDetail.commissionKurus)}</strong>
              <span>İadeler:</span>
              <strong className="text-right">{formatKurusTRY(selectedDetail.refundAmountKurus)}</strong>
              <span>Net Hakediş:</span>
              <strong className="text-right">{formatKurusTRY(selectedDetail.netPayableKurus)}</strong>
              {selectedDetail.paymentReference && (
                <>
                  <span>Ödeme Referansı:</span>
                  <strong className="text-right font-mono">{selectedDetail.paymentReference}</strong>
                </>
              )}
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              <p className="font-bold text-[var(--theme-text)]">
                Finans Kalemleri ({selectedDetail.items.length})
              </p>
              {selectedDetail.items.map((item) => (
                <div
                  key={item.id}
                  className="p-2 border border-[var(--theme-border)] rounded-[8px] flex items-center justify-between"
                >
                  <span>{item.entryType}</span>
                  <strong className="tabular-nums">{formatKurusTRY(item.amountKurus)}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

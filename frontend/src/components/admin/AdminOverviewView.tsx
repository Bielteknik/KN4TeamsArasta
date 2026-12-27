import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckSquare,
  ClipboardList,
  Package,
  ShoppingBag,
  Store,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  AdminAuditLogEntry,
  AdminModuleId,
  AdminProductModerationRow,
  AdminUserSession,
  AdminVendorViewRow,
} from '../../types/admin';
import { MasterOrder } from '../../types/mall';
import {
  ADMIN_ACTION_LABELS,
  canAccessAdminModule,
  getModuleLabel,
} from '../../utils/adminRbac';
import { formatKurusTRY, getOrderPaymentStatusInfo } from '../../utils/commerce';
import {
  AdminDemoNoticeBanner,
  AdminKpiCard,
  AdminStatusTag,
  AdminStatusTone,
} from './shared/AdminPrimitives';

interface AdminOverviewViewProps {
  session: AdminUserSession;
  vendorRows: AdminVendorViewRow[];
  productRows: AdminProductModerationRow[];
  orders: MasterOrder[];
  auditLogs: AdminAuditLogEntry[];
  onNavigateModule: (moduleId: AdminModuleId, subView?: string) => void;
}

export const AdminOverviewView: React.FC<AdminOverviewViewProps> = ({
  session,
  vendorRows,
  productRows,
  orders,
  auditLogs,
  onNavigateModule,
}) => {
  const metrics = useMemo(() => {
    let grossSalesKurus = 0;
    let platformCommissionKurus = 0;
    let vendorNetPayoutKurus = 0;
    let cancelOrReturnSubOrders = 0;
    let totalSubOrders = 0;

    for (const order of orders) {
      const paymentInfo = getOrderPaymentStatusInfo(order);
      totalSubOrders += order.subOrders.length;

      if (paymentInfo.code !== 'failed') {
        grossSalesKurus += order.financials.adjustedGrandTotalKurus;
        platformCommissionKurus +=
          order.financials.adjustedPlatformCommissionKurus;
        vendorNetPayoutKurus += order.financials.adjustedVendorNetPayoutKurus;
      }

      for (const sub of order.subOrders) {
        const isAfterSales =
          sub.status === 'İptal talebi oluşturuldu' ||
          sub.status === 'İptal edildi' ||
          sub.status === 'İade talebi oluşturuldu' ||
          sub.status === 'İade sürecinde' ||
          sub.status === 'İade tamamlandı' ||
          (sub.afterSalesRequests?.length ?? 0) > 0;
        if (isAfterSales) {
          cancelOrReturnSubOrders += 1;
        }
      }
    }

    const activeVendorsCount = vendorRows.filter(
      (v) => v.governance.status === 'approved'
    ).length;
    const pendingVendorsCount = vendorRows.filter(
      (v) => v.governance.status === 'pending'
    ).length;
    const suspendedVendorsCount = vendorRows.filter(
      (v) => v.governance.status === 'suspended'
    ).length;

    const pendingProductsCount = productRows.filter(
      (p) => p.moderation.status === 'pending'
    ).length;
    const publishedProductsCount = productRows.filter(
      (p) => p.moderation.status === 'approved'
    ).length;

    return {
      grossSalesKurus,
      platformCommissionKurus,
      vendorNetPayoutKurus,
      totalOrdersCount: orders.length,
      totalSubOrders,
      cancelOrReturnSubOrders,
      activeVendorsCount,
      pendingVendorsCount,
      suspendedVendorsCount,
      pendingProductsCount,
      publishedProductsCount,
    };
  }, [orders, vendorRows, productRows]);

  const pendingTasks = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      count: number;
      detail: string;
      tone: AdminStatusTone;
      moduleId: AdminModuleId;
      subView: string;
    }> = [
      {
        id: 'task-vendors',
        title: 'Onay Bekleyen Üretici Başvuruları',
        count: metrics.pendingVendorsCount,
        detail:
          'Atölye kanıtları ve belge doğrulaması tamamlanan başvurular incelenmeyi bekliyor.',
        tone: metrics.pendingVendorsCount > 0 ? 'warning' : 'success',
        moduleId: 'ureticiler',
        subView: 'bekleyenler',
      },
      {
        id: 'task-products',
        title: 'Moderasyon Bekleyen Ürünler',
        count: metrics.pendingProductsCount,
        detail:
          'El işçiliği standartları ve görsel kalite kontrolü bekleyen ürün listelemeleri.',
        tone: metrics.pendingProductsCount > 0 ? 'warning' : 'success',
        moduleId: 'urunler',
        subView: 'bekleyenler',
      },
      {
        id: 'task-returns',
        title: 'İptal ve İade Talepleri',
        count: metrics.cancelOrReturnSubOrders,
        detail:
          'Üretici bazlı iptal/iade süreçleri ve hakediş mahsuplaşması takibi.',
        tone: metrics.cancelOrReturnSubOrders > 0 ? 'danger' : 'success',
        moduleId: 'siparisler',
        subView: 'iptal-iade',
      },
      {
        id: 'task-suspended',
        title: 'Askıya Alınan Üretici İncelemeleri',
        count: metrics.suspendedVendorsCount,
        detail:
          'Geçici askıya alınmış atölyelerin belge ve sevkiyat uyum kontrolleri.',
        tone: metrics.suspendedVendorsCount > 0 ? 'info' : 'neutral',
        moduleId: 'ureticiler',
        subView: 'askiya-alinanlar',
      },
    ];
    return items;
  }, [metrics]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
            Yönetim Genel Bakış
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            ARASTA pazaryerinin canlı demo sipariş, üretici, ürün moderasyonu ve
            hakediş özet metrikleri.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminStatusTag
            label={`Aktif Rol: ${session.role.name}`}
            tone="info"
          />
          <AdminStatusTag label="E-posta Kanalı Aktif" tone="success" />
        </div>
      </div>

      <AdminDemoNoticeBanner compact />

      {/* 8 Core KPI Cards */}
      <section
        aria-label="Platform Özet Göstergeleri"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3"
      >
        <AdminKpiCard
          label="Toplam Satış Hacmi (GMV)"
          value={formatKurusTRY(metrics.grossSalesKurus)}
          subtext="Başarısız test ödemeleri hariç net sipariş toplamı"
          tone="info"
          icon={<TrendingUp className="w-4 h-4" />}
          onClick={
            canAccessAdminModule(session, 'siparisler')
              ? () => onNavigateModule('siparisler', 'ana-siparisler')
              : undefined
          }
        />
        <AdminKpiCard
          label="Toplam Sipariş"
          value={`${metrics.totalOrdersCount}`}
          subtext={`${metrics.totalSubOrders} üretici alt siparişi`}
          tone="neutral"
          icon={<ShoppingBag className="w-4 h-4" />}
          onClick={
            canAccessAdminModule(session, 'siparisler')
              ? () => onNavigateModule('siparisler', 'ana-siparisler')
              : undefined
          }
        />
        <AdminKpiCard
          label="Aktif Üretici Sayısı"
          value={`${metrics.activeVendorsCount}`}
          subtext={`Toplam ${vendorRows.length} kayıtlı / başvuran atölye`}
          tone="success"
          icon={<Store className="w-4 h-4" />}
          onClick={
            canAccessAdminModule(session, 'ureticiler')
              ? () => onNavigateModule('ureticiler', 'onaylananlar')
              : undefined
          }
        />
        <AdminKpiCard
          label="Onay Bekleyen Üretici"
          value={`${metrics.pendingVendorsCount}`}
          subtext="Başvuru ve belge incelemesi bekliyor"
          tone={metrics.pendingVendorsCount > 0 ? 'warning' : 'success'}
          icon={<ClipboardList className="w-4 h-4" />}
          onClick={
            canAccessAdminModule(session, 'ureticiler')
              ? () => onNavigateModule('ureticiler', 'bekleyenler')
              : undefined
          }
        />
        <AdminKpiCard
          label="Onay Bekleyen Ürünler"
          value={`${metrics.pendingProductsCount}`}
          subtext={`${metrics.publishedProductsCount} yayındaki ürün`}
          tone={metrics.pendingProductsCount > 0 ? 'warning' : 'success'}
          icon={<Package className="w-4 h-4" />}
          onClick={
            canAccessAdminModule(session, 'urunler')
              ? () => onNavigateModule('urunler', 'bekleyenler')
              : undefined
          }
        />
        <AdminKpiCard
          label="İade ve İptal Talepleri"
          value={`${metrics.cancelOrReturnSubOrders}`}
          subtext="İptal / iade kaydı bulunan alt siparişler"
          tone={metrics.cancelOrReturnSubOrders > 0 ? 'danger' : 'success'}
          icon={<AlertCircle className="w-4 h-4" />}
          onClick={
            canAccessAdminModule(session, 'siparisler')
              ? () => onNavigateModule('siparisler', 'iptal-iade')
              : undefined
          }
        />
        <AdminKpiCard
          label="Platform Komisyon Geliri"
          value={formatKurusTRY(metrics.platformCommissionKurus)}
          subtext="%12 standart pazaryeri hizmet bedeli (Demo)"
          tone="info"
          icon={<Banknote className="w-4 h-4" />}
          onClick={
            canAccessAdminModule(session, 'finans')
              ? () => onNavigateModule('finans', 'ozet')
              : undefined
          }
        />
        <AdminKpiCard
          label="Üretici Hakedişleri"
          value={formatKurusTRY(metrics.vendorNetPayoutKurus)}
          subtext="Komisyon sonrası net atölye hakediş toplamı (Demo)"
          tone="success"
          icon={<Wallet className="w-4 h-4" />}
          onClick={
            canAccessAdminModule(session, 'finans')
              ? () => onNavigateModule('finans', 'hakedisler')
              : undefined
          }
        />
      </section>

      {/* Two-Column Operational Section */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Pending Admin Tasks */}
        <section className="xl:col-span-5 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-[#0F172A]" />
              <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A]">
                Bekleyen Yönetim Görevleri
              </h2>
            </div>
            <AdminStatusTag label="Operasyon Kuyruğu" tone="neutral" />
          </div>

          <div className="divide-y divide-[#E2E8F0] flex-1">
            {pendingTasks.map((task) => {
              const allowed = canAccessAdminModule(session, task.moduleId);
              return (
                <div
                  key={task.id}
                  className="p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-[#0F172A]">
                        {task.title}
                      </p>
                      <AdminStatusTag
                        label={`${task.count} kayıt`}
                        tone={task.tone}
                      />
                    </div>
                    <p className="text-[11px] text-[#64748B] mt-1 leading-snug">
                      {task.detail}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!allowed}
                    onClick={() => onNavigateModule(task.moduleId, task.subView)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  >
                    <span>İncele</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Operations / Audit Feed */}
        <section className="xl:col-span-7 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A]">
                Son İşlemler ve Denetim Akışı
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Onay, red, askıya alma ve sipariş müdahaleleri anlık olarak kaydedilir.
              </p>
            </div>
            {canAccessAdminModule(session, 'denetim-kayitlari') && (
              <button
                type="button"
                onClick={() => onNavigateModule('denetim-kayitlari')}
                className="text-[11px] font-bold text-[#2563EB] hover:underline shrink-0"
              >
                Tüm Kayıtlar →
              </button>
            )}
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                  <th className="px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.05em] text-[#475569] whitespace-nowrap">
                    Zaman
                  </th>
                  <th className="px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.05em] text-[#475569] whitespace-nowrap">
                    Yönetici / Rol
                  </th>
                  <th className="px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.05em] text-[#475569] whitespace-nowrap">
                    Modül &amp; İşlem
                  </th>
                  <th className="px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.05em] text-[#475569]">
                    Hedef &amp; Özet
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-xs">
                {auditLogs.slice(0, 6).map((log) => (
                  <tr key={log.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3.5 py-2.5 text-[11px] text-[#475569] whitespace-nowrap tabular-nums">
                      {log.timestamp}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <p className="font-bold text-[#0F172A]">{log.actorName}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {log.actorRoleName}
                      </p>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-[11px] font-semibold text-[#334155]">
                          {getModuleLabel(log.moduleId)}
                        </span>
                        <AdminStatusTag
                          label={ADMIN_ACTION_LABELS[log.action]}
                          tone={
                            log.severity === 'critical'
                              ? 'danger'
                              : log.severity === 'warning'
                                ? 'warning'
                                : 'info'
                          }
                        />
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 min-w-[220px]">
                      <p className="font-semibold text-[#0F172A]">
                        {log.targetLabel}
                      </p>
                      <p className="text-[11px] text-[#475569] mt-0.5">
                        {log.summary}
                      </p>
                      {log.reason && (
                        <p className="text-[11px] text-[#991B1B] mt-0.5">
                          Gerekçe: {log.reason}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

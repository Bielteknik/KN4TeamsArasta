import React, { useMemo, useState } from 'react';
import {
  Ban,
  Download,
  Mail,
  Server,
  Shield,
} from 'lucide-react';
import {
  DEFAULT_ADMIN_PLATFORM_SETTINGS,
  DEMO_ADMIN_ACCOUNTS,
} from '../../data/adminDemoData';
import {
  AdminAuditLogEntry,
  AdminCommissionConfig,
  AdminModuleId,
  AdminRoleId,
  AdminUserSession,
} from '../../types/admin';
import {
  ADMIN_ACTION_LABELS,
  ADMIN_NAVIGATION_MODULES,
  ADMIN_ROLE_LIST,
  ALL_ADMIN_ACTIONS,
  getModuleLabel,
  hasAdminPermission,
  roleHasPermission,
} from '../../utils/adminRbac';
import {
  AdminDataTable,
  AdminStatusTag,
  AdminTableColumn,
} from './shared/AdminPrimitives';

interface AdminSecondaryModulesViewProps {
  moduleId: AdminModuleId;
  session: AdminUserSession;
  auditLogs: AdminAuditLogEntry[];
  commissionConfig?: AdminCommissionConfig;
  onSwitchDemoRole: (roleId: AdminRoleId) => void;
  onExportAuditCsv: () => void;
}

export const AdminSecondaryModulesView: React.FC<
  AdminSecondaryModulesViewProps
> = ({
  moduleId,
  session,
  auditLogs,
  commissionConfig,
  onSwitchDemoRole,
  onExportAuditCsv,
}) => {
  const [auditSearch, setAuditSearch] = useState('');
  const [selectedMatrixRole, setSelectedMatrixRole] = useState<AdminRoleId>(
    session.user.roleId
  );

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLocaleLowerCase('tr');
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.actorName.toLocaleLowerCase('tr').includes(q) ||
        l.actorRoleName.toLocaleLowerCase('tr').includes(q) ||
        l.targetLabel.toLocaleLowerCase('tr').includes(q) ||
        l.summary.toLocaleLowerCase('tr').includes(q) ||
        (l.reason ?? '').toLocaleLowerCase('tr').includes(q)
    );
  }, [auditLogs, auditSearch]);

  // ------------------------------------------------------------------
  // 11. KULLANICI VE YETKİ YÖNETİMİ (RBAC MATRİSİ)
  // ------------------------------------------------------------------
  if (moduleId === 'yetki-yonetimi') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-extrabold text-[#0F172A]">
              Kullanıcı ve Yetki Yönetimi (RBAC)
            </h1>
            <p className="text-xs text-[#475569] mt-0.5">
              9 yönetici rolü, 14 modül ve 8 eylem düzeyi için ayrıştırılmış rol
              &amp; izin mimarisi (ASP.NET Core Policy uyumlu).
            </p>
          </div>
          <AdminStatusTag label="9 Rol · 8 İşlem Yetkisi" tone="info" />
        </div>

        {/* Role Selector + Demo Switcher */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A] flex items-center gap-1.5">
              <Shield className="w-4 h-4" />
              <span>Rol Yetki Matrisi İnceleme</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedMatrixRole}
                onChange={(e) =>
                  setSelectedMatrixRole(e.target.value as AdminRoleId)
                }
                aria-label="İncelenecek rol"
                className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]"
              >
                {ADMIN_ROLE_LIST.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.aspnetPolicyName})
                  </option>
                ))}
              </select>
              {selectedMatrixRole !== session.user.roleId && (
                <button
                  type="button"
                  onClick={() => onSwitchDemoRole(selectedMatrixRole)}
                  className="px-3 py-1.5 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold"
                >
                  Bu Rol ile Test Et (Demo)
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E2E8F0] rounded-[8px]">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                  <th className="px-3 py-2 text-[11px] font-bold uppercase text-[#475569] whitespace-nowrap">
                    Modül
                  </th>
                  {ALL_ADMIN_ACTIONS.map((act) => (
                    <th
                      key={act}
                      className="px-2.5 py-2 text-[11px] font-bold uppercase text-[#475569] text-center whitespace-nowrap"
                    >
                      {ADMIN_ACTION_LABELS[act]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {ADMIN_NAVIGATION_MODULES.map((mod) => (
                  <tr key={mod.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-3 py-2 font-semibold text-[#0F172A] whitespace-nowrap">
                      {mod.label}
                    </td>
                    {ALL_ADMIN_ACTIONS.map((act) => {
                      const allowed = roleHasPermission(
                        selectedMatrixRole,
                        mod.id,
                        act
                      );
                      return (
                        <td key={act} className="px-2.5 py-2 text-center">
                          {allowed ? (
                            <span className="inline-block px-1.5 py-0.5 rounded-[4px] bg-[#ECFDF5] text-[#166534] border border-[#BBF7D0] text-[10px] font-bold">
                              İzinli
                            </span>
                          ) : (
                            <span className="text-[#CBD5E1] font-bold">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Demo Admin Accounts List */}
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A]">
              Tanımlı Demo Yönetici Hesapları ({DEMO_ADMIN_ACCOUNTS.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                  <th className="px-3.5 py-2 text-[11px] font-bold uppercase text-[#475569]">
                    Ad Soyad
                  </th>
                  <th className="px-3.5 py-2 text-[11px] font-bold uppercase text-[#475569]">
                    Kurumsal E-posta
                  </th>
                  <th className="px-3.5 py-2 text-[11px] font-bold uppercase text-[#475569]">
                    Rol
                  </th>
                  <th className="px-3.5 py-2 text-[11px] font-bold uppercase text-[#475569]">
                    Birim
                  </th>
                  <th className="px-3.5 py-2 text-[11px] font-bold uppercase text-[#475569]">
                    Durum
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {DEMO_ADMIN_ACCOUNTS.map((acc) => {
                  const role = ADMIN_ROLE_LIST.find((r) => r.id === acc.roleId);
                  return (
                    <tr key={acc.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-3.5 py-2.5 font-bold text-[#0F172A]">
                        {acc.fullName}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#334155]">
                        {acc.email}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <AdminStatusTag
                          label={role?.name ?? acc.roleId}
                          tone="info"
                        />
                      </td>
                      <td className="px-3.5 py-2.5 text-[#475569]">
                        {acc.department}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <AdminStatusTag
                          label={
                            acc.id === session.user.id
                              ? 'Aktif Oturum'
                              : 'E-posta Doğrulandı'
                          }
                          tone={
                            acc.id === session.user.id ? 'success' : 'neutral'
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 12. SİSTEM AYARLARI (E-POSTA AKTİF, SMS TAMAMEN KAPALI)
  // ------------------------------------------------------------------
  if (moduleId === 'sistem-ayarlari') {
    const cfg = DEFAULT_ADMIN_PLATFORM_SETTINGS;
    const activeCommissionPct =
      commissionConfig?.defaultRatePercent ?? cfg.commissionRatePercent;
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A]">
            Sistem Ayarları ve Entegrasyon Politikası
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            Bildirim kanalları, ticari parametreler ve hedef ASP.NET Core /
            PostgreSQL mimari konfigürasyonu.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Notification Channels Policy */}
          <section className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4 space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A]">
              Doğrulama ve Bildirim Kanalları
            </h2>

            <div className="border border-[#BBF7D0] bg-[#ECFDF5] rounded-[8px] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#166534] inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4" />
                  <span>E-posta Kanalı (Aktif Ana Kanal)</span>
                </span>
                <AdminStatusTag label="Aktif (Demo)" tone="success" />
              </div>
              <p className="text-[11px] text-[#166534] leading-relaxed">
                Gönderici:{' '}
                <strong className="font-mono">
                  {cfg.notificationChannels.email.senderAddress}
                </strong>
                . Hesap doğrulama, üretici onay bildirimi ve sipariş e-postaları
                yalnızca e-posta kanalı üzerinden tasarlanmıştır (ön yüz
                prototipinde gerçek e-posta gönderimi yapılmaz).
              </p>
            </div>

            <div className="border border-[#FECACA] bg-[#FEF2F2] rounded-[8px] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[#991B1B] inline-flex items-center gap-1.5">
                  <Ban className="w-4 h-4" />
                  <span>SMS Kanalı</span>
                </span>
                <AdminStatusTag label="Tamamen Kapalı" tone="danger" />
              </div>
              <p className="text-[11px] text-[#991B1B] leading-relaxed">
                {cfg.notificationChannels.sms.reason} SMS gönderimi, OTP veya
                SMS bildirim akışı kapalıdır ve devreye alınmamıştır.
              </p>
            </div>
          </section>

          {/* Target Backend Architecture */}
          <section className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4 space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A] flex items-center gap-1.5">
              <Server className="w-4 h-4" />
              <span>Hedef Sunucu Mimarisi (Bağlantı Sözleşmesi Hazır)</span>
            </h2>

            <dl className="divide-y divide-[#E2E8F0] text-xs">
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Aktif Varsayılan Komisyon</dt>
                <dd className="font-bold text-[#0F172A] tabular-nums">
                  %{activeCommissionPct} (Finans modülünden yönetilir)
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Backend Çerçevesi</dt>
                <dd className="font-bold text-[#0F172A]">
                  {cfg.targetBackendArchitecture.runtime}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Veri Erişim (ORM)</dt>
                <dd className="font-bold text-[#0F172A]">
                  {cfg.targetBackendArchitecture.orm}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Veritabanı</dt>
                <dd className="font-bold text-[#0F172A]">
                  {cfg.targetBackendArchitecture.database}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Yetkilendirme</dt>
                <dd className="font-bold text-[#0F172A] text-right">
                  {cfg.targetBackendArchitecture.authMechanism}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-[#64748B]">Mevcut İstemci Katmanı</dt>
                <dd className="font-semibold text-[#92400E] text-right">
                  {cfg.targetBackendArchitecture.currentClientPersistence}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // 13. DENETİM KAYITLARI (CANLI AUDIT LOG)
  // ------------------------------------------------------------------
  const canExport = hasAdminPermission(session, 'denetim-kayitlari', 'export');
  const auditCols: AdminTableColumn<AdminAuditLogEntry>[] = [
    {
      key: 'time',
      header: 'Zaman Damgası',
      render: (l) => (
        <span className="text-[11px] text-[#475569] whitespace-nowrap tabular-nums">
          {l.timestamp}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Yönetici / Rol',
      render: (l) => (
        <div>
          <p className="font-bold text-[#0F172A]">{l.actorName}</p>
          <p className="text-[11px] text-[#64748B]">{l.actorRoleName}</p>
        </div>
      ),
    },
    {
      key: 'mod',
      header: 'Modül & İşlem',
      render: (l) => (
        <div className="flex flex-col items-start gap-1">
          <span className="text-[11px] font-semibold text-[#334155]">
            {getModuleLabel(l.moduleId)}
          </span>
          <AdminStatusTag
            label={ADMIN_ACTION_LABELS[l.action]}
            tone={
              l.severity === 'critical'
                ? 'danger'
                : l.severity === 'warning'
                  ? 'warning'
                  : 'info'
            }
          />
        </div>
      ),
    },
    {
      key: 'target',
      header: 'Hedef & Detay',
      minWidthClass: 'min-w-[260px]',
      render: (l) => (
        <div>
          <p className="font-bold text-[#0F172A]">{l.targetLabel}</p>
          <p className="text-[11px] text-[#475569]">{l.summary}</p>
          {l.reason && (
            <p className="text-[11px] text-[#991B1B] mt-0.5">
              Gerekçe: {l.reason}
            </p>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-extrabold text-[#0F172A]">
          Denetim Kayıtları (Audit Log)
        </h1>
        <p className="text-xs text-[#475569] mt-0.5">
          Yönetim merkezinde gerçekleştirilen tüm onay, red, askıya alma, finans
          ve içerik müdahaleleri kronolojik olarak kaydedilir.
        </p>
      </div>

      <AdminDataTable
        rows={filteredAuditLogs}
        columns={auditCols}
        rowKey={(l) => l.id}
        searchValue={auditSearch}
        onSearchChange={setAuditSearch}
        searchPlaceholder="Yönetici, modül, hedef veya gerekçe ara..."
        actionSlot={
          <button
            type="button"
            disabled={!canExport}
            onClick={onExportAuditCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV İndir</span>
          </button>
        }
        emptyTitle="Denetim kaydı bulunamadı"
      />
    </div>
  );
};

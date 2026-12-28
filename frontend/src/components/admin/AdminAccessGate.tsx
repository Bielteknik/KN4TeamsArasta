import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { DEMO_ADMIN_ACCOUNTS } from '../../data/adminDemoData';
import { loginWithBackend } from '../../services/authApi';
import { USE_BACKEND_CATALOG } from '../../services/catalogApi';
import { USE_BACKEND_COMMERCE } from '../../services/commerceApi';
import { AdminRoleId, AdminUserAccount, AdminUserSession } from '../../types/admin';
import { ADMIN_ROLES, getAccessibleModules } from '../../utils/adminRbac';
import { formatTurkishDateTime } from '../../utils/commerce';
import { AdminDemoNoticeBanner, AdminStatusTag } from './shared/AdminPrimitives';

interface AdminAccessGateProps {
  requestedPath: string;
  onAuthenticate: (session: AdminUserSession) => void;
  onReturnToStorefront: () => void;
}

export const AdminAccessGate: React.FC<AdminAccessGateProps> = ({
  requestedPath,
  onAuthenticate,
  onReturnToStorefront,
}) => {
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    DEMO_ADMIN_ACCOUNTS[0].id
  );
  const [emailInput, setEmailInput] = useState<string>(
    DEMO_ADMIN_ACCOUNTS[0].email
  );
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isBackendAuthMode = USE_BACKEND_CATALOG || USE_BACKEND_COMMERCE;

  const selectedAccount: AdminUserAccount =
    DEMO_ADMIN_ACCOUNTS.find((a) => a.id === selectedAccountId) ??
    DEMO_ADMIN_ACCOUNTS[0];
  const selectedRole = ADMIN_ROLES[selectedAccount.roleId];

  const handleSelectAccount = (acc: AdminUserAccount) => {
    setSelectedAccountId(acc.id);
    setEmailInput(acc.email);
    setErrorMessage(null);
  };

  const handleDemoSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = emailInput.trim().toLowerCase();

    if (isBackendAuthMode && passwordInput.length > 0) {
      setIsAuthenticating(true);
      setErrorMessage(null);
      try {
        const res = await loginWithBackend(normalized, passwordInput);
        if (res.user.userType !== 'Admin' || !res.user.adminRoleId) {
          setErrorMessage('Bu hesap platform yönetim yetkisine sahip değil.');
          return;
        }
        const roleId = res.user.adminRoleId as AdminRoleId;
        const roleDef = ADMIN_ROLES[roleId];
        onAuthenticate({
          user: {
            id: res.user.id,
            fullName: res.user.fullName,
            email: res.user.email,
            roleId,
            department: res.user.department ?? 'Platform Yönetimi',
            isActive: res.user.isActive,
            emailVerified: res.user.emailVerified,
            isDemoAccount: false,
            lastLoginAt: formatTurkishDateTime(new Date()),
          },
          role: roleDef,
          authenticatedAt: formatTurkishDateTime(new Date()),
          authMode: 'backend_jwt',
          verificationChannel: 'email',
        });
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Yönetici girişi başarısız.');
      } finally {
        setIsAuthenticating(false);
      }
      return;
    }

    const matched = DEMO_ADMIN_ACCOUNTS.find(
      (a) => a.email.toLowerCase() === normalized
    );
    if (!matched) {
      setErrorMessage(
        'Girilen kurumsal e-posta adresi yetkili yönetici listesinde bulunamadı. Müşteri veya üretici hesapları bu alana erişemez.'
      );
      return;
    }
    if (!matched.isActive || !matched.emailVerified) {
      setErrorMessage('Hesap pasif veya e-posta doğrulaması tamamlanmamış.');
      return;
    }
    const roleDef = ADMIN_ROLES[matched.roleId];
    onAuthenticate({
      user: matched,
      role: roleDef,
      authenticatedAt: formatTurkishDateTime(new Date()),
      authMode: 'client_demo_session',
      verificationChannel: 'email',
    });
  };

  const previewModuleCount = getAccessibleModules({
    user: selectedAccount,
    role: selectedRole,
    authenticatedAt: '',
    authMode: 'client_demo_session',
    verificationChannel: 'email',
  }).length;

  return (
    <div
      data-admin-guard="unauthorized"
      className="min-h-screen bg-[#F4F5F7] text-[#0F172A] flex flex-col"
    >
      {/* Top Corporate Bar */}
      <header className="h-14 bg-[#0F172A] text-[#FFFFFF] border-b border-[#1E293B] px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-[8px] bg-[#1E293B] border border-[#334155] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#FFFFFF]" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold tracking-[0.14em] uppercase truncate">
              ARASTA · PLATFORM YÖNETİM MERKEZİ
            </p>
            <p className="text-[11px] text-[#94A3B8] truncate">
              Yetkili Personel Erişim Kapısı
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onReturnToStorefront}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#334155] bg-[#1E293B] text-xs font-semibold text-[#E2E8F0] hover:bg-[#334155] transition-colors shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Çarşıya Dön</span>
        </button>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-5">
        {/* Unauthorized Guard Banner */}
        <div className="bg-[#FFFFFF] border border-[#FECACA] border-l-[4px] border-l-[#DC2626] rounded-[8px] p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm font-extrabold text-[#0F172A]">
                Yetkisiz Erişim Engellendi — Yalnızca ARASTA Yetkili Yöneticileri
              </h1>
              <AdminStatusTag label="Korunan Alan" tone="danger" />
            </div>
            <p className="text-xs text-[#475569] mt-1 leading-relaxed">
              İstenen yol:{' '}
              <code className="font-mono text-[11px] bg-[#F1F5F9] px-1.5 py-0.5 rounded-[4px] text-[#0F172A]">
                {requestedPath}
              </code>
              . Müşteri hesabı (<code className="font-mono">/hesabim</code>) ve
              üretici paneli (<code className="font-mono">/uretici-paneli</code>)
              oturumları bu çalışma alanına erişemez. Devam etmek için kurumsal
              yönetici oturumu başlatın.
            </p>
          </div>
        </div>

        <AdminDemoNoticeBanner message="Bu oturum ekranı, 9 farklı yönetici rolünün RBAC yetki sınırlarını doğrulamak için istemci taraflı demo oturumu oluşturur. Üretim ortamında kimlik doğrulama ve politika zorunluluğu ASP.NET Core (.NET 10) JWT + PostgreSQL sunucu katmanında uygulanacaktır. E-posta tek doğrulama kanalıdır; SMS tamamen kapalıdır." />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Role-Based Demo Account Selector */}
          <section className="lg:col-span-7 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A]">
                  Yetkili Yönetici Rolleri (9 Rol · Demo Test Profilleri)
                </h2>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Rol bazlı menü ve işlem yetkilerini test etmek için bir profil seçin.
                </p>
              </div>
              <AdminStatusTag label="RBAC Aktif" tone="info" />
            </div>

            <div className="divide-y divide-[#E2E8F0] max-h-[420px] overflow-y-auto">
              {DEMO_ADMIN_ACCOUNTS.map((acc) => {
                const role = ADMIN_ROLES[acc.roleId];
                const isSelected = acc.id === selectedAccountId;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => handleSelectAccount(acc)}
                    className={`w-full px-4 py-3 text-left flex items-start justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#0F172A]">
                          {role.name}
                        </span>
                        <span className="text-[11px] text-[#64748B]">
                          · {acc.fullName}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#475569] mt-0.5 leading-snug">
                        {role.description}
                      </p>
                      <p className="text-[11px] font-mono text-[#64748B] mt-1">
                        {acc.email} · Policy: {role.aspnetPolicyName}
                      </p>
                    </div>
                    <div className="shrink-0 mt-0.5">
                      {isSelected ? (
                        <CheckCircle2 className="w-4 h-4 text-[#2563EB]" />
                      ) : (
                        <span className="w-4 h-4 rounded-[4px] border border-[#CBD5E1] block" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right: Corporate Sign-In Form */}
          <section className="lg:col-span-5 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
              <h2 className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#0F172A]">
                Yönetim Merkezi Oturumu Başlat
              </h2>
            </div>

            <form onSubmit={handleDemoSignIn} className="p-4 space-y-4">
              <div>
                <label
                  htmlFor="admin-email-input"
                  className="block text-[11px] font-bold uppercase tracking-[0.04em] text-[#334155] mb-1.5"
                >
                  Kurumsal E-posta Adresi
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-email-input"
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      setErrorMessage(null);
                    }}
                    placeholder="ad.soyad@arasta.org.tr"
                    className="w-full pl-9 pr-3 py-2 h-[38px] rounded-[8px] border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
              </div>

              {isBackendAuthMode && (
                <div>
                  <label
                    htmlFor="admin-password-input"
                    className="block text-[11px] font-bold uppercase tracking-[0.04em] text-[#334155] mb-1.5"
                  >
                    Yönetici Parolası (Backend JWT)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="admin-password-input"
                      type="password"
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        setErrorMessage(null);
                      }}
                      placeholder="Parolanızı girin"
                      className="w-full pl-9 pr-3 py-2 h-[38px] rounded-[8px] border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#0F172A]"
                    />
                  </div>
                </div>
              )}

              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B]">Seçili Yönetici</span>
                  <span className="font-bold text-[#0F172A]">
                    {selectedAccount.fullName}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B]">Rol &amp; Yetki Grubu</span>
                  <AdminStatusTag label={selectedRole.name} tone="info" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#64748B]">Erişilebilir Modül</span>
                  <span className="font-bold text-[#0F172A] tabular-nums">
                    {previewModuleCount} / 14 Modül
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1.5 border-t border-[#E2E8F0]">
                  <span className="text-[#64748B]">Doğrulama Kanalı</span>
                  <span className="font-semibold text-[#166534]">
                    Yalnızca E-posta (SMS Kapalı)
                  </span>
                </div>
              </div>

              {errorMessage && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] p-3 text-xs text-[#991B1B] font-medium">
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <UserCheck className="w-4 h-4" />
                <span>{selectedRole.name} Olarak Yönetim Merkezine Gir</span>
              </button>

              <div className="pt-2 border-t border-[#E2E8F0] flex items-start gap-2 text-[11px] text-[#64748B]">
                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#475569]" />
                <p className="leading-snug">
                  Çalışma alanları kesin olarak ayrılmıştır: Müşteri hesabı ve
                  üretici paneli verileri etkilenmez; yapılan moderasyon
                  aksiyonları denetim kaydına yazılır.
                </p>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
};

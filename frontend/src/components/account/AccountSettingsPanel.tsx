import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Info,
  KeyRound,
  Lock,
  Mail,
  Monitor,
  Shield,
  Trash2,
} from 'lucide-react';
import {
  CustomerAccountPreferences,
  CustomerProfile,
} from '../../types/mall';

interface AccountSettingsPanelProps {
  profile: CustomerProfile;
  preferences: CustomerAccountPreferences;
  useBackendAccount?: boolean;
  emailVerified?: boolean;
  smsEnabled?: boolean;
  onUpdatePreferences: (next: CustomerAccountPreferences) => void;
  onUpdateProfile: (next: CustomerProfile) => void;
  onOpenVendorPanel: () => void;
  onOpenArtisanStudioModal: () => void;
}

export const AccountSettingsPanel: React.FC<AccountSettingsPanelProps> = ({
  profile,
  preferences,
  useBackendAccount = false,
  emailVerified = false,
  smsEnabled = false,
  onUpdatePreferences,
  onUpdateProfile,
  onOpenVendorPanel,
  onOpenArtisanStudioModal,
}) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

  const [closureOpen, setClosureOpen] = useState(false);
  const [closureReason, setClosureReason] = useState('');
  const [closureConfirmed, setClosureConfirmed] = useState(false);
  const [closureError, setClosureError] = useState<string | null>(null);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordNotice(null);

    if (currentPassword.trim().length < 4) {
      setPasswordError('Mevcut parola alanını girin (en az 4 karakter).');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Yeni parola en az 8 karakter uzunluğunda olmalıdır.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Yeni parola ve parola tekrarı birbiriyle eşleşmiyor.');
      return;
    }

    // Security rule: never store plaintext passwords in localStorage or state.
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    onUpdatePreferences({
      ...preferences,
      demoPasswordUpdatedAt: '26 Aralık 2026 (Yerel Demo Doğrulama)',
    });
    setPasswordNotice(
      'Parola kural kontrolü tamamlandı. Güvenlik gereği düz metin parola tarayıcıda saklanmaz; canlı kimlik doğrulama sunucusu bağlı olmadığından bu işlem yerel önizleme olarak kaydedildi.'
    );
  };

  const handleClosureSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setClosureError(null);
    if (!closureReason.trim() || closureReason.trim().length < 5) {
      setClosureError('Lütfen kapatma talebi gerekçenizi kısaca yazın.');
      return;
    }
    if (!closureConfirmed) {
      setClosureError(
        'Devam etmek için yerel demo kapatma talebi onay kutusunu işaretleyin.'
      );
      return;
    }

    onUpdateProfile({
      ...profile,
      accountStatus: 'Kapatma Talebi Alındı (Demo)',
      closureRequest: {
        requestedAt: '26 Aralık 2026',
        reason: closureReason.trim(),
        status: 'Talep Alındı (Demo)',
      },
    });
    setClosureOpen(false);
    setClosureReason('');
    setClosureConfirmed(false);
  };

  const handleCancelClosureRequest = () => {
    onUpdateProfile({
      ...profile,
      accountStatus: 'Aktif Hesap (Yerel Demo)',
      closureRequest: undefined,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Communication & Email Policy Preferences */}
      <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-5">
        <div className="pb-4 border-b border-[var(--theme-border)]">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
            <Mail className="w-3.5 h-3.5" />
            <span>İletişim ve E-posta Politikası</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)] mt-1">
            İletişim ve E-posta Tercihleri
          </h2>
          <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] mt-1 leading-relaxed">
            Kayıtlı e-posta adresiniz ({profile.email}) hesap doğrulama, sipariş ve resmi iletişim kanalı olarak kalır. Sipariş ve güvenlik bilgilendirmeleri dışında kalan e-postaları buradan yönetebilirsiniz.
          </p>
        </div>

        {(
          [
            {
              key: 'orderUpdates',
              title: 'Sipariş, kargo ve iade durum e-postaları',
              desc: 'Alt sipariş hazırlanma, kargo teslim ve iade talebi bilgilendirmeleri.',
            },
            {
              key: 'messageAlerts',
              title: 'Üretici mesaj bildirimleri',
              desc: 'Atölyelerden siparişiniz veya özel teklifiniz hakkında yanıt geldiğinde uyarı.',
            },
            {
              key: 'followedStoreAnnouncements',
              title: 'Takip edilen atölye duyuruları',
              desc: 'Takip ettiğiniz ustaların yeni koleksiyon ve sınırlı üretim bildirimleri.',
            },
            {
              key: 'editorialNewsletter',
              title: 'ARASTA Dergi & zanaat hikâyeleri',
              desc: 'Haftalık zanaat röportajları ve usta-çırak atölye öyküleri.',
            },
            {
              key: 'workshopInvites',
              title: 'Atölye buluşmaları ve etkinlik davetleri',
              desc: 'Usta sohbetleri ve yerel sergi duyuruları.',
            },
            {
              key: 'campaignEmails',
              title: 'Dönemsel çarşı seçkileri ve tanıtım e-postaları',
              desc: 'Kampanya ve yeni sezon vitrin özetleri (isteğe bağlı).',
            },
          ] as const
        ).map((item) => (
          <label
            key={item.key}
            className="flex items-start justify-between gap-4 p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] cursor-pointer"
          >
            <div>
              <p className="text-sm font-bold text-[var(--theme-text)]">
                {item.title}
              </p>
              <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                {item.desc}
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(preferences[item.key])}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  [item.key]: e.target.checked,
                })
              }
              className="w-5 h-5 mt-0.5 accent-[var(--theme-primary)] shrink-0"
            />
          </label>
        ))}
      </section>

      {/* 2. Security, Password UI & Session Info (Honest Demo Scope) */}
      <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6">
        <div className="pb-4 border-b border-[var(--theme-border)]">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
            <Lock className="w-3.5 h-3.5" />
            <span>Güvenlik ve Oturum</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-[var(--theme-text)] mt-1">
            Şifre Değiştirme ve Aktif Oturum Bilgisi
          </h3>
        </div>

        {/* Honest Scope Banner */}
        <div className="rounded-[8px] border border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/45 p-4 flex items-start gap-3 text-xs">
          <Info className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
          <p className="text-[var(--theme-text-muted)] leading-relaxed">
            {useBackendAccount ? (
              <>
                <strong className="text-[var(--theme-text)]">
                  Güvenlik ve Doğrulama Politikası:
                </strong>{' '}
                Aktif doğrulama kanalı yalnızca <strong>E-posta</strong>dır (
                {emailVerified ? 'Doğrulandı' : 'Doğrulama bekliyor'}). SMS gönderimi ve SMS doğrulaması kapalıdır (
                {smsEnabled ? 'Aktif' : 'Kapalı'}). Şifre sıfırlama işlemleri e-posta bağlantısı üzerinden yürütülür.
              </>
            ) : (
              <>
                <strong className="text-[var(--theme-text)]">
                  Güvenlik ve Prototip Sınırı:
                </strong>{' '}
                ARASTA bu aşamada canlı kimlik doğrulama sunucusuna bağlı değildir. Şifre değiştirme formu parola kurallarını doğrular ancak hiçbir parolayı tarayıcı belleğinde düz metin olarak saklamaz.
              </>
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Password Change Form */}
          <form
            onSubmit={handlePasswordSubmit}
            className="lg:col-span-7 space-y-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-5"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[var(--theme-accent)]" />
              <h4 className="text-sm font-bold text-[var(--theme-text)]">
                Şifre Güncelleme (Demo Doğrulama)
              </h4>
            </div>

            {passwordError && (
              <div
                role="alert"
                className="p-3 rounded-[8px] border border-[var(--theme-danger)] bg-[var(--theme-surface)] text-xs text-[var(--theme-danger)]"
              >
                {passwordError}
              </div>
            )}
            {passwordNotice && (
              <div
                role="status"
                className="p-3 rounded-[8px] border border-[var(--theme-success)] bg-[var(--theme-surface)] text-xs text-[var(--theme-success)] leading-relaxed"
              >
                {passwordNotice}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                Mevcut Şifre
              </label>
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                  Yeni Şifre (En az 8 karakter)
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                  Yeni Şifre (Tekrar)
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)]"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Şifre Kurallarını Doğrula</span>
              </button>
              {preferences.demoPasswordUpdatedAt && (
                <span className="text-[11px] text-[var(--theme-text-muted)]">
                  Son kontrol: {preferences.demoPasswordUpdatedAt}
                </span>
              )}
            </div>
          </form>

          {/* Session Info */}
          <div className="lg:col-span-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Monitor className="w-4 h-4 text-[var(--theme-accent)]" />
              <h4 className="text-sm font-bold text-[var(--theme-text)]">
                Oturum Bilgisi
              </h4>
            </div>
            <div className="space-y-2 text-xs text-[var(--theme-text-muted)] leading-relaxed">
              <p>
                Oturum Türü:{' '}
                <strong className="text-[var(--theme-text)]">
                  Yerel Tarayıcı Oturumu (Demo)
                </strong>
              </p>
              <p>
                Kayıtlı Kanal:{' '}
                <strong className="text-[var(--theme-text)]">{profile.email}</strong>
              </p>
              <p>
                Durum:{' '}
                <strong className="text-[var(--theme-text)]">
                  {profile.accountStatus ?? 'Aktif Hesap (Yerel Demo)'}
                </strong>
              </p>
              <p className="pt-2 border-t border-[var(--theme-border)]">
                Çoklu cihaz oturum sonlandırma özelliği canlı kimlik sunucusu entegrasyonunda aktifleşir.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Account Privacy Controls */}
      <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-4">
        <div className="pb-4 border-b border-[var(--theme-border)] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[var(--theme-accent)]" />
          <h3 className="text-lg font-bold text-[var(--theme-text)]">
            Hesap Gizliliği Tercihleri
          </h3>
        </div>

        {(
          [
            {
              key: 'allowArtisanDirectContact',
              title: 'Üreticilerin sipariş hakkında doğrudan mesaj başlatabilmesi',
              desc: 'Sipariş verdiğiniz atölyelerin ölçü veya teslimat teyidi için mesaj göndermesine izin verin.',
            },
            {
              key: 'showProfileCityInReviews',
              title: 'Ürün değerlendirmelerinde şehir bilgisi gösterimi',
              desc: 'Yorumlarınızda “İstanbul” gibi yalnızca şehir adınız görünür; açık adres paylaşılmaz.',
            },
            {
              key: 'personalizationHistory',
              title: 'Arama ve keşif geçmişini tarayıcıda hatırla',
              desc: 'Son aradığınız zanaat terimlerini hızlı öneri olarak gösterir.',
            },
          ] as const
        ).map((item) => (
          <label
            key={item.key}
            className="flex items-start justify-between gap-4 p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] cursor-pointer"
          >
            <div>
              <p className="text-sm font-bold text-[var(--theme-text)]">
                {item.title}
              </p>
              <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                {item.desc}
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences[item.key] !== false}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  [item.key]: e.target.checked,
                })
              }
              className="w-5 h-5 mt-0.5 accent-[var(--theme-primary)] shrink-0"
            />
          </label>
        ))}
      </section>

      {/* 4. Vendor Shortcuts */}
      <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
            Üretici &amp; Atölye Araçları
          </p>
          <h3 className="text-lg font-bold text-[var(--theme-text)] mt-1">
            Kendi El Emeği Mağazanızı Yönetin
          </h3>
          <p className="text-xs text-[var(--theme-text-muted)] mt-1">
            Üretici Yönetim Paneli’ne geçebilir veya hızlı mağaza stüdyosunu açabilirsiniz.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenArtisanStudioModal}
            className="px-4 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-accent)]"
          >
            Hızlı Mağaza Stüdyosu
          </button>
          <button
            type="button"
            onClick={onOpenVendorPanel}
            className="px-4 py-2.5 min-h-[44px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)]"
          >
            Üretici Panelini Aç
          </button>
        </div>
      </section>

      {/* 5. Account Closure Request */}
      <section className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[var(--theme-text)] flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-[var(--theme-danger)]" />
              <span>Hesap Kapatma Talebi</span>
            </h3>
            <p className="text-xs text-[var(--theme-text-muted)] mt-1">
              Hesabınızı kapatmak için talep kaydı oluşturabilirsiniz. Bu işlem demo modunda yerel kayıt olarak tutulur.
            </p>
          </div>
          {!profile.closureRequest && (
            <button
              type="button"
              onClick={() => setClosureOpen((p) => !p)}
              className="px-4 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-danger)] text-xs font-semibold text-[var(--theme-danger)] hover:bg-[var(--theme-danger)] hover:text-white transition-colors self-start sm:self-auto"
            >
              {closureOpen ? 'Vazgeç' : 'Kapatma Talebi Oluştur'}
            </button>
          )}
        </div>

        {profile.closureRequest && (
          <div className="rounded-[8px] border border-[var(--theme-warning)] bg-[var(--theme-background)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[var(--theme-warning)] shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold text-[var(--theme-text)]">
                  {profile.closureRequest.status} · {profile.closureRequest.requestedAt}
                </p>
                <p className="text-[var(--theme-text-muted)]">
                  Gerekçe: {profile.closureRequest.reason}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCancelClosureRequest}
              className="px-3.5 py-2 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)] shrink-0"
            >
              Talebi Geri Çek
            </button>
          </div>
        )}

        {closureOpen && !profile.closureRequest && (
          <form
            onSubmit={handleClosureSubmit}
            className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-5 space-y-4"
          >
            {closureError && (
              <div
                role="alert"
                className="p-3 rounded-[8px] border border-[var(--theme-danger)] bg-[var(--theme-surface)] text-xs text-[var(--theme-danger)]"
              >
                {closureError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-[var(--theme-text)] mb-1">
                Kapatma Gerekçesi *
              </label>
              <textarea
                rows={2}
                value={closureReason}
                onChange={(e) => setClosureReason(e.target.value)}
                placeholder="Hesap kapatma talebinizin nedenini kısaca paylaşın..."
                className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)]"
              />
            </div>
            <label className="inline-flex items-start gap-2 text-xs text-[var(--theme-text)] cursor-pointer">
              <input
                type="checkbox"
                checked={closureConfirmed}
                onChange={(e) => setClosureConfirmed(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-[var(--theme-danger)]"
              />
              <span>
                Açık siparişlerimin ve iade haklarımın tamamlanmasının ardından hesap kapatma talebimin işleme alınmasını onaylıyorum (Yerel demo kaydı).
              </span>
            </label>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-4 py-2.5 min-h-[42px] rounded-[8px] bg-[var(--theme-danger)] text-white text-xs font-semibold"
              >
                Hesap Kapatma Talebini Kaydet
              </button>
              <button
                type="button"
                onClick={() => setClosureOpen(false)}
                className="px-4 py-2.5 min-h-[42px] rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text-muted)]"
              >
                Vazgeç
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { X, Store, User, Check, Film, Image as ImageIcon, BookOpen, Layers } from 'lucide-react';
import { ArtisanStore } from '../types/mall';
import { MediaFrame } from './MediaFrame';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  stores: ArtisanStore[];
  orderCount: number;
  bulkQuoteCount: number;
  addressCount: number;
  followedStoreCount: number;
  backendUserEmail?: string | null;
  backendUserRole?: string | null;
  onBackendLogin?: (email: string, password: string) => Promise<void>;
  onBackendLogout?: () => Promise<void>;
  onUpdateStoreStory: (storeId: string, updatedStory: string, updatedManifesto: string) => void;
  onOpenStorePreview: (storeId: string) => void;
  onOpenOrders: (initialTab?: 'orders' | 'quotes') => void;
  onOpenVendorPanel: (storeId?: string) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  stores,
  orderCount,
  bulkQuoteCount,
  addressCount,
  followedStoreCount,
  backendUserEmail,
  backendUserRole,
  onBackendLogin,
  onBackendLogout,
  onUpdateStoreStory,
  onOpenStorePreview,
  onOpenOrders,
  onOpenVendorPanel,
}) => {
  const [activeTab, setActiveTab] = useState<'collector' | 'artisan-studio'>('collector');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [selectedStoreId, setSelectedStoreId] = useState(stores[0]?.id || '');
  const activeStore = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [draftStory, setDraftStory] = useState(activeStore?.story || '');
  const [draftManifesto, setDraftManifesto] = useState(activeStore?.manifesto || '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleStoreChange = (id: string) => {
    setSelectedStoreId(id);
    const next = stores.find((s) => s.id === id);
    if (next) {
      setDraftStory(next.story);
      setDraftManifesto(next.manifesto);
      setSavedNotice(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return;
    onUpdateStoreStory(activeStore.id, draftStory, draftManifesto);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--theme-scrim)] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Hesap ve Usta Mağaza Mimarisi"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-[8px] shadow-2xl overflow-hidden my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
              ARASTA Üyelik &amp; Atölye Yönetimi
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--theme-text)]">
              Hesabım ve Usta Mağaza Mimarisi
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Pencereyi kapat"
            className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {onBackendLogin && (
          <div className="px-6 py-4 border-b border-[var(--theme-border)] bg-[var(--theme-surface-muted)]">
            {backendUserEmail ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="font-semibold text-[var(--theme-text)]">
                    Aktif Oturum: {backendUserEmail}
                  </span>{' '}
                  {backendUserRole && (
                    <span className="text-[var(--theme-text-muted)]">({backendUserRole})</span>
                  )}
                </div>
                {onBackendLogout && (
                  <button
                    type="button"
                    onClick={() => void onBackendLogout()}
                    className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)]"
                  >
                    Çıkış Yap
                  </button>
                )}
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAuthError(null);
                  setAuthBusy(true);
                  try {
                    await onBackendLogin(loginEmail, loginPassword);
                    setLoginPassword('');
                  } catch (err) {
                    setAuthError(err instanceof Error ? err.message : 'Giriş başarısız.');
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
              >
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="E-posta adresiniz"
                  className="flex-1 px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)]"
                />
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Parola"
                  className="flex-1 px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)]"
                />
                <button
                  type="submit"
                  disabled={authBusy}
                  className="px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold disabled:opacity-60"
                >
                  {authBusy ? 'Giriş...' : 'Giriş Yap'}
                </button>
              </form>
            )}
            {authError && (
              <p className="text-xs text-red-700 mt-2">{authError}</p>
            )}
          </div>
        )}

        {/* Mode Switch */}
        <div className="px-6 pt-5 flex items-center gap-2 border-b border-[var(--theme-border)] pb-4">
          <button
            type="button"
            onClick={() => setActiveTab('artisan-studio')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-[8px] text-sm font-medium transition-colors ${
              activeTab === 'artisan-studio'
                ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                : 'bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] hover:bg-[var(--theme-accent-soft)]'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Usta Mağaza Stüdyosu</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('collector')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-[8px] text-sm font-medium transition-colors ${
              activeTab === 'collector'
                ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                : 'bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] hover:bg-[var(--theme-accent-soft)]'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Müşteri Profili</span>
          </button>
        </div>

        <div className="p-6 max-h-[70vh] overflow-y-auto">
          {activeTab === 'collector' ? (
            <div className="space-y-6">
              <div className="p-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                    Alıcı Hesabı
                  </p>
                  <h3 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)] mt-1">
                    Müşteri &amp; Pazaryeri Önizlemesi
                  </h3>
                  <p className="text-sm text-[var(--theme-text-muted)] mt-1">
                    Takip ettiğiniz ustalar, siparişleriniz, toplu davet teklifleriniz ve kayıtlı adresleriniz bu alanda toplanır.
                  </p>
                </div>
                <span className="text-xs font-medium text-[var(--theme-text-muted)] border border-[var(--theme-border)] bg-[var(--theme-surface)] px-3 py-1.5 rounded-[8px] whitespace-nowrap shrink-0">
                  UI Prototip Modu
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                  <p className="text-xs text-[var(--theme-text-muted)]">Siparişlerim</p>
                  <p className="tabular-nums font-editorial text-3xl font-semibold text-[var(--theme-text)] mt-1">
                    {orderCount}
                  </p>
                </div>
                <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                  <p className="text-xs text-[var(--theme-text-muted)]">Toplu Teklifler</p>
                  <p className="tabular-nums font-editorial text-3xl font-semibold text-[var(--theme-text)] mt-1">
                    {bulkQuoteCount}
                  </p>
                </div>
                <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                  <p className="text-xs text-[var(--theme-text-muted)]">Takip Edilen Atölye</p>
                  <p className="tabular-nums font-editorial text-3xl font-semibold text-[var(--theme-text)] mt-1">
                    {followedStoreCount}
                  </p>
                </div>
                <div className="p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                  <p className="text-xs text-[var(--theme-text-muted)]">Kayıtlı Adres</p>
                  <p className="tabular-nums font-editorial text-3xl font-semibold text-[var(--theme-text)] mt-1">
                    {addressCount}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders('orders');
                  }}
                  className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                >
                  Siparişlerimi ve Kargolarımı Takip Et
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders('quotes');
                  }}
                  className="px-5 py-2.5 rounded-[8px] border border-[var(--theme-accent)] text-[var(--theme-accent)] text-xs font-semibold hover:bg-[var(--theme-surface-muted)] transition-colors"
                >
                  Toplu Teklif Taleplerim ({bulkQuoteCount})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenVendorPanel(selectedStoreId);
                  }}
                  className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-secondary)] text-[var(--theme-on-secondary)] text-xs font-semibold hover:bg-[var(--theme-primary)] transition-colors"
                >
                  Üretici Yönetim Panelini Aç
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--theme-border)]">
                <div>
                  <h3 className="font-editorial text-xl font-semibold text-[var(--theme-text)]">
                    Ortak Premium Altyapı · Özgür Mağaza Yönetimi
                  </h3>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-1">
                    Her usta kendi kapak görselini, hikâyesini, koleksiyonlarını, atölye fotoğraflarını ve üretim videolarını yönetebilir.
                  </p>
                </div>
                <select
                  value={selectedStoreId}
                  onChange={(e) => handleStoreChange(e.target.value)}
                  aria-label="Düzenlenecek usta mağazasını seçin"
                  className="px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm font-medium text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.storeName}
                    </option>
                  ))}
                </select>
              </div>

              {activeStore && (
                <>
                  {/* Store Assets Overview */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                      <ImageIcon className="w-4 h-4 text-[var(--theme-accent)] mb-1.5" />
                      <p className="text-xs font-semibold text-[var(--theme-text)]">Kapak &amp; Profil</p>
                      <p className="text-[11px] text-[var(--theme-text-muted)] mt-0.5">Özelleştirildi</p>
                    </div>
                    <div className="p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                      <Layers className="w-4 h-4 text-[var(--theme-accent)] mb-1.5" />
                      <p className="text-xs font-semibold text-[var(--theme-text)]">Koleksiyonlar</p>
                      <p className="tabular-nums text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                        {activeStore.collections.length} Aktif Seri
                      </p>
                    </div>
                    <div className="p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                      <BookOpen className="w-4 h-4 text-[var(--theme-accent)] mb-1.5" />
                      <p className="text-xs font-semibold text-[var(--theme-text)]">Atölye Galerisi</p>
                      <p className="tabular-nums text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                        {activeStore.workshopImages.length} Fotoğraf
                      </p>
                    </div>
                    <div className="p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)]">
                      <Film className="w-4 h-4 text-[var(--theme-accent)] mb-1.5" />
                      <p className="text-xs font-semibold text-[var(--theme-text)]">Üretim Videosu</p>
                      <p className="tabular-nums text-[11px] text-[var(--theme-text-muted)] mt-0.5">
                        {activeStore.videoDuration}
                      </p>
                    </div>
                  </div>

                  {/* Cover & Avatar Live Card */}
                  <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden">
                    <div className="relative h-28">
                      <MediaFrame
                        src={activeStore.coverImage}
                        alt={activeStore.storeName}
                        className="w-full h-full"
                      />
                      <div className="absolute inset-0 bg-black/35" />
                    </div>
                    <div className="px-4 pb-4 -mt-8 relative flex items-end gap-4">
                      <MediaFrame
                        src={activeStore.profileImage}
                        alt={activeStore.artisanName}
                        className="w-16 h-16 rounded-[8px] border-2 border-[var(--theme-surface)] shrink-0"
                      />
                      <div className="pt-8">
                        <p className="font-editorial text-lg font-semibold text-[var(--theme-text)]">
                          {activeStore.storeName}
                        </p>
                        <p className="text-xs text-[var(--theme-text-muted)]">
                          {activeStore.artisanName} · {activeStore.city}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--theme-text-muted)] mb-2">
                      Usta Hikâyesi (Canlı Güncellenebilir)
                    </label>
                    <textarea
                      rows={3}
                      value={draftStory}
                      onChange={(e) => setDraftStory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--theme-text-muted)] mb-2">
                      Atölye Manifestosu
                    </label>
                    <input
                      type="text"
                      value={draftManifesto}
                      onChange={(e) => setDraftManifesto(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenVendorPanel(activeStore.id);
                        }}
                        className="px-4 py-2.5 rounded-[8px] bg-[var(--theme-secondary)] text-[var(--theme-on-secondary)] text-sm font-semibold hover:bg-[var(--theme-primary)]"
                      >
                        Tam Üretici Yönetim Panelini Aç
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenStorePreview(activeStore.id);
                        }}
                        className="px-4 py-2.5 rounded-[8px] border border-[var(--theme-accent)] text-sm font-semibold text-[var(--theme-accent)] hover:bg-[var(--theme-surface-muted)]"
                      >
                        Mağaza Vitrinini Önizle
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      {savedNotice && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-success)]">
                          <Check className="w-4 h-4" />
                          <span>Vitrin Güncellendi</span>
                        </span>
                      )}
                      <button
                        type="submit"
                        className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)]"
                      >
                        Değişiklikleri Uygula
                      </button>
                    </div>
                  </div>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

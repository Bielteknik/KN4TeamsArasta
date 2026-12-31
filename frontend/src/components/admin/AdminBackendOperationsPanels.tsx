import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  MessageSquare,
  Package,
  Percent,
  RefreshCw,
  Send,
  Store,
  X,
} from 'lucide-react';
import { ArastaApiError } from '../../services/apiClient';
import type { BackendProductDto, BackendStoreDto } from '../../services/catalogApi';
import {
  AdminReportsSummaryDto,
  BackendCampaignCouponDto,
  BackendSupportTicketDto,
  createAdminCampaignApi,
  getAdminReportsSummaryApi,
  listAdminCampaignsApi,
  listAdminSupportTicketsApi,
  listModerationProductsApi,
  listModerationStoresApi,
  moderateProductApi,
  moderateStoreApi,
  replyAdminSupportTicketApi,
  toggleAdminCampaignApi,
  updateAdminSupportTicketApi,
} from '../../services/adminOperationsApi';
import { AdminUserSession } from '../../types/admin';
import { hasAdminPermission } from '../../utils/adminRbac';
import { formatKurusTRY } from '../../utils/commerce';
import { AdminStatusTag } from './shared/AdminPrimitives';

// ============================================================
// 1. VENDOR / STORE MODERATION BACKEND PANEL
// ============================================================
export const AdminBackendVendorsPanel: React.FC<{ session: AdminUserSession }> = ({ session }) => {
  const [stores, setStores] = useState<BackendStoreDto[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reasonDraft, setReasonDraft] = useState('Platform kalite standartları incelemesi tamamlandı.');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const canApprove = hasAdminPermission(session, 'ureticiler', 'approve');
  const canEdit = hasAdminPermission(session, 'ureticiler', 'edit');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listModerationStoresApi(statusFilter || undefined, 1, 30);
      setStores(res.items);
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'Üretici mağazaları yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleModerate = async (storeId: string, action: 'approve' | 'reject' | 'suspend') => {
    setActionMsg(null);
    try {
      await moderateStoreApi(storeId, action, reasonDraft);
      setActionMsg(`Mağaza moderasyon işlemi (${action}) kaydedildi.`);
      await load();
    } catch (err) {
      setActionMsg(err instanceof ArastaApiError ? err.message : 'Moderasyon işlemi başarısız.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
            <Store className="w-4 h-4" />
            <span>Üretici ve Mağaza Moderasyonu (Backend)</span>
          </h2>
          <p className="text-xs text-[#64748B]">
            Mağaza başvurularını inceleyin, onaylayın, reddedin veya askıya alın.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold"
          >
            <option value="">Tüm Durumlar</option>
            <option value="PendingReview">Onay Bekleyenler</option>
            <option value="Published">Yayında</option>
            <option value="Rejected">Reddedilenler</option>
            <option value="Suspended">Askıya Alınanlar</option>
          </select>
          <button
            type="button"
            onClick={() => void load()}
            className="h-9 px-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-3 text-xs space-y-1.5">
        <label className="font-semibold text-[#334155]">Moderasyon Karar Gerekçesi (min 8 karakter)</label>
        <input
          type="text"
          value={reasonDraft}
          onChange={(e) => setReasonDraft(e.target.value)}
          className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1]"
        />
      </div>

      {actionMsg && (
        <div className="p-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]">
          {actionMsg}
        </div>
      )}

      {loading ? (
        <div className="p-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] text-xs text-[#64748B]">
          Mağaza kuyruğu yükleniyor...
        </div>
      ) : error ? (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] text-xs text-[#991B1B] flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="px-3 py-1 rounded-[8px] bg-[#FFFFFF] border border-[#FECACA] font-semibold">
            Tekrar Dene
          </button>
        </div>
      ) : stores.length === 0 ? (
        <div className="p-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] text-xs text-[#64748B]">
          Filtreye uygun mağaza kaydı bulunamadı.
        </div>
      ) : (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] divide-y divide-[#E2E8F0]">
          {stores.map((s) => (
            <div key={s.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-[#0F172A]">{s.storeName}</p>
                <p className="text-[#64748B]">
                  {s.artisanName} · {s.city} · {s.contactEmail}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <AdminStatusTag
                    label={s.moderationStatus}
                    tone={
                      s.moderationStatus === 'Published' || s.moderationStatus === 'Approved'
                        ? 'success'
                        : s.moderationStatus === 'Rejected' || s.moderationStatus === 'Suspended'
                          ? 'danger'
                          : 'warning'
                    }
                  />
                  <span className="text-[11px] text-[#64748B]">{s.operatingStatus}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {canApprove && s.moderationStatus !== 'Published' && (
                  <button
                    type="button"
                    onClick={() => void handleModerate(s.id, 'approve')}
                    className="px-3 py-1.5 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] font-semibold inline-flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Onayla</span>
                  </button>
                )}
                {canEdit && s.moderationStatus !== 'Rejected' && (
                  <button
                    type="button"
                    onClick={() => void handleModerate(s.id, 'reject')}
                    className="px-3 py-1.5 rounded-[8px] border border-[#FECACA] text-[#991B1B] font-semibold inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reddet</span>
                  </button>
                )}
                {canEdit && s.moderationStatus !== 'Suspended' && (
                  <button
                    type="button"
                    onClick={() => void handleModerate(s.id, 'suspend')}
                    className="px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] text-[#334155] font-semibold"
                  >
                    Askıya Al
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================
// 2. PRODUCT MODERATION BACKEND PANEL
// ============================================================
export const AdminBackendProductsPanel: React.FC<{ session: AdminUserSession }> = ({ session }) => {
  const [products, setProducts] = useState<BackendProductDto[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reasonDraft, setReasonDraft] = useState('Ürün görselleri ve açıklamaları kalite kriterlerine uygundur.');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const canApprove = hasAdminPermission(session, 'urunler', 'approve');
  const canEdit = hasAdminPermission(session, 'urunler', 'edit');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listModerationProductsApi(statusFilter || undefined, 1, 30);
      setProducts(res.items);
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'Ürün moderasyon kuyruğu yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleModerate = async (productId: string, action: 'approve' | 'reject' | 'suspend') => {
    setActionMsg(null);
    try {
      await moderateProductApi(productId, action, reasonDraft);
      setActionMsg(`Ürün moderasyon kararı (${action}) kaydedildi.`);
      await load();
    } catch (err) {
      setActionMsg(err instanceof ArastaApiError ? err.message : 'Ürün moderasyonu başarısız.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
            <Package className="w-4 h-4" />
            <span>Ürün Moderasyonu (Backend)</span>
          </h2>
          <p className="text-xs text-[#64748B]">
            Onay bekleyen ve yayındaki ürünleri inceleyin, onaylayın veya gerekçeli reddedin.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold"
          >
            <option value="">Tüm Durumlar</option>
            <option value="PendingReview">Onay Bekleyenler</option>
            <option value="Published">Yayında</option>
            <option value="Rejected">Reddedilenler</option>
            <option value="Suspended">Askıya Alınanlar</option>
          </select>
          <button
            type="button"
            onClick={() => void load()}
            className="h-9 px-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-3 text-xs space-y-1.5">
        <label className="font-semibold text-[#334155]">Moderasyon Karar Gerekçesi (min 8 karakter)</label>
        <input
          type="text"
          value={reasonDraft}
          onChange={(e) => setReasonDraft(e.target.value)}
          className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1]"
        />
      </div>

      {actionMsg && (
        <div className="p-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]">
          {actionMsg}
        </div>
      )}

      {loading ? (
        <div className="p-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] text-xs text-[#64748B]">
          Ürün moderasyon kuyruğu yükleniyor...
        </div>
      ) : error ? (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] text-xs text-[#991B1B] flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="px-3 py-1 rounded-[8px] bg-[#FFFFFF] border border-[#FECACA] font-semibold">
            Tekrar Dene
          </button>
        </div>
      ) : products.length === 0 ? (
        <div className="p-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] text-xs text-[#64748B]">
          Filtreye uygun ürün bulunamadı.
        </div>
      ) : (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] divide-y divide-[#E2E8F0]">
          {products.map((p) => (
            <div key={p.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-[#0F172A]">{p.title}</p>
                <p className="text-[#64748B]">
                  {p.storeName} · {p.categoryName} · {formatKurusTRY(p.priceKurus)} · Stok: {p.totalAvailableStock}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <AdminStatusTag
                    label={p.moderationStatus}
                    tone={
                      p.moderationStatus === 'Published'
                        ? 'success'
                        : p.moderationStatus === 'Rejected' || p.moderationStatus === 'Suspended'
                          ? 'danger'
                          : 'warning'
                    }
                  />
                  {p.rejectionReason && (
                    <span className="text-[11px] text-[#991B1B]">Red: {p.rejectionReason}</span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {canApprove && p.moderationStatus !== 'Published' && (
                  <button
                    type="button"
                    onClick={() => void handleModerate(p.id, 'approve')}
                    className="px-3 py-1.5 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] font-semibold inline-flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Onayla ve Yayınla</span>
                  </button>
                )}
                {canEdit && p.moderationStatus !== 'Rejected' && (
                  <button
                    type="button"
                    onClick={() => void handleModerate(p.id, 'reject')}
                    className="px-3 py-1.5 rounded-[8px] border border-[#FECACA] text-[#991B1B] font-semibold inline-flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reddet</span>
                  </button>
                )}
                {canEdit && p.moderationStatus === 'Published' && (
                  <button
                    type="button"
                    onClick={() => void handleModerate(p.id, 'suspend')}
                    className="px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] text-[#334155] font-semibold"
                  >
                    Yayından Kaldır
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================
// 3. CAMPAIGNS & COUPONS BACKEND PANEL
// ============================================================
export const AdminBackendCampaignsPanel: React.FC<{ session: AdminUserSession }> = ({ session }) => {
  const [campaigns, setCampaigns] = useState<BackendCampaignCouponDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'Percentage' | 'FixedKurus'>('Percentage');
  const [discountValue, setDiscountValue] = useState('15');
  const [minCartTl, setMinCartTl] = useState('250');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const canCreate = hasAdminPermission(session, 'kampanyalar', 'create');
  const canEdit = hasAdminPermission(session, 'kampanyalar', 'edit');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAdminCampaignsApi();
      setCampaigns(res.items);
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'Kampanyalar yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await createAdminCampaignApi({
        code,
        title,
        discountType,
        discountValue: Number(discountValue) || 10,
        minCartKurus: Math.max(0, Math.round((Number(minCartTl) || 0) * 100)),
        scopeType: 'All',
        startsAtUtc: new Date().toISOString(),
        isActive: true,
      });
      setCode('');
      setTitle('');
      setMsg('Kampanya kuponu backend üzerinde oluşturuldu.');
      await load();
    } catch (err) {
      setMsg(err instanceof ArastaApiError ? err.message : 'Kampanya oluşturulamadı.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
            <Percent className="w-4 h-4" />
            <span>Kampanya ve Kupon Yönetimi (Backend)</span>
          </h2>
          <p className="text-xs text-[#64748B]">
            İndirim hesaplamaları checkout sırasında backend tarafından doğrulanır.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="h-9 px-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Yenile</span>
        </button>
      </div>

      {canCreate && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs items-end"
        >
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Kupon Kodu *</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ARASTA15"
              className="w-full h-9 px-2.5 rounded-[8px] border border-[#CBD5E1]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-[#334155] mb-1">Kampanya Başlığı *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Kış Zanaat İndirimi"
              className="w-full h-9 px-2.5 rounded-[8px] border border-[#CBD5E1]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Tür / Değer</label>
            <div className="flex gap-1">
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'Percentage' | 'FixedKurus')}
                className="h-9 px-1.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF]"
              >
                <option value="Percentage">%</option>
                <option value="FixedKurus">Kuruş</option>
              </select>
              <input
                type="number"
                min={1}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full h-9 px-2 rounded-[8px] border border-[#CBD5E1]"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#334155] mb-1">Min Sepet (₺)</label>
            <input
              type="number"
              min={0}
              value={minCartTl}
              onChange={(e) => setMinCartTl(e.target.value)}
              className="w-full h-9 px-2.5 rounded-[8px] border border-[#CBD5E1]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-9 px-4 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] font-semibold disabled:opacity-50"
          >
            {saving ? 'Kaydediliyor...' : 'Kupon Oluştur'}
          </button>
        </form>
      )}

      {msg && (
        <div className="p-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="p-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] text-xs text-[#64748B]">
          Kampanyalar yükleniyor...
        </div>
      ) : error ? (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] text-xs text-[#991B1B]">
          {error}
        </div>
      ) : campaigns.length === 0 ? (
        <div className="p-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] text-xs text-[#64748B]">
          Henüz tanımlı kampanya bulunmuyor.
        </div>
      ) : (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] divide-y divide-[#E2E8F0]">
          {campaigns.map((c) => (
            <div key={c.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-[#0F172A]">
                  {c.code} · {c.title}
                </p>
                <p className="text-[#64748B]">
                  {c.discountType === 'Percentage' ? `%${c.discountValue}` : formatKurusTRY(c.discountValue)} indirim · Min Sepet:{' '}
                  {formatKurusTRY(c.minCartKurus)} · Kullanım: {c.usedCount}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <AdminStatusTag label={c.isActive ? 'Aktif' : 'Pasif'} tone={c.isActive ? 'success' : 'neutral'} />
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void toggleAdminCampaignApi(c.id).then(() => load())}
                    className="px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] font-semibold"
                  >
                    {c.isActive ? 'Durdur' : 'Aktifleştir'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================
// 4. SUPPORT CENTER BACKEND PANEL
// ============================================================
export const AdminBackendSupportPanel: React.FC<{ session: AdminUserSession }> = ({ session }) => {
  const [tickets, setTickets] = useState<BackendSupportTicketDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canEdit = hasAdminPermission(session, 'mesajlar-destek', 'edit');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAdminSupportTicketsApi(undefined, 1, 30);
      setTickets(res.items);
      if (res.items.length > 0 && !selectedId) {
        setSelectedId(res.items[0].id);
      }
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'Destek talepleri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = tickets.find((t) => t.id === selectedId) ?? tickets[0] ?? null;

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !replyText.trim()) return;
    try {
      const updated = await replyAdminSupportTicketApi(active.id, replyText.trim());
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setReplyText('');
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'Yanıt gönderilemedi.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
          <MessageSquare className="w-4 h-4" />
          <span>Müşteri Destek Merkezi (Backend)</span>
        </h2>
        <button
          type="button"
          onClick={() => void load()}
          className="h-9 px-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Yenile</span>
        </button>
      </div>

      {loading ? (
        <div className="p-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] text-xs text-[#64748B]">
          Destek talepleri yükleniyor...
        </div>
      ) : error ? (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] text-xs text-[#991B1B]">
          {error}
        </div>
      ) : tickets.length === 0 ? (
        <div className="p-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] text-xs text-[#64748B]">
          Açık destek talebi bulunmuyor.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] divide-y divide-[#E2E8F0]">
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`w-full text-left p-3 text-xs hover:bg-[#F8FAFC] ${
                  active?.id === t.id ? 'bg-[#F1F5F9]' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#0F172A]">{t.ticketNumber}</span>
                  <AdminStatusTag label={t.status} tone={t.status === 'Resolved' || t.status === 'Closed' ? 'success' : 'warning'} />
                </div>
                <p className="font-semibold text-[#334155] mt-1 truncate">{t.subject}</p>
                <p className="text-[11px] text-[#64748B] truncate">{t.customerName} · Öncelik: {t.priority}</p>
              </button>
            ))}
          </div>

          {active && (
            <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2">
                <div>
                  <h3 className="font-bold text-[#0F172A]">{active.subject}</h3>
                  <p className="text-[#64748B]">{active.customerName} ({active.customerEmail})</p>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Talep durumu"
                      value={active.status}
                      onChange={(e) =>
                        void updateAdminSupportTicketApi(active.id, {
                          status: e.target.value,
                          priority: active.priority,
                          assignedToName: session.user.fullName,
                        }).then((u) => setTickets((prev) => prev.map((x) => (x.id === u.id ? u : x))))
                      }
                      className="h-8 px-2 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF]"
                    >
                      <option value="Open">Açık</option>
                      <option value="InProgress">İşlemde</option>
                      <option value="WaitingCustomer">Müşteri Bekleniyor</option>
                      <option value="Resolved">Çözüldü</option>
                      <option value="Closed">Kapandı</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {active.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-[8px] border ${
                      m.senderRole === 'admin'
                        ? 'bg-[#F8FAFC] border-[#CBD5E1]'
                        : 'bg-[#FFFFFF] border-[#E2E8F0]'
                    }`}
                  >
                    <p className="font-bold text-[#0F172A]">
                      {m.senderName} <span className="text-[10px] font-normal text-[#64748B]">({m.senderRole})</span>
                    </p>
                    <p className="text-[#334155] mt-0.5">{m.body}</p>
                  </div>
                ))}
              </div>

              {canEdit && (
                <form onSubmit={(e) => void handleReply(e)} className="flex gap-2 pt-2 border-t border-[#E2E8F0]">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Destek yanıtı yazın..."
                    className="flex-1 h-9 px-3 rounded-[8px] border border-[#CBD5E1]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] font-semibold inline-flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Yanıtla</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================
// 5. PLATFORM REPORTS & ANALYTICS BACKEND PANEL
// ============================================================
export const AdminBackendReportsPanel: React.FC = () => {
  const [summary, setSummary] = useState<AdminReportsSummaryDto | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAdminReportsSummaryApi(
        fromDate ? `${fromDate}T00:00:00Z` : undefined,
        toDate ? `${toDate}T23:59:59Z` : undefined
      );
      setSummary(res);
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'Platform raporları alınamadı.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            <span>Platform Raporları ve Analitik (Backend)</span>
          </h2>
          <p className="text-xs text-[#64748B]">
            Sipariş, finans defteri ve moderasyon metrikleri doğrudan PostgreSQL üzerinden hesaplanır.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            aria-label="Başlangıç tarihi"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9 px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF]"
          />
          <input
            type="date"
            aria-label="Bitiş tarihi"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9 px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF]"
          />
          <button
            type="button"
            onClick={() => void load()}
            className="h-9 px-3 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] font-semibold"
          >
            Filtrele
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] text-xs text-[#64748B]">
          Raporlar hesaplanıyor...
        </div>
      ) : error ? (
        <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] text-xs text-[#991B1B] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : summary && (
        <>
          <div className="rounded-[8px] border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-2.5 text-xs text-[#475569]">
            Banka/EFT entegrasyonu ve SMTP e-posta gönderimi yapılandırılmamıştır; SMS kapalıdır.
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4">
              <p className="text-[11px] font-semibold text-[#64748B]">Toplam Satış</p>
              <p className="text-lg font-bold text-[#0F172A] tabular-nums mt-1">
                {formatKurusTRY(summary.totalSalesKurus)}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">{summary.orderCount} sipariş</p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4">
              <p className="text-[11px] font-semibold text-[#64748B]">Komisyon Geliri / İade</p>
              <p className="text-lg font-bold text-[#0F172A] tabular-nums mt-1">
                {formatKurusTRY(summary.commissionRevenueKurus)}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                İade: {formatKurusTRY(summary.refundTotalKurus)} · Ledger: {formatKurusTRY(summary.ledgerCommissionKurus)}
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4">
              <p className="text-[11px] font-semibold text-[#64748B]">Üretici ve Katalog</p>
              <p className="text-lg font-bold text-[#0F172A] tabular-nums mt-1">
                {summary.activeStoreCount} Aktif Mağaza
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {summary.vendorCount} üretici · {summary.publishedProductCount} yayında ürün
              </p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-4">
              <p className="text-[11px] font-semibold text-[#64748B]">Operasyon Kuyruğu</p>
              <p className="text-lg font-bold text-[#0F172A] tabular-nums mt-1">
                {summary.pendingModerationProductsCount + summary.pendingModerationStoresCount} Moderasyon
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {summary.activeCampaignCount} aktif kampanya · {summary.openSupportTicketsCount} açık destek
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

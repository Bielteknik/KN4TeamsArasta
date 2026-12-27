import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  PauseCircle,
  Percent,
  Plus,
  Trash2,
} from 'lucide-react';
import { CATEGORIES } from '../../data/mallData';
import {
  AdminCampaignCoupon,
  AdminCampaignDiscountType,
  AdminCampaignScopeType,
  AdminCampaignUsageRecord,
  AdminUserSession,
} from '../../types/admin';
import { ArtisanStore, Product } from '../../types/mall';
import { hasAdminPermission } from '../../utils/adminRbac';
import { formatKurusTRY, toKurus } from '../../utils/commerce';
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

interface AdminCampaignsViewProps {
  session: AdminUserSession;
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
  campaigns: AdminCampaignCoupon[];
  campaignUsages: AdminCampaignUsageRecord[];
  stores: ArtisanStore[];
  products: Product[];
  onUpsertCampaign: (
    draft: Omit<AdminCampaignCoupon, 'createdBy' | 'updatedAt' | 'isDemoCampaign'>
  ) => void;
  onDeleteCampaign: (campaignId: string, reason: string) => void;
}

const CAMPAIGN_TABS = [
  { id: 'kuponlar', label: 'Kupon Listesi' },
  { id: 'kullanim-gecmisi', label: 'Kullanım Geçmişi' },
] as const;

const SCOPE_LABELS: Record<AdminCampaignScopeType, string> = {
  all: 'Tüm Sepet (Genel)',
  category: 'Seçili Kategoriler',
  store: 'Seçili Üreticiler / Mağazalar',
  product: 'Seçili Ürünler',
};

interface CampaignFormState {
  id: string;
  code: string;
  title: string;
  description: string;
  isActive: boolean;
  startDate: string;
  endDate: string;
  discountType: AdminCampaignDiscountType;
  discountValueInput: string;
  minCartTryInput: string;
  maxDiscountTryInput: string;
  usageLimit: number;
  usedCount: number;
  perUserLimit: number;
  scopeType: AdminCampaignScopeType;
  scopeIds: string[];
}

export const AdminCampaignsView: React.FC<AdminCampaignsViewProps> = ({
  session,
  activeSubView,
  onChangeSubView,
  campaigns,
  campaignUsages,
  stores,
  products,
  onUpsertCampaign,
  onDeleteCampaign,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'passive'>(
    'all'
  );
  const [formDraft, setFormDraft] = useState<CampaignFormState | null>(null);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminCampaignCoupon | null>(
    null
  );

  const tab = activeSubView === 'kullanim-gecmisi' ? 'kullanim-gecmisi' : 'kuponlar';
  const canCreate = hasAdminPermission(session, 'kampanyalar', 'create');
  const canEdit = hasAdminPermission(session, 'kampanyalar', 'edit');
  const canDelete = hasAdminPermission(session, 'kampanyalar', 'delete');

  const kpis = useMemo(() => {
    const activeCount = campaigns.filter((c) => c.isActive).length;
    const totalUsed = campaigns.reduce((s, c) => s + c.usedCount, 0);
    const totalDiscountKurus = campaignUsages.reduce(
      (s, u) => s + u.discountAppliedKurus,
      0
    );
    return {
      total: campaigns.length,
      activeCount,
      totalUsed,
      totalDiscountKurus,
    };
  }, [campaigns, campaignUsages]);

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    return campaigns.filter((c) => {
      if (statusFilter === 'active' && !c.isActive) return false;
      if (statusFilter === 'passive' && c.isActive) return false;
      if (!q) return true;
      return (
        c.code.toLocaleLowerCase('tr').includes(q) ||
        c.title.toLocaleLowerCase('tr').includes(q) ||
        c.description.toLocaleLowerCase('tr').includes(q)
      );
    });
  }, [campaigns, search, statusFilter]);

  const filteredUsages = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    if (!q) return campaignUsages;
    return campaignUsages.filter(
      (u) =>
        u.campaignCode.toLocaleLowerCase('tr').includes(q) ||
        u.orderNumber.toLocaleLowerCase('tr').includes(q) ||
        u.customerName.toLocaleLowerCase('tr').includes(q)
    );
  }, [campaignUsages, search]);

  const openCreateDrawer = () => {
    const today = new Date().toISOString().slice(0, 10);
    const nextMonth = new Date(Date.now() + 30 * 86400000)
      .toISOString()
      .slice(0, 10);
    setFormError('');
    setFormDraft({
      id: `cmp-${Date.now()}`,
      code: '',
      title: '',
      description: '',
      isActive: true,
      startDate: today,
      endDate: nextMonth,
      discountType: 'percentage',
      discountValueInput: '10',
      minCartTryInput: '500',
      maxDiscountTryInput: '1000',
      usageLimit: 100,
      usedCount: 0,
      perUserLimit: 2,
      scopeType: 'all',
      scopeIds: [],
    });
  };

  const openEditDrawer = (c: AdminCampaignCoupon) => {
    setFormError('');
    setFormDraft({
      id: c.id,
      code: c.code,
      title: c.title,
      description: c.description,
      isActive: c.isActive,
      startDate: c.startDate,
      endDate: c.endDate,
      discountType: c.discountType,
      discountValueInput:
        c.discountType === 'percentage'
          ? String(c.discountValue)
          : String(Math.round(c.discountValue / 100)),
      minCartTryInput: String(Math.round(c.minCartKurus / 100)),
      maxDiscountTryInput:
        typeof c.maxDiscountKurus === 'number'
          ? String(Math.round(c.maxDiscountKurus / 100))
          : '',
      usageLimit: c.usageLimit,
      usedCount: c.usedCount,
      perUserLimit: c.perUserLimit,
      scopeType: c.scopeType,
      scopeIds: [...c.scopeIds],
    });
  };

  const toggleScopeId = (id: string) => {
    if (!formDraft) return;
    const exists = formDraft.scopeIds.includes(id);
    setFormDraft({
      ...formDraft,
      scopeIds: exists
        ? formDraft.scopeIds.filter((s) => s !== id)
        : [...formDraft.scopeIds, id],
    });
  };

  const handleSaveCampaign = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDraft) return;
    const cleanCode = formDraft.code.trim().toUpperCase().replace(/\s+/g, '');
    if (cleanCode.length < 3) {
      setFormError('Kupon kodu en az 3 karakter olmalıdır.');
      return;
    }
    const rawVal = Number(formDraft.discountValueInput.replace(',', '.'));
    if (!Number.isFinite(rawVal) || rawVal <= 0) {
      setFormError('Geçerli bir indirim değeri giriniz.');
      return;
    }
    if (formDraft.discountType === 'percentage' && rawVal > 80) {
      setFormError('Yüzde indirim en fazla %80 olabilir.');
      return;
    }
    const minCartTry = Number(formDraft.minCartTryInput.replace(',', '.')) || 0;
    const maxDiscTry = formDraft.maxDiscountTryInput.trim()
      ? Number(formDraft.maxDiscountTryInput.replace(',', '.'))
      : undefined;
    if (formDraft.scopeType !== 'all' && formDraft.scopeIds.length === 0) {
      setFormError('Seçilen kapsam türü için en az bir hedef seçmelisiniz.');
      return;
    }

    onUpsertCampaign({
      id: formDraft.id,
      code: cleanCode,
      title: formDraft.title.trim() || `${cleanCode} Demo Kuponu`,
      description:
        formDraft.description.trim() ||
        'Platform yönetim merkezinden tanımlanan demo indirim kuponu.',
      isActive: formDraft.isActive,
      startDate: formDraft.startDate,
      endDate: formDraft.endDate,
      discountType: formDraft.discountType,
      discountValue:
        formDraft.discountType === 'percentage'
          ? Math.round(rawVal)
          : toKurus(rawVal),
      minCartKurus: toKurus(Math.max(0, minCartTry)),
      maxDiscountKurus:
        typeof maxDiscTry === 'number' && Number.isFinite(maxDiscTry) && maxDiscTry > 0
          ? toKurus(maxDiscTry)
          : undefined,
      usageLimit: Math.max(0, Math.round(formDraft.usageLimit)),
      usedCount: formDraft.usedCount,
      perUserLimit: Math.max(0, Math.round(formDraft.perUserLimit)),
      scopeType: formDraft.scopeType,
      scopeIds: formDraft.scopeType === 'all' ? [] : formDraft.scopeIds,
    });
    setFormDraft(null);
  };

  const handleQuickToggle = (c: AdminCampaignCoupon) => {
    onUpsertCampaign({
      id: c.id,
      code: c.code,
      title: c.title,
      description: c.description,
      isActive: !c.isActive,
      startDate: c.startDate,
      endDate: c.endDate,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minCartKurus: c.minCartKurus,
      maxDiscountKurus: c.maxDiscountKurus,
      usageLimit: c.usageLimit,
      usedCount: c.usedCount,
      perUserLimit: c.perUserLimit,
      scopeType: c.scopeType,
      scopeIds: c.scopeIds,
    });
  };

  const couponCols: AdminTableColumn<AdminCampaignCoupon>[] = [
    {
      key: 'code',
      header: 'Kupon Kodu & Başlık',
      minWidthClass: 'min-w-[200px]',
      render: (c) => (
        <div>
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-extrabold text-[#0F172A] bg-[#F1F5F9] border border-[#CBD5E1] px-1.5 py-0.5 rounded-[4px] text-[11px]">
              {c.code}
            </span>
            <AdminStatusTag label="Demo" tone="neutral" />
          </div>
          <p className="font-bold text-[#0F172A] mt-1">{c.title}</p>
          <p className="text-[11px] text-[#64748B] truncate max-w-[240px]">
            {c.description}
          </p>
        </div>
      ),
    },
    {
      key: 'discount',
      header: 'İndirim & Koşul',
      render: (c) => (
        <div className="text-[11px]">
          <p className="font-extrabold text-[#1E40AF] tabular-nums">
            {c.discountType === 'percentage'
              ? `%${c.discountValue} İndirim`
              : `${formatKurusTRY(c.discountValue)} Sabit İndirim`}
          </p>
          <p className="text-[#475569] tabular-nums">
            Min. sepet: {formatKurusTRY(c.minCartKurus)}
          </p>
          {c.maxDiscountKurus ? (
            <p className="text-[#64748B] tabular-nums">
              Tavan: {formatKurusTRY(c.maxDiscountKurus)}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'scope',
      header: 'Kapsam',
      render: (c) => (
        <div className="text-[11px]">
          <p className="font-semibold text-[#0F172A]">
            {SCOPE_LABELS[c.scopeType]}
          </p>
          {c.scopeType !== 'all' && (
            <p className="text-[#64748B]">{c.scopeIds.length} hedef seçili</p>
          )}
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Geçerlilik',
      render: (c) => (
        <div className="text-[11px] tabular-nums text-[#334155] whitespace-nowrap">
          <p>{c.startDate}</p>
          <p className="text-[#64748B]">→ {c.endDate}</p>
        </div>
      ),
    },
    {
      key: 'limits',
      header: 'Kullanım / Limit',
      align: 'right',
      render: (c) => (
        <div className="text-[11px] tabular-nums">
          <p className="font-bold text-[#0F172A]">
            {c.usedCount} / {c.usageLimit > 0 ? c.usageLimit : '∞'}
          </p>
          <p className="text-[#64748B]">
            Kişi başı: {c.perUserLimit > 0 ? c.perUserLimit : '∞'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Durum',
      render: (c) => (
        <AdminStatusTag
          label={c.isActive ? 'Aktif' : 'Pasif'}
          tone={c.isActive ? 'success' : 'neutral'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'İşlemler',
      align: 'right',
      render: (c) => (
        <div className="inline-flex items-center gap-1">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => handleQuickToggle(c)}
                title={c.isActive ? 'Pasife al' : 'Aktifleştir'}
                className="p-1.5 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[#334155] hover:bg-[#F1F5F9]"
              >
                {c.isActive ? (
                  <PauseCircle className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#166534]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => openEditDrawer(c)}
                title="Düzenle"
                className="p-1.5 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => setDeleteTarget(c)}
              title="Kuponu sil"
              className="p-1.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const usageCols: AdminTableColumn<AdminCampaignUsageRecord>[] = [
    {
      key: 'code',
      header: 'Kupon Kodu',
      render: (u) => (
        <span className="font-mono font-bold text-[#0F172A] bg-[#F1F5F9] px-1.5 py-0.5 rounded-[4px] text-[11px]">
          {u.campaignCode}
        </span>
      ),
    },
    {
      key: 'order',
      header: 'Sipariş No',
      render: (u) => (
        <span className="font-mono text-[11px] font-bold text-[#0F172A]">
          {u.orderNumber}
        </span>
      ),
    },
    {
      key: 'customer',
      header: 'Müşteri',
      render: (u) => <span className="text-[#334155]">{u.customerName}</span>,
    },
    {
      key: 'discount',
      header: 'Uygulanan İndirim',
      align: 'right',
      render: (u) => (
        <span className="font-bold text-[#166534] tabular-nums">
          -{formatKurusTRY(u.discountAppliedKurus)}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Kullanım Tarihi',
      render: (u) => (
        <span className="text-[11px] text-[#475569] tabular-nums">
          {u.usedAt}
        </span>
      ),
    },
    {
      key: 'source',
      header: 'Kaynak',
      render: (u) => (
        <AdminStatusTag
          label={u.source === 'order_history' ? 'Sipariş Kaydı' : 'Demo Örnek'}
          tone={u.source === 'order_history' ? 'info' : 'neutral'}
        />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A]">
            Kampanya ve Kupon Yönetimi
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            Demo indirim kuponları, tarih aralığı, sepet alt limiti, kapsam ve
            kullanım sınırı kuralları. Mevcut ARASTA10, ATOLYE250 ve CARSI3
            kodlarıyla çakışmadan sepet fiyatlandırma motoruna canlı bağlanır.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminStatusTag label="Demo Kampanyalar" tone="warning" />
          {canCreate && (
            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Yeni Kupon Oluştur</span>
            </button>
          )}
        </div>
      </div>

      <AdminDemoNoticeBanner
        compact
        message="Bu ekrandaki kuponlar istemci tarafı demo kampanyaları olarak yönetilir ve müşteri sepet/ödeme motorunda (utils/commerce.ts) anında test edilebilir. Yerleşik ARASTA10, ATOLYE250 ve CARSI3 kodları korunmaktadır."
      />

      {!canEdit && !canCreate && (
        <AdminPermissionNotice
          roleName={session.role.name}
          requiredPermission="kampanyalar:create / kampanyalar:edit"
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <AdminKpiCard
          label="Tanımlı Kampanya"
          value={`${kpis.total}`}
          subtext={`${kpis.activeCount} aktif kupon`}
          tone="info"
        />
        <AdminKpiCard
          label="Toplam Kupon Kullanımı"
          value={`${kpis.totalUsed}`}
          subtext="Sayaç bazlı toplam"
          tone="neutral"
        />
        <AdminKpiCard
          label="Kayıtlı Kullanım Geçmişi"
          value={`${campaignUsages.length}`}
          subtext="Sipariş ve demo geçmişi"
          tone="neutral"
        />
        <AdminKpiCard
          label="Toplam İndirim Tutarı"
          value={formatKurusTRY(kpis.totalDiscountKurus)}
          subtext="Kayıtlı kullanımlar toplamı"
          tone="success"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-2">
        {CAMPAIGN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeSubView(t.id)}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold transition-colors ${
              tab === t.id
                ? 'bg-[#0F172A] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] text-[#475569] border border-[#E2E8F0] hover:bg-[#F8FAFC]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'kuponlar' ? (
        <AdminDataTable
          rows={filteredCampaigns}
          columns={couponCols}
          rowKey={(c) => c.id}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Kupon kodu veya başlık ara..."
          filterSlot={
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as 'all' | 'active' | 'passive'
                )
              }
              aria-label="Kampanya durumu filtresi"
              className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold text-[#0F172A]"
            >
              <option value="all">Tüm Durumlar</option>
              <option value="active">Yalnızca Aktif</option>
              <option value="passive">Yalnızca Pasif</option>
            </select>
          }
          emptyTitle="Kampanya kuponu bulunamadı"
        />
      ) : (
        <AdminDataTable
          rows={filteredUsages}
          columns={usageCols}
          rowKey={(u) => u.id}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Kupon kodu, sipariş no veya müşteri ara..."
          emptyTitle="Kullanım geçmişi kaydı yok"
        />
      )}

      {/* Create / Edit Campaign Drawer */}
      <AdminDetailDrawer
        open={Boolean(formDraft)}
        onClose={() => setFormDraft(null)}
        title={
          formDraft && campaigns.some((c) => c.id === formDraft.id)
            ? `Kupon Düzenle: ${formDraft.code}`
            : 'Yeni Demo Kampanya Kuponu'
        }
        subtitle="Kaydedildiğinde sepet/ödeme indirim motoruna anında yansıtılır."
      >
        {formDraft && (
          <form onSubmit={handleSaveCampaign} className="space-y-4">
            {formError && (
              <div className="p-2.5 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] text-xs font-semibold text-[#991B1B]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  Kupon Kodu *
                </label>
                <input
                  type="text"
                  value={formDraft.code}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      code: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="Örn: ZANAAT15"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1] text-xs font-mono font-bold text-[#0F172A]"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formDraft.isActive}
                    onChange={(e) =>
                      setFormDraft({ ...formDraft, isActive: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-[#CBD5E1]"
                  />
                  <span>Kupon Aktif (Sepette kullanılabilir)</span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                Kampanya Başlığı *
              </label>
              <input
                type="text"
                value={formDraft.title}
                onChange={(e) =>
                  setFormDraft({ ...formDraft, title: e.target.value })
                }
                placeholder="Örn: Anadolu Seramik Seçkisi %15 İndirim"
                className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1] text-xs text-[#0F172A]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                Açıklama
              </label>
              <textarea
                rows={2}
                value={formDraft.description}
                onChange={(e) =>
                  setFormDraft({ ...formDraft, description: e.target.value })
                }
                className="w-full p-2.5 rounded-[8px] border border-[#CBD5E1] text-xs text-[#0F172A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  Başlangıç Tarihi
                </label>
                <input
                  type="date"
                  value={formDraft.startDate}
                  onChange={(e) =>
                    setFormDraft({ ...formDraft, startDate: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1] text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  Bitiş Tarihi
                </label>
                <input
                  type="date"
                  value={formDraft.endDate}
                  onChange={(e) =>
                    setFormDraft({ ...formDraft, endDate: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1] text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  İndirim Türü
                </label>
                <select
                  value={formDraft.discountType}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      discountType: e.target.value as AdminCampaignDiscountType,
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold"
                >
                  <option value="percentage">Yüzde (%)</option>
                  <option value="fixed_kurus">Sabit Tutar (TL)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  {formDraft.discountType === 'percentage'
                    ? 'İndirim Oranı (%)'
                    : 'Sabit İndirim Tutarı (TL)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={formDraft.discountType === 'percentage' ? 80 : 100000}
                  value={formDraft.discountValueInput}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      discountValueInput: e.target.value,
                    })
                  }
                  className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1] text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  Min. Sepet Tutarı (TL)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formDraft.minCartTryInput}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      minCartTryInput: e.target.value,
                    })
                  }
                  className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1] text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  Maks. İndirim Tavanı (TL, opsiyonel)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formDraft.maxDiscountTryInput}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      maxDiscountTryInput: e.target.value,
                    })
                  }
                  placeholder="Limitsiz"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1] text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  Toplam Kullanım Limiti (0 = Limitsiz)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formDraft.usageLimit}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      usageLimit: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1] text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  Kullanıcı Başına Limit (0 = Limitsiz)
                </label>
                <input
                  type="number"
                  min={0}
                  value={formDraft.perUserLimit}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      perUserLimit: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full h-9 px-3 rounded-[8px] border border-[#CBD5E1] text-xs tabular-nums"
                />
              </div>
            </div>

            {/* Scope Selector */}
            <div className="border border-[#E2E8F0] rounded-[8px] p-3 space-y-2.5 bg-[#F8FAFC]">
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  Kapsam (Ürün / Kategori / Mağaza)
                </label>
                <select
                  value={formDraft.scopeType}
                  onChange={(e) =>
                    setFormDraft({
                      ...formDraft,
                      scopeType: e.target.value as AdminCampaignScopeType,
                      scopeIds: [],
                    })
                  }
                  className="w-full h-9 px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-semibold"
                >
                  <option value="all">Tüm Sepet (Genel)</option>
                  <option value="category">Seçili Kategoriler</option>
                  <option value="store">Seçili Üreticiler / Mağazalar</option>
                  <option value="product">Seçili Ürünler</option>
                </select>
              </div>

              {formDraft.scopeType === 'category' && (
                <div className="max-h-40 overflow-y-auto space-y-1 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[6px] p-2">
                  {CATEGORIES.map((cat) => (
                    <label
                      key={cat.slug}
                      className="flex items-center gap-2 text-xs text-[#0F172A] py-0.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={formDraft.scopeIds.includes(cat.slug)}
                        onChange={() => toggleScopeId(cat.slug)}
                      />
                      <span>{cat.name}</span>
                    </label>
                  ))}
                </div>
              )}

              {formDraft.scopeType === 'store' && (
                <div className="max-h-40 overflow-y-auto space-y-1 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[6px] p-2">
                  {stores.map((st) => (
                    <label
                      key={st.id}
                      className="flex items-center gap-2 text-xs text-[#0F172A] py-0.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={formDraft.scopeIds.includes(st.id)}
                        onChange={() => toggleScopeId(st.id)}
                      />
                      <span>
                        {st.storeName} ({st.city})
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {formDraft.scopeType === 'product' && (
                <div className="max-h-44 overflow-y-auto space-y-1 bg-[#FFFFFF] border border-[#E2E8F0] rounded-[6px] p-2">
                  {products.map((prod) => (
                    <label
                      key={prod.id}
                      className="flex items-center gap-2 text-xs text-[#0F172A] py-0.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={formDraft.scopeIds.includes(prod.id)}
                        onChange={() => toggleScopeId(prod.id)}
                      />
                      <span className="truncate">{prod.title}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setFormDraft(null)}
                className="px-3 py-1.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs font-bold text-[#334155]"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold"
              >
                <Percent className="w-3.5 h-3.5" />
                <span>Kuponu Kaydet</span>
              </button>
            </div>
          </form>
        )}
      </AdminDetailDrawer>

      {/* Delete Confirm Modal */}
      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        title="Demo Kampanya Kuponunu Sil"
        description={
          deleteTarget
            ? `"${deleteTarget.code}" kuponu listeden silinecek ve sepet motorundan kaldırılacaktır.`
            : ''
        }
        confirmLabel="Kuponu Sil"
        confirmTone="danger"
        requireReason
        reasonPlaceholder="Silme gerekçesi (en az 8 karakter)..."
        onConfirm={(reason) => {
          if (deleteTarget) {
            onDeleteCampaign(deleteTarget.id, reason);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};

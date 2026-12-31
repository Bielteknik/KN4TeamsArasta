import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { API_BASE_URL, ArastaApiError } from '../../services/apiClient';
import {
  createBackendCollection,
  updateBackendCollection,
  USE_BACKEND_CATALOG,
} from '../../services/catalogApi';
import {
  createAdminCategoryApi,
  updateAdminCategoryApi,
} from '../../services/adminOperationsApi';
import { BackendMediaAssetDetailDto } from '../../services/mediaApi';
import { IMAGES } from '../../data/mallData';
import {
  AdminCategoryConfig,
  AdminCollectionRecord,
  AdminUserSession,
} from '../../types/admin';
import { ArtisanStore, CategorySlug, Product } from '../../types/mall';
import { hasAdminPermission } from '../../utils/adminRbac';
import {
  AdminConfirmModal,
  AdminDataTable,
  AdminDetailDrawer,
  AdminPermissionNotice,
  AdminStatusTag,
  AdminTableColumn,
} from './shared/AdminPrimitives';
import { MediaPickerModal } from './shared/MediaPickerModal';

interface AdminBazaarCollectionsViewProps {
  session: AdminUserSession;
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
  categories: AdminCategoryConfig[];
  collections: AdminCollectionRecord[];
  products: Product[];
  stores: ArtisanStore[];
  onUpsertCategory: (draft: AdminCategoryConfig) => void;
  onReorderCategory: (categoryId: string, direction: 'up' | 'down') => void;
  onDeleteCategory: (categoryId: string, reason: string) => void;
  onUpsertCollection: (draft: AdminCollectionRecord) => void;
  onDeleteCollection: (
    collectionId: string,
    reason: string,
    forceUnlink: boolean
  ) => void;
}

const BAZAAR_TABS = [
  { id: 'kategoriler', label: 'Kategori Yönetimi' },
  { id: 'koleksiyonlar', label: 'Koleksiyon Yönetimi' },
  { id: 'vitrin-sirasi', label: 'Ana Sayfa Vitrin Sırası' },
] as const;

export const AdminBazaarCollectionsView: React.FC<
  AdminBazaarCollectionsViewProps
> = ({
  session,
  activeSubView,
  onChangeSubView,
  categories,
  collections,
  products,
  stores,
  onUpsertCategory,
  onReorderCategory,
  onDeleteCategory,
  onUpsertCollection,
  onDeleteCollection,
}) => {
  const [catEditor, setCatEditor] = useState<AdminCategoryConfig | null>(null);
  const [subCatInput, setSubCatInput] = useState('');
  const [colEditor, setColEditor] = useState<AdminCollectionRecord | null>(null);
  const [deleteCatTarget, setDeleteCatTarget] =
    useState<AdminCategoryConfig | null>(null);
  const [deleteColTarget, setDeleteColTarget] =
    useState<AdminCollectionRecord | null>(null);
  const [colMediaTarget, setColMediaTarget] = useState<'cover' | 'card' | null>(null);
  const [colSaving, setColSaving] = useState(false);
  const [colSaveError, setColSaveError] = useState<string | null>(null);

  const isBackendMediaMode = USE_BACKEND_CATALOG && session.authMode === 'backend_jwt';

  const handleCollectionMediaPicked = (asset: BackendMediaAssetDetailDto) => {
    const resolvedUrl =
      asset.downloadUrl ||
      `${API_BASE_URL}/public/media/file?key=${encodeURIComponent(asset.storageKey)}`;
    setColEditor((prev) => {
      if (!prev) return null;
      if (colMediaTarget === 'card') {
        return {
          ...prev,
          cardImage: resolvedUrl,
          cardMediaAssetId: asset.id,
        };
      }
      return {
        ...prev,
        image: resolvedUrl,
        coverMediaAssetId: asset.id,
        coverAltText: prev.coverAltText || asset.altText || asset.title,
      };
    });
    setColMediaTarget(null);
  };

  const handleSaveCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colEditor) return;
    setColSaveError(null);

    if (isBackendMediaMode) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        colEditor.id
      );
      setColSaving(true);
      try {
        const isStoreUuid =
          Boolean(colEditor.storeId) &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            colEditor.storeId
          );
        const payload = {
          title: colEditor.title,
          subtitle: colEditor.subtitle,
          curatorNote: colEditor.curatorNote,
          coverImageUrl: colEditor.image,
          season: colEditor.seasonalTag ?? colEditor.season,
          isEditorPick: Boolean(colEditor.editorPick),
          isFeaturedHome: Boolean(colEditor.isFeatured),
          displayOrder: colEditor.showcaseOrder,
          isActive: colEditor.isActive,
          isPublished: colEditor.isActive,
          coverMediaAssetId: colEditor.coverMediaAssetId ?? null,
          cardImageUrl: colEditor.cardImage ?? '',
          cardMediaAssetId: colEditor.cardMediaAssetId ?? null,
          coverAltText: colEditor.coverAltText ?? colEditor.title,
        };

        const saved = isUuid
          ? await updateBackendCollection(colEditor.id, payload)
          : await createBackendCollection({
              ...payload,
              storeId: isStoreUuid ? colEditor.storeId : null,
            });

        onUpsertCollection({
          ...colEditor,
          id: saved.id,
          image: saved.coverImageUrl || colEditor.image,
          coverMediaAssetId: saved.coverMediaAssetId ?? colEditor.coverMediaAssetId ?? null,
          cardImage: saved.cardImageUrl || colEditor.cardImage,
          cardMediaAssetId: saved.cardMediaAssetId ?? colEditor.cardMediaAssetId ?? null,
          coverAltText: saved.coverAltText ?? colEditor.coverAltText,
        });
        setColEditor(null);
      } catch (err) {
        setColSaveError(
          err instanceof ArastaApiError ? err.message : 'Koleksiyon backend kaydı başarısız.'
        );
      } finally {
        setColSaving(false);
      }
      return;
    }

    onUpsertCollection(colEditor);
    setColEditor(null);
  };

  const canCreate = hasAdminPermission(session, 'carsi-koleksiyonlar', 'create');
  const canEdit = hasAdminPermission(session, 'carsi-koleksiyonlar', 'edit');
  const canDelete = hasAdminPermission(session, 'carsi-koleksiyonlar', 'delete');

  const normalizedSubView = BAZAAR_TABS.some((t) => t.id === activeSubView)
    ? activeSubView
    : 'kategoriler';

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.displayOrder - b.displayOrder),
    [categories]
  );

  const sortedCollections = useMemo(
    () => [...collections].sort((a, b) => a.showcaseOrder - b.showcaseOrder),
    [collections]
  );

  const productCountByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) {
      map[p.categorySlug] = (map[p.categorySlug] ?? 0) + 1;
    }
    return map;
  }, [products]);

  const openCatEdit = (cat: AdminCategoryConfig) => {
    setCatEditor({ ...cat });
    setSubCatInput(cat.subCategories.join(', '));
  };

  const openNewCollection = () => {
    setColEditor({
      id: `col-${Date.now()}`,
      title: '',
      subtitle: '',
      curatorNote: '',
      categorySlug: categories[0]?.slug ?? 'kadin-emegi-ve-el-isleri',
      image: IMAGES.kadinEmegi,
      itemCount: 0,
      editorPick: false,
      storeId: stores[0]?.id ?? 'store-nallihan',
      season: '2026 Yaz Seçkisi',
      productIds: [],
      isFeatured: true,
      showcaseOrder: collections.length + 1,
      seasonalTag: 'Sezonluk Seçki',
      isActive: true,
    });
  };

  const categoryColumns: AdminTableColumn<AdminCategoryConfig>[] = [
    {
      key: 'order',
      header: 'Sıra',
      render: (c) => (
        <div className="flex items-center gap-1 tabular-nums">
          <span className="font-extrabold text-[#0F172A] w-5">
            #{c.displayOrder}
          </span>
          {canEdit && (
            <>
              <button
                type="button"
                aria-label={`${c.name} yukarı taşı`}
                onClick={() => onReorderCategory(c.id, 'up')}
                className="p-1 rounded-[4px] border border-[#CBD5E1] hover:bg-[#F1F5F9]"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label={`${c.name} aşağı taşı`}
                onClick={() => onReorderCategory(c.id, 'down')}
                className="p-1 rounded-[4px] border border-[#CBD5E1] hover:bg-[#F1F5F9]"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Ana Kategori & Alt Kategoriler',
      minWidthClass: 'min-w-[260px]',
      render: (c) => (
        <div>
          <p className="font-bold text-[#0F172A]">{c.name}</p>
          <p className="text-[11px] text-[#64748B]">
            Alt Kategoriler: {c.subCategories.join(' · ')}
          </p>
        </div>
      ),
    },
    {
      key: 'products',
      header: 'Bağlı Ürün',
      align: 'right',
      render: (c) => (
        <span className="tabular-nums font-bold text-[#0F172A]">
          {productCountByCategory[c.slug] ?? 0} ürün
        </span>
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
      header: 'İşlem',
      align: 'right',
      render: (c) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => openCatEdit(c)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold hover:bg-[#F1F5F9] disabled:opacity-40"
          >
            <Edit3 className="w-3 h-3" />
            <span>Düzenle</span>
          </button>
          <button
            type="button"
            disabled={!canDelete}
            onClick={() => setDeleteCatTarget(c)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-[11px] font-bold hover:bg-[#FEE2E2] disabled:opacity-40"
          >
            <Trash2 className="w-3 h-3" />
            <span>Sil</span>
          </button>
        </div>
      ),
    },
  ];

  const collectionColumns: AdminTableColumn<AdminCollectionRecord>[] = [
    {
      key: 'order',
      header: 'Vitrin #',
      render: (c) => (
        <span className="font-extrabold tabular-nums text-[#0F172A]">
          #{c.showcaseOrder}
        </span>
      ),
    },
    {
      key: 'title',
      header: 'Koleksiyon',
      minWidthClass: 'min-w-[240px]',
      render: (c) => (
        <div className="flex items-center gap-2.5">
          <img
            src={c.image}
            alt={c.title}
            className="w-9 h-9 rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
          />
          <div>
            <p className="font-bold text-[#0F172A]">{c.title}</p>
            <p className="text-[11px] text-[#64748B]">
              {c.seasonalTag || c.season}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'products',
      header: 'Ürün Sayısı',
      align: 'right',
      render: (c) => (
        <span className="tabular-nums font-bold">{c.productIds.length} ürün</span>
      ),
    },
    {
      key: 'featured',
      header: 'Öne Çıkan',
      render: (c) => (
        <AdminStatusTag
          label={c.isFeatured ? 'Öne Çıkan Vitrin' : 'Standart'}
          tone={c.isFeatured ? 'info' : 'neutral'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'İşlem',
      align: 'right',
      render: (c) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => setColEditor({ ...c })}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold hover:bg-[#F1F5F9] disabled:opacity-40"
          >
            <Edit3 className="w-3 h-3" />
            <span>Ürünler &amp; Düzenle</span>
          </button>
          <button
            type="button"
            disabled={!canDelete}
            onClick={() => setDeleteColTarget(c)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] text-[11px] font-bold hover:bg-[#FEE2E2] disabled:opacity-40"
          >
            <Trash2 className="w-3 h-3" />
            <span>Sil</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
            Çarşı ve Koleksiyon Yönetimi
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            Ana/alt kategoriler, sıralama, koleksiyon ürün bağlantıları ve ana
            sayfa vitrin sıralaması. Mevcut aylık AUTO tema sistemine müdahale
            edilmez.
          </p>
        </div>
        {canCreate && normalizedSubView !== 'kategoriler' && (
          <button
            type="button"
            onClick={openNewCollection}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni Koleksiyon</span>
          </button>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Çarşı ve koleksiyon sekmeleri"
        className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-2.5"
      >
        {BAZAAR_TABS.map((tab) => {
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

      {!canEdit && (
        <AdminPermissionNotice
          requiredPermission="carsi-koleksiyonlar:edit"
          roleName={session.role.name}
        />
      )}

      {normalizedSubView === 'kategoriler' && (
        <AdminDataTable
          rows={sortedCategories}
          columns={categoryColumns}
          rowKey={(c) => c.id}
        />
      )}

      {normalizedSubView === 'koleksiyonlar' && (
        <AdminDataTable
          rows={sortedCollections}
          columns={collectionColumns}
          rowKey={(c) => c.id}
        />
      )}

      {normalizedSubView === 'vitrin-sirasi' && (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] divide-y divide-[#E2E8F0]">
          {sortedCollections.map((col, idx) => (
            <div
              key={col.id}
              className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-[6px] bg-[#0F172A] text-[#FFFFFF] font-extrabold tabular-nums flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <img
                  src={col.image}
                  alt={col.title}
                  className="w-10 h-10 rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-bold text-[#0F172A] truncate">{col.title}</p>
                  <p className="text-[11px] text-[#64748B]">
                    {col.seasonalTag || col.season} · {col.productIds.length} ürün
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() =>
                    onUpsertCollection({
                      ...col,
                      isFeatured: !col.isFeatured,
                    })
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] text-[11px] font-bold border disabled:opacity-40 ${
                    col.isFeatured
                      ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                      : 'bg-[#FFFFFF] text-[#475569] border-[#CBD5E1]'
                  }`}
                >
                  <Star className="w-3 h-3" />
                  <span>{col.isFeatured ? 'Öne Çıkan' : 'Öne Çıkar'}</span>
                </button>
                <button
                  type="button"
                  disabled={!canEdit || idx === 0}
                  onClick={() =>
                    onUpsertCollection({
                      ...col,
                      showcaseOrder: Math.max(1, col.showcaseOrder - 1),
                    })
                  }
                  className="p-1.5 rounded-[6px] border border-[#CBD5E1] disabled:opacity-40"
                  aria-label="Yukarı al"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canEdit || idx === sortedCollections.length - 1}
                  onClick={() =>
                    onUpsertCollection({
                      ...col,
                      showcaseOrder: col.showcaseOrder + 1,
                    })
                  }
                  className="p-1.5 rounded-[6px] border border-[#CBD5E1] disabled:opacity-40"
                  aria-label="Aşağı al"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Category Edit Drawer */}
      <AdminDetailDrawer
        open={Boolean(catEditor)}
        title={catEditor?.name ?? 'Kategori Düzenle'}
        subtitle="Ana kategori ve alt zanaat başlıkları"
        onClose={() => setCatEditor(null)}
      >
        {catEditor && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const nextCat = {
                ...catEditor,
                subCategories: subCatInput
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
              };
              if (isBackendMediaMode) {
                const isUuid =
                  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                    catEditor.id
                  );
                try {
                  const saved = isUuid
                    ? await updateAdminCategoryApi(catEditor.id, {
                        name: catEditor.name,
                        slug: catEditor.slug,
                        subtitle: catEditor.subtitle,
                        imageUrl: catEditor.image,
                        displayOrder: catEditor.displayOrder,
                        isActive: catEditor.isActive,
                        isArchived: false,
                      })
                    : await createAdminCategoryApi({
                        name: catEditor.name,
                        slug: catEditor.slug,
                        subtitle: catEditor.subtitle,
                        imageUrl: catEditor.image,
                        displayOrder: catEditor.displayOrder,
                        isActive: catEditor.isActive,
                      });
                  onUpsertCategory({ ...nextCat, id: saved.id });
                  setCatEditor(null);
                } catch {
                  // Keep drawer open on error
                }
                return;
              }
              onUpsertCategory(nextCat);
              setCatEditor(null);
            }}
            className="space-y-3.5 text-xs"
          >
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                Kategori Adı
              </label>
              <input
                type="text"
                required
                value={catEditor.name}
                onChange={(e) =>
                  setCatEditor((p) => (p ? { ...p, name: e.target.value } : null))
                }
                className="w-full h-[36px] px-3 rounded-[8px] border border-[#CBD5E1]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                Kısa Açıklama
              </label>
              <textarea
                rows={2}
                value={catEditor.subtitle}
                onChange={(e) =>
                  setCatEditor((p) =>
                    p ? { ...p, subtitle: e.target.value } : null
                  )
                }
                className="w-full px-3 py-2 rounded-[8px] border border-[#CBD5E1]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                Alt Kategoriler (Virgülle ayırın)
              </label>
              <input
                type="text"
                value={subCatInput}
                onChange={(e) => setSubCatInput(e.target.value)}
                className="w-full h-[36px] px-3 rounded-[8px] border border-[#CBD5E1]"
              />
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={catEditor.isActive}
                onChange={(e) =>
                  setCatEditor((p) =>
                    p ? { ...p, isActive: e.target.checked } : null
                  )
                }
              />
              <span className="font-semibold text-[#0F172A]">
                Kategori Çarşıda Aktif
              </span>
            </label>
            <div className="pt-3 border-t border-[#E2E8F0] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCatEditor(null)}
                className="px-3.5 py-2 rounded-[8px] border border-[#CBD5E1] font-semibold"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] font-bold"
              >
                Kategoriyi Kaydet
              </button>
            </div>
          </form>
        )}
      </AdminDetailDrawer>

      {/* Collection Create/Edit & Product Assignment Drawer */}
      <AdminDetailDrawer
        open={Boolean(colEditor)}
        title={colEditor?.title || 'Yeni Koleksiyon'}
        subtitle="Koleksiyon bilgileri, medya seçimi, vitrin sırası ve ürün ekleme/çıkarma"
        onClose={() => {
          setColSaveError(null);
          setColEditor(null);
        }}
      >
        {colEditor && (
          <form
            onSubmit={(e) => void handleSaveCollection(e)}
            className="space-y-3.5 text-xs"
          >
            {colSaveError && (
              <div className="p-2.5 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] font-semibold">
                {colSaveError}
              </div>
            )}
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                Koleksiyon Başlığı
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={colEditor.title}
                onChange={(e) =>
                  setColEditor((p) => (p ? { ...p, title: e.target.value } : null))
                }
                className="w-full h-[36px] px-3 rounded-[8px] border border-[#CBD5E1]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                  Sezonluk / Editoryal Etiket
                </label>
                <input
                  type="text"
                  value={colEditor.seasonalTag ?? colEditor.season}
                  onChange={(e) =>
                    setColEditor((p) =>
                      p
                        ? {
                            ...p,
                            seasonalTag: e.target.value,
                            season: e.target.value,
                          }
                        : null
                    )
                  }
                  className="w-full h-[36px] px-3 rounded-[8px] border border-[#CBD5E1]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                  Ana Kategori
                </label>
                <select
                  value={colEditor.categorySlug}
                  onChange={(e) =>
                    setColEditor((p) =>
                      p
                        ? { ...p, categorySlug: e.target.value as CategorySlug }
                        : null
                    )
                  }
                  className="w-full h-[36px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                Alt Açıklama
              </label>
              <textarea
                rows={2}
                value={colEditor.subtitle}
                onChange={(e) =>
                  setColEditor((p) =>
                    p ? { ...p, subtitle: e.target.value } : null
                  )
                }
                className="w-full px-3 py-2 rounded-[8px] border border-[#CBD5E1]"
              />
            </div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={colEditor.isFeatured}
                onChange={(e) =>
                  setColEditor((p) =>
                    p ? { ...p, isFeatured: e.target.checked } : null
                  )
                }
              />
              <span className="font-semibold text-[#0F172A]">
                Öne Çıkan Koleksiyonlarda Göster
              </span>
            </label>

            {/* Collection Cover & Card Media */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC]">
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase text-[#334155]">
                  Koleksiyon Kapak Görseli
                </span>
                {colEditor.image && (
                  <img
                    src={colEditor.image}
                    alt={colEditor.coverAltText || colEditor.title}
                    className="w-full aspect-[16/9] object-cover rounded-[6px] border border-[#CBD5E1]"
                  />
                )}
                <div className="flex flex-wrap gap-1.5">
                  {isBackendMediaMode && (
                    <button
                      type="button"
                      onClick={() => setColMediaTarget('cover')}
                      className="px-2.5 py-1.5 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] text-[11px] font-semibold"
                    >
                      {colEditor.image ? 'Kapağı Değiştir' : 'Medyadan Kapak Seç'}
                    </button>
                  )}
                  {colEditor.image && (
                    <button
                      type="button"
                      onClick={() =>
                        setColEditor((p) =>
                          p ? { ...p, image: '', coverMediaAssetId: null } : null
                        )
                      }
                      className="px-2.5 py-1.5 rounded-[8px] border border-[#CBD5E1] text-[11px] font-semibold text-[#991B1B]"
                    >
                      Kaldır
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase text-[#334155]">
                  Koleksiyon Kart Görseli
                </span>
                {colEditor.cardImage && (
                  <img
                    src={colEditor.cardImage}
                    alt={colEditor.coverAltText || colEditor.title}
                    className="w-full aspect-[16/9] object-cover rounded-[6px] border border-[#CBD5E1]"
                  />
                )}
                <div className="flex flex-wrap gap-1.5">
                  {isBackendMediaMode && (
                    <button
                      type="button"
                      onClick={() => setColMediaTarget('card')}
                      className="px-2.5 py-1.5 rounded-[8px] border border-[#0F172A] text-[#0F172A] text-[11px] font-semibold"
                    >
                      {colEditor.cardImage ? 'Kart Görselini Değiştir' : 'Medyadan Kart Seç'}
                    </button>
                  )}
                  {colEditor.cardImage && (
                    <button
                      type="button"
                      onClick={() =>
                        setColEditor((p) =>
                          p ? { ...p, cardImage: '', cardMediaAssetId: null } : null
                        )
                      }
                      className="px-2.5 py-1.5 rounded-[8px] border border-[#CBD5E1] text-[11px] font-semibold text-[#991B1B]"
                    >
                      Kaldır
                    </button>
                  )}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                  Görsel Alternatif Metin (Alt Text)
                </label>
                <input
                  type="text"
                  value={colEditor.coverAltText ?? ''}
                  onChange={(e) =>
                    setColEditor((p) =>
                      p ? { ...p, coverAltText: e.target.value } : null
                    )
                  }
                  placeholder="Koleksiyon kapak görseli açıklaması..."
                  className="w-full h-[34px] px-3 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF]"
                />
              </div>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase text-[#334155] mb-1.5">
                Koleksiyon Ürünleri ({colEditor.productIds.length} ürün seçili)
              </p>
              <div className="max-h-48 overflow-y-auto border border-[#E2E8F0] rounded-[8px] divide-y divide-[#E2E8F0]">
                {products.map((prod) => {
                  const checked = colEditor.productIds.includes(prod.id);
                  return (
                    <label
                      key={prod.id}
                      className="px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setColEditor((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    productIds: checked
                                      ? prev.productIds.filter(
                                          (id) => id !== prod.id
                                        )
                                      : [...prev.productIds, prod.id],
                                  }
                                : null
                            )
                          }
                        />
                        <span className="truncate font-medium text-[#0F172A]">
                          {prod.title}
                        </span>
                      </span>
                      <span className="text-[10px] text-[#64748B] shrink-0">
                        {prod.storeName}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="pt-3 border-t border-[#E2E8F0] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setColEditor(null)}
                className="px-3.5 py-2 rounded-[8px] border border-[#CBD5E1] font-semibold"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={colSaving}
                className="px-4 py-2 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] font-bold disabled:opacity-50"
              >
                {colSaving ? 'Kaydediliyor...' : 'Koleksiyonu Kaydet'}
              </button>
            </div>
          </form>
        )}
      </AdminDetailDrawer>

      {/* Referential-Integrity Guarded Delete Modals */}
      <AdminConfirmModal
        open={Boolean(deleteCatTarget)}
        title="Kategoriyi Silme Kontrolü"
        description={
          deleteCatTarget
            ? `"${deleteCatTarget.name}" kategorisinde ${productCountByCategory[deleteCatTarget.slug] ?? 0} bağlı ürün tespit edildi. Bağlı ürün varsa servis katmanı silmeyi engelleyecektir.`
            : ''
        }
        confirmLabel="Silme İşlemini Dene"
        confirmTone="danger"
        requireReason
        onCancel={() => setDeleteCatTarget(null)}
        onConfirm={(reason) => {
          if (!deleteCatTarget) return;
          onDeleteCategory(deleteCatTarget.id, reason);
          setDeleteCatTarget(null);
        }}
      />

      <AdminConfirmModal
        open={Boolean(deleteColTarget)}
        title="Koleksiyonu Sil (Ürünler Korunur)"
        description={
          deleteColTarget
            ? `"${deleteColTarget.title}" koleksiyonunda ${deleteColTarget.productIds.length} ürün bağlantısı var. Katalog ürünleri silinmez; yalnızca koleksiyon ilişkisi kaldırılır.`
            : ''
        }
        confirmLabel="Bağlantıları Kaldır ve Sil"
        confirmTone="danger"
        requireReason
        onCancel={() => setDeleteColTarget(null)}
        onConfirm={(reason) => {
          if (!deleteColTarget) return;
          onDeleteCollection(deleteColTarget.id, reason, true);
          setDeleteColTarget(null);
        }}
      />
      <MediaPickerModal
        open={colMediaTarget !== null}
        session={session}
        title={
          colMediaTarget === 'card'
            ? 'Koleksiyon Kart Görseli Seç'
            : 'Koleksiyon Kapak Görseli Seç'
        }
        onClose={() => setColMediaTarget(null)}
        onSelect={handleCollectionMediaPicked}
      />
    </div>
  );
};

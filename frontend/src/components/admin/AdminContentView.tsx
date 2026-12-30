import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Edit3,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { IMAGES } from '../../data/mallData';
import {
  AdminCmsContentItem,
  AdminContentStatus,
  AdminContentType,
  AdminUserSession,
} from '../../types/admin';
import { ArtisanStore, Product } from '../../types/mall';
import { hasAdminPermission } from '../../utils/adminRbac';
import { AdminContentBackendView } from './AdminContentBackendView';
import {
  AdminConfirmModal,
  AdminDataTable,
  AdminDetailDrawer,
  AdminPermissionNotice,
  AdminStatusTag,
  AdminStatusTone,
  AdminTableColumn,
} from './shared/AdminPrimitives';

interface AdminContentViewProps {
  session: AdminUserSession;
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
  contentItems: AdminCmsContentItem[];
  stores: ArtisanStore[];
  products: Product[];
  onUpsertContent: (
    draft: Omit<AdminCmsContentItem, 'updatedAt' | 'updatedBy' | 'isDemoRecord'>
  ) => void;
  onTransitionStatus: (
    itemId: string,
    nextStatus: AdminContentStatus,
    reason?: string
  ) => void;
  onDeleteContent: (itemId: string, reason: string) => void;
}

const CONTENT_TYPE_LABELS: Record<AdminContentType, string> = {
  story: 'Hikâye (ARASTA Dergi)',
  artisan_editorial: 'Usta / Üretici Editoryali',
  workshop: 'Atölye İçeriği',
  learning_guide: 'Öğrenme Rehberi',
  craft_technique: 'Teknik & Zanaat İçeriği',
  home_showcase: 'Ana Sayfa Özel Vitrini',
  editorial_pick: 'Editoryal Seçki',
};

const ALL_STATUSES: AdminContentStatus[] = [
  'Taslak',
  'İncelemede',
  'Onaylandı',
  'Yayında',
  'Zamanlandı',
  'Arşivlendi',
];

const STATUS_TONE: Record<AdminContentStatus, AdminStatusTone> = {
  Taslak: 'neutral',
  İncelemede: 'warning',
  Onaylandı: 'info',
  Yayında: 'success',
  Zamanlandı: 'info',
  Arşivlendi: 'danger',
};

const SUBVIEW_TABS = [
  { id: 'tumu', label: 'Tüm İçerikler' },
  { id: 'hikayeler', label: 'Hikâyeler & Editoryal' },
  { id: 'rehberler', label: 'Atölyeler & Rehberler' },
  { id: 'vitrinler', label: 'Özel Vitrin & Seçkiler' },
] as const;

export const AdminContentView: React.FC<AdminContentViewProps> = ({
  session,
  activeSubView,
  onChangeSubView,
  contentItems,
  stores,
  products,
  onUpsertContent,
  onTransitionStatus,
  onDeleteContent,
}) => {
  if (session.authMode === 'backend_jwt') {
    return (
      <AdminContentBackendView
        session={session}
        activeSubView={activeSubView}
        onChangeSubView={onChangeSubView}
      />
    );
  }

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminCmsContentItem | null>(
    null
  );

  const [draft, setDraft] = useState<
    Omit<AdminCmsContentItem, 'updatedAt' | 'updatedBy' | 'isDemoRecord'>
  >({
    id: '',
    slug: '',
    contentType: 'story',
    title: '',
    shortDescription: '',
    bodyContent: '',
    coverImage: IMAGES.heroAtelier,
    category: 'Ustaların Hikâyesi',
    tags: [],
    relatedStoreId: '',
    relatedProductIds: [],
    status: 'Taslak',
    publishDate: '2026-06-01',
    authorName: session.user.fullName,
  });
  const [tagsInput, setTagsInput] = useState('');

  const canCreate = hasAdminPermission(session, 'icerik', 'create');
  const canEdit = hasAdminPermission(session, 'icerik', 'edit');
  const canApprove = hasAdminPermission(session, 'icerik', 'approve');
  const canDelete = hasAdminPermission(session, 'icerik', 'delete');

  const normalizedSubView = SUBVIEW_TABS.some((t) => t.id === activeSubView)
    ? activeSubView
    : 'tumu';

  const filteredItems = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    return contentItems.filter((item) => {
      if (
        normalizedSubView === 'hikayeler' &&
        item.contentType !== 'story' &&
        item.contentType !== 'artisan_editorial'
      ) {
        return false;
      }
      if (
        normalizedSubView === 'rehberler' &&
        item.contentType !== 'workshop' &&
        item.contentType !== 'learning_guide' &&
        item.contentType !== 'craft_technique'
      ) {
        return false;
      }
      if (
        normalizedSubView === 'vitrinler' &&
        item.contentType !== 'home_showcase' &&
        item.contentType !== 'editorial_pick'
      ) {
        return false;
      }
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.title.toLocaleLowerCase('tr').includes(q) ||
        item.category.toLocaleLowerCase('tr').includes(q) ||
        item.tags.some((t) => t.toLocaleLowerCase('tr').includes(q))
      );
    });
  }, [contentItems, normalizedSubView, statusFilter, search]);

  const openNewEditor = () => {
    const newId = `cms-custom-${Date.now()}`;
    setDraft({
      id: newId,
      slug: `icerik-${Date.now().toString().slice(-5)}`,
      contentType: 'editorial_pick',
      title: '',
      shortDescription: '',
      bodyContent: '',
      coverImage: IMAGES.heroAtelier,
      category: 'Editoryal Seçki',
      tags: ['ARASTA'],
      relatedStoreId: stores[0]?.id ?? '',
      relatedProductIds: [],
      status: 'Taslak',
      publishDate: new Date().toISOString().slice(0, 10),
      authorName: session.user.fullName,
    });
    setTagsInput('ARASTA, El Emeği');
    setEditorOpen(true);
  };

  const openEditEditor = (item: AdminCmsContentItem) => {
    setDraft({
      id: item.id,
      slug: item.slug,
      contentType: item.contentType,
      linkedSourceId: item.linkedSourceId,
      title: item.title,
      shortDescription: item.shortDescription,
      bodyContent: item.bodyContent,
      coverImage: item.coverImage,
      category: item.category,
      tags: item.tags,
      relatedStoreId: item.relatedStoreId ?? '',
      relatedProductIds: item.relatedProductIds,
      status: item.status,
      publishDate: item.publishDate,
      authorName: item.authorName,
    });
    setTagsInput(item.tags.join(', '));
    setEditorOpen(true);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    onUpsertContent({
      ...draft,
      tags: parsedTags,
      relatedStoreId: draft.relatedStoreId || undefined,
    });
    setEditorOpen(false);
  };

  const toggleRelatedProduct = (prodId: string) => {
    setDraft((prev) => ({
      ...prev,
      relatedProductIds: prev.relatedProductIds.includes(prodId)
        ? prev.relatedProductIds.filter((id) => id !== prodId)
        : [...prev.relatedProductIds, prodId],
    }));
  };

  const columns: AdminTableColumn<AdminCmsContentItem>[] = [
    {
      key: 'title',
      header: 'İçerik Başlığı',
      minWidthClass: 'min-w-[260px]',
      render: (item) => (
        <div className="flex items-center gap-2.5">
          <img
            src={item.coverImage}
            alt={item.title}
            className="w-10 h-8 rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
          />
          <div className="min-w-0">
            <p className="font-bold text-[#0F172A] truncate max-w-[280px]">
              {item.title}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              {CONTENT_TYPE_LABELS[item.contentType]} · {item.category}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Yayın Durumu',
      render: (item) => (
        <AdminStatusTag label={item.status} tone={STATUS_TONE[item.status]} />
      ),
    },
    {
      key: 'publishDate',
      header: 'Yayın Tarihi',
      render: (item) => (
        <span className="text-[11px] tabular-nums text-[#475569] whitespace-nowrap">
          {item.publishDate}
        </span>
      ),
    },
    {
      key: 'links',
      header: 'İlişkiler',
      render: (item) => (
        <span className="text-[11px] text-[#475569] tabular-nums">
          {item.relatedProductIds.length} ürün
          {item.linkedSourceId ? ' · Canlı Bağlı' : ''}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'İşlem',
      align: 'right',
      render: (item) => (
        <div
          className="flex items-center justify-end gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => openEditEditor(item)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[11px] font-bold text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-40"
          >
            <Edit3 className="w-3 h-3" />
            <span>Düzenle</span>
          </button>
          {item.status !== 'Yayında' && canApprove && (
            <button
              type="button"
              onClick={() => onTransitionStatus(item.id, 'Yayında')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] bg-[#16A34A] hover:bg-[#15803D] text-[#FFFFFF] text-[11px] font-bold"
            >
              <Send className="w-3 h-3" />
              <span>Yayınla</span>
            </button>
          )}
          {item.status === 'Yayında' && canEdit && (
            <button
              type="button"
              onClick={() => onTransitionStatus(item.id, 'Arşivlendi')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E] text-[11px] font-bold hover:bg-[#FEF3C7]"
            >
              <Archive className="w-3 h-3" />
              <span>Arşivle</span>
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold text-[#0F172A] tracking-tight">
            İçerik Yönetimi (CMS)
          </h1>
          <p className="text-xs text-[#475569] mt-0.5">
            Mevcut EDITORIAL_STORIES ve CRAFT_LEARNING_ITEMS verileriyle
            bağlantılı editoryal içerik yaşam döngüsü. Yayınlama ve arşivleme
            müşteri tarafındaki görünürlüğe doğrudan yansır.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={openNewEditor}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Yeni İçerik Oluştur</span>
          </button>
        )}
      </div>

      <div
        role="tablist"
        aria-label="CMS içerik sekmeleri"
        className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] pb-2.5"
      >
        {SUBVIEW_TABS.map((tab) => {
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

      {!canEdit && !canApprove && (
        <AdminPermissionNotice
          requiredPermission="icerik:edit / icerik:approve"
          roleName={session.role.name}
        />
      )}

      <AdminDataTable
        rows={filteredItems}
        columns={columns}
        rowKey={(i) => i.id}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Başlık, kategori veya etiket ara..."
        onRowClick={(item) => canEdit && openEditEditor(item)}
        filterSlot={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Yayın durumu filtresi"
            className="h-[34px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] text-xs text-[#0F172A]"
          >
            <option value="all">Tüm Yayın Durumları</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        }
      />

      {/* CMS Create / Edit Drawer */}
      <AdminDetailDrawer
        open={editorOpen}
        title={draft.title || 'Yeni Editoryal İçerik'}
        subtitle="İçerik alanları ve yayın durumu yönetimi"
        onClose={() => setEditorOpen(false)}
        widthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveEditor} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                İçerik Türü
              </label>
              <select
                value={draft.contentType}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    contentType: e.target.value as AdminContentType,
                  }))
                }
                className="w-full h-[36px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF]"
              >
                {(Object.keys(CONTENT_TYPE_LABELS) as AdminContentType[]).map(
                  (k) => (
                    <option key={k} value={k}>
                      {CONTENT_TYPE_LABELS[k]}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                Yayın Durumu
              </label>
              <select
                value={draft.status}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    status: e.target.value as AdminContentStatus,
                  }))
                }
                className="w-full h-[36px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF]"
              >
                {ALL_STATUSES.map((s) => (
                  <option
                    key={s}
                    value={s}
                    disabled={
                      !canApprove &&
                      (s === 'Onaylandı' || s === 'Yayında' || s === 'Zamanlandı')
                    }
                  >
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
              Başlık
            </label>
            <input
              type="text"
              required
              minLength={4}
              value={draft.title}
              onChange={(e) =>
                setDraft((p) => ({ ...p, title: e.target.value }))
              }
              className="w-full h-[36px] px-3 rounded-[8px] border border-[#CBD5E1]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
              Kısa Açıklama / Özet
            </label>
            <textarea
              rows={2}
              required
              minLength={8}
              value={draft.shortDescription}
              onChange={(e) =>
                setDraft((p) => ({ ...p, shortDescription: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-[8px] border border-[#CBD5E1]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
              Gövde İçeriği
            </label>
            <textarea
              rows={5}
              required
              minLength={12}
              value={draft.bodyContent}
              onChange={(e) =>
                setDraft((p) => ({ ...p, bodyContent: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-[8px] border border-[#CBD5E1]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                Kategori
              </label>
              <input
                type="text"
                value={draft.category}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, category: e.target.value }))
                }
                className="w-full h-[36px] px-3 rounded-[8px] border border-[#CBD5E1]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                Yayın Tarihi
              </label>
              <input
                type="date"
                value={draft.publishDate}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, publishDate: e.target.value }))
                }
                className="w-full h-[36px] px-3 rounded-[8px] border border-[#CBD5E1]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                Etiketler (Virgülle ayırın)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                className="w-full h-[36px] px-3 rounded-[8px] border border-[#CBD5E1]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
                İlişkili Üretici / Mağaza
              </label>
              <select
                value={draft.relatedStoreId ?? ''}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, relatedStoreId: e.target.value }))
                }
                className="w-full h-[36px] px-2.5 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF]"
              >
                <option value="">Seçilmedi</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.storeName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#334155] mb-1">
              Kapak Görseli (Yol / URL)
            </label>
            <input
              type="text"
              value={draft.coverImage}
              onChange={(e) =>
                setDraft((p) => ({ ...p, coverImage: e.target.value }))
              }
              className="w-full h-[36px] px-3 rounded-[8px] border border-[#CBD5E1] font-mono text-[11px]"
            />
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase text-[#334155] mb-1.5">
              İlişkili Ürünler ({draft.relatedProductIds.length} seçili)
            </p>
            <div className="max-h-36 overflow-y-auto border border-[#E2E8F0] rounded-[8px] divide-y divide-[#E2E8F0]">
              {products.slice(0, 14).map((p) => {
                const checked = draft.relatedProductIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="px-3 py-1.5 flex items-center gap-2 hover:bg-[#F8FAFC] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRelatedProduct(p.id)}
                    />
                    <span className="truncate font-medium text-[#0F172A]">
                      {p.title}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
            {canDelete && contentItems.some((c) => c.id === draft.id) ? (
              <button
                type="button"
                onClick={() => {
                  const found = contentItems.find((c) => c.id === draft.id);
                  if (found) {
                    setEditorOpen(false);
                    setDeleteTarget(found);
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] font-bold hover:bg-[#FEE2E2]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>İçeriği Sil</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-3.5 py-2 rounded-[8px] border border-[#CBD5E1] bg-[#FFFFFF] font-semibold text-[#334155]"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#0F172A] hover:bg-[#1E293B] text-[#FFFFFF] font-bold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>İçeriği Kaydet</span>
              </button>
            </div>
          </div>
        </form>
      </AdminDetailDrawer>

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Editoryal İçeriği Sil"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" içeriği kalıcı olarak kaldırılacaktır. Zorunlu gerekçe giriniz.`
            : ''
        }
        confirmLabel="Sil ve Kaydet"
        confirmTone="danger"
        requireReason
        onCancel={() => setDeleteTarget(null)}
        onConfirm={(reason) => {
          if (!deleteTarget) return;
          onDeleteContent(deleteTarget.id, reason);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

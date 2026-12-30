import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Eye,
  History,
  Image as ImageIcon,
  Layers,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import { ArastaApiError } from '../../services/apiClient';
import {
  BackendCmsContentStatus,
  BackendCmsContentType,
  BackendCmsSectionType,
  BackendContentItemDetailDto,
  BackendContentItemSummaryDto,
  BackendContentPageDto,
  BackendContentRevisionDto,
  CMS_CONTENT_TYPE_ENUM_INDEX,
  CMS_SECTION_TYPE_ENUM_INDEX,
  createAdminCmsContent,
  createAdminCmsPage,
  getAdminCmsContentById,
  listAdminCmsContent,
  listAdminCmsPages,
  listCmsContentRevisions,
  replaceAdminCmsPageSections,
  rollbackCmsContentRevision,
  transitionAdminCmsContent,
  transitionAdminCmsPage,
  updateAdminCmsContent,
} from '../../services/cmsApi';
import { AdminUserSession } from '../../types/admin';
import { hasAdminPermission } from '../../utils/adminRbac';
import { MediaLibraryPanel } from './MediaLibraryPanel';
import {
  AdminConfirmModal,
  AdminDetailDrawer,
  AdminStatusTag,
  AdminStatusTone,
} from './shared/AdminPrimitives';
import { MediaPickerModal } from './shared/MediaPickerModal';

interface AdminContentBackendViewProps {
  session: AdminUserSession;
  activeSubView: string;
  onChangeSubView: (subView: string) => void;
}

const CONTENT_TYPES: Array<{ value: BackendCmsContentType; label: string }> = [
  { value: 'HomeContent', label: 'Ana Sayfa İçeriği' },
  { value: 'PageContent', label: 'Standart Sayfa' },
  { value: 'Story', label: 'Hikâye' },
  { value: 'Editorial', label: 'Editoryal Yazı' },
  { value: 'Workshop', label: 'Atölye' },
  { value: 'Announcement', label: 'Duyuru' },
  { value: 'Campaign', label: 'Kampanya' },
  { value: 'CollectionShowcase', label: 'Koleksiyon Tanıtımı' },
];

const SECTION_TYPES: Array<{ value: BackendCmsSectionType; label: string }> = [
  { value: 'Hero', label: 'Hero Section' },
  { value: 'FeaturedCollections', label: 'Featured Collections' },
  { value: 'FeaturedProducts', label: 'Featured Products' },
  { value: 'BrandStory', label: 'Brand Story' },
  { value: 'WorkshopHighlights', label: 'Workshop Highlights' },
  { value: 'EditorialContent', label: 'Editorial Content' },
  { value: 'Custom', label: 'Özel Bölüm' },
];

const STATUS_TONE: Record<BackendCmsContentStatus, AdminStatusTone> = {
  Draft: 'neutral',
  InReview: 'warning',
  Approved: 'info',
  Published: 'success',
  Scheduled: 'info',
  Archived: 'danger',
  Rejected: 'danger',
};

export const AdminContentBackendView: React.FC<AdminContentBackendViewProps> = ({
  session,
  activeSubView,
  onChangeSubView,
}) => {
  const canCreate = hasAdminPermission(session, 'icerik', 'create');
  const canEdit = hasAdminPermission(session, 'icerik', 'edit');
  const canApprove = hasAdminPermission(session, 'icerik', 'approve');
  const canReject = hasAdminPermission(session, 'icerik', 'reject');
  const canDelete = hasAdminPermission(session, 'icerik', 'delete');

  const tab = activeSubView === 'sayfalar' || activeSubView === 'medya' ? activeSubView : 'icerikler';

  const [items, setItems] = useState<BackendContentItemSummaryDto[]>([]);
  const [pages, setPages] = useState<BackendContentPageDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Content Editor / Detail / Revisions / Preview
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingDetail, setEditingDetail] = useState<BackendContentItemDetailDto | null>(null);
  const [formType, setFormType] = useState<BackendCmsContentType>('Story');
  const [formTitle, setFormTitle] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formCoverImageId, setFormCoverImageId] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formChangeNote, setFormChangeNote] = useState('');
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);

  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [revisions, setRevisions] = useState<BackendContentRevisionDto[]>([]);
  const [previewItem, setPreviewItem] = useState<BackendContentItemDetailDto | null>(null);
  const [scheduleItem, setScheduleItem] = useState<BackendContentItemSummaryDto | null>(null);
  const [scheduleDateLocal, setScheduleDateLocal] = useState('');
  const [archiveTarget, setArchiveTarget] = useState<BackendContentItemSummaryDto | null>(null);

  // Page & Sections editor
  const [pageModalOpen, setPageModalOpen] = useState(false);
  const [pageTitle, setPageTitle] = useState('');
  const [pageSlug, setPageSlug] = useState('');
  const [pageDesc, setPageDesc] = useState('');
  const [activePage, setActivePage] = useState<BackendContentPageDto | null>(null);
  const [newSectionType, setNewSectionType] = useState<BackendCmsSectionType>('Hero');
  const [newSectionTitle, setNewSectionTitle] = useState('');

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'sayfalar') {
        const res = await listAdminCmsPages({ search: search.trim() || undefined, page, pageSize: 20 });
        setPages(res.items);
        setTotalPages(Math.max(1, res.totalPages));
      } else if (tab === 'icerikler') {
        const res = await listAdminCmsContent({
          contentType: typeFilter ? (typeFilter as BackendCmsContentType) : undefined,
          status: statusFilter ? (statusFilter as BackendCmsContentStatus) : undefined,
          search: search.trim() || undefined,
          page,
          pageSize: 20,
        });
        setItems(res.items);
        setTotalPages(Math.max(1, res.totalPages));
      }
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'CMS verileri yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [tab, typeFilter, statusFilter, search, page]);

  useEffect(() => {
    if (tab !== 'medya') {
      void loadContent();
    }
  }, [tab, loadContent]);

  const openNewEditor = () => {
    setEditingDetail(null);
    setFormType('Story');
    setFormTitle('');
    setFormSlug('');
    setFormSummary('');
    setFormContent('');
    setFormCoverImageId('');
    setFormCategory('');
    setFormChangeNote('');
    setEditorOpen(true);
  };

  const openEditEditor = async (id: string) => {
    try {
      const detail = await getAdminCmsContentById(id);
      setEditingDetail(detail);
      setFormType(detail.contentType);
      setFormTitle(detail.title);
      setFormSlug(detail.slug);
      setFormSummary(detail.summary);
      setFormContent(detail.content);
      setFormCoverImageId(detail.coverImageId ?? '');
      setFormCategory(detail.category ?? '');
      setFormChangeNote('');
      setEditorOpen(true);
    } catch (err) {
      setBanner({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'İçerik detayı yüklenemedi.',
      });
    }
  };

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingDetail) {
        await updateAdminCmsContent(editingDetail.id, {
          title: formTitle,
          slug: formSlug || undefined,
          summary: formSummary,
          content: formContent,
          coverImageId: formCoverImageId || null,
          category: formCategory || null,
          changeNote: formChangeNote || undefined,
          rowVersion: editingDetail.rowVersion,
        });
        setBanner({ tone: 'success', text: 'İçerik yeni revizyon olarak kaydedildi.' });
      } else {
        await createAdminCmsContent({
          contentType: CMS_CONTENT_TYPE_ENUM_INDEX[formType],
          title: formTitle,
          slug: formSlug || undefined,
          summary: formSummary,
          content: formContent,
          coverImageId: formCoverImageId || null,
          category: formCategory || null,
          changeNote: formChangeNote || 'İlk taslak oluşturuldu.',
        });
        setBanner({ tone: 'success', text: 'Yeni içerik taslağı oluşturuldu.' });
      }
      setEditorOpen(false);
      await loadContent();
    } catch (err) {
      setBanner({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'İçerik kaydedilemedi.',
      });
    }
  };

  const handleTransition = async (
    id: string,
    nextStatus: BackendCmsContentStatus,
    reason?: string,
    scheduledAtUtc?: string
  ) => {
    try {
      await transitionAdminCmsContent(id, nextStatus, reason, scheduledAtUtc ?? null);
      setBanner({ tone: 'success', text: `İçerik durumu '${nextStatus}' olarak güncellendi.` });
      await loadContent();
    } catch (err) {
      setBanner({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Durum geçişi başarısız.',
      });
    }
  };

  const handleOpenRevisions = async (id: string) => {
    try {
      const detail = await getAdminCmsContentById(id);
      const list = await listCmsContentRevisions(id);
      setEditingDetail(detail);
      setRevisions(list);
      setRevisionsOpen(true);
    } catch (err) {
      setBanner({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Revizyon geçmişi yüklenemedi.',
      });
    }
  };

  const handleRollback = async (revisionId: string) => {
    if (!editingDetail) return;
    try {
      await rollbackCmsContentRevision(editingDetail.id, revisionId, 'Yönetici panelinden revizyon geri yüklemesi');
      setRevisionsOpen(false);
      setBanner({ tone: 'success', text: 'Seçilen revizyon yeni taslak olarak geri yüklendi.' });
      await loadContent();
    } catch (err) {
      setBanner({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Revizyon geri yüklenemedi.',
      });
    }
  };

  const handleCreatePage = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createAdminCmsPage({
        title: pageTitle,
        slug: pageSlug || undefined,
        description: pageDesc,
        sections: [],
      });
      setPageModalOpen(false);
      setPageTitle('');
      setPageSlug('');
      setPageDesc('');
      setBanner({ tone: 'success', text: 'Yeni bölüm tabanlı sayfa oluşturuldu.' });
      await loadContent();
    } catch (err) {
      setBanner({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Sayfa oluşturulamadı.',
      });
    }
  };

  const handleAddSectionToPage = async () => {
    if (!activePage || !newSectionTitle.trim()) return;
    try {
      const nextSections = [
        ...activePage.sections.map((s) => ({
          sectionType: CMS_SECTION_TYPE_ENUM_INDEX[s.sectionType],
          title: s.title,
          sortOrder: s.sortOrder,
          isActive: s.isActive,
          settingsJson: s.settingsJson,
          contentDataJson: s.contentDataJson,
        })),
        {
          sectionType: CMS_SECTION_TYPE_ENUM_INDEX[newSectionType],
          title: newSectionTitle.trim(),
          sortOrder: activePage.sections.length + 1,
          isActive: true,
          settingsJson: '{}',
          contentDataJson: '{}',
        },
      ];
      const updated = await replaceAdminCmsPageSections(activePage.id, nextSections);
      setActivePage(updated);
      setNewSectionTitle('');
      setBanner({ tone: 'success', text: 'Sayfa bölümü eklendi.' });
      await loadContent();
    } catch (err) {
      setBanner({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Bölüm eklenemedi.',
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'icerikler', label: 'İçerikler & Hikâyeler' },
            { id: 'sayfalar', label: 'Sayfa & Bölüm Yönetimi' },
            { id: 'medya', label: 'Medya Kütüphanesi' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setPage(1);
                onChangeSubView(t.id);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-[8px] border transition-colors ${
                tab === t.id
                  ? 'bg-[#0F172A] text-[#FFFFFF] border-[#0F172A]'
                  : 'bg-[#FFFFFF] text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'icerikler' && canCreate && (
          <button
            type="button"
            onClick={openNewEditor}
            className="px-3 py-1.5 text-xs font-semibold bg-[#0F172A] text-[#FFFFFF] rounded-[8px] inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni İçerik
          </button>
        )}

        {tab === 'sayfalar' && canCreate && (
          <button
            type="button"
            onClick={() => setPageModalOpen(true)}
            className="px-3 py-1.5 text-xs font-semibold bg-[#0F172A] text-[#FFFFFF] rounded-[8px] inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Yeni Sayfa
          </button>
        )}
      </div>

      {banner && (
        <div
          className={`px-3.5 py-2.5 rounded-[8px] border text-xs flex items-center justify-between gap-2 ${
            banner.tone === 'success'
              ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="font-bold">
            Kapat
          </button>
        </div>
      )}

      {tab === 'medya' ? (
        <MediaLibraryPanel session={session} />
      ) : (
        <>
          {/* Filter bar */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-3 flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Başlık veya slug ara..."
                className="pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] w-56"
              />
            </div>

            {tab === 'icerikler' && (
              <>
                <select
                  value={typeFilter}
                  onChange={(e) => {
                    setPage(1);
                    setTypeFilter(e.target.value);
                  }}
                  className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] bg-[#FFFFFF]"
                >
                  <option value="">Tüm İçerik Türleri</option>
                  {CONTENT_TYPES.map((ct) => (
                    <option key={ct.value} value={ct.value}>
                      {ct.label}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setPage(1);
                    setStatusFilter(e.target.value);
                  }}
                  className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] bg-[#FFFFFF]"
                >
                  <option value="">Tüm Durumlar</option>
                  <option value="Draft">Draft</option>
                  <option value="InReview">InReview</option>
                  <option value="Approved">Approved</option>
                  <option value="Published">Published</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Archived">Archived</option>
                </select>
              </>
            )}

            <button
              type="button"
              onClick={() => void loadContent()}
              className="px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] rounded-[8px] inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Yenile
            </button>
          </div>

          {loading ? (
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-8 text-center text-xs text-[#64748B]">
              Veriler yükleniyor...
            </div>
          ) : error ? (
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] p-4 flex items-center justify-between text-xs text-[#991B1B]">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                {error}
              </span>
              <button
                type="button"
                onClick={() => void loadContent()}
                className="px-2.5 py-1 bg-[#FFFFFF] border border-[#FECACA] rounded-[8px] font-semibold"
              >
                Tekrar Dene
              </button>
            </div>
          ) : tab === 'icerikler' ? (
            items.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-8 text-center text-xs text-[#64748B]">
                Kayıtlı CMS içeriği bulunamadı.
              </div>
            ) : (
              <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                      <th className="py-2.5 px-3 font-bold">Başlık / Slug</th>
                      <th className="py-2.5 px-3 font-bold">Tür</th>
                      <th className="py-2.5 px-3 font-bold">Durum</th>
                      <th className="py-2.5 px-3 font-bold">Revizyon</th>
                      <th className="py-2.5 px-3 font-bold text-right">İşlemler</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3">
                          <p className="font-bold text-[#0F172A]">{item.title}</p>
                          <p className="text-[11px] font-mono text-[#64748B]">/{item.slug}</p>
                        </td>
                        <td className="py-2.5 px-3">{item.contentType}</td>
                        <td className="py-2.5 px-3">
                          <AdminStatusTag label={item.status} tone={STATUS_TONE[item.status]} />
                        </td>
                        <td className="py-2.5 px-3 tabular-nums">v{item.currentRevisionNumber}</td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            <button
                              type="button"
                              title="Önizle"
                              onClick={async () => setPreviewItem(await getAdminCmsContentById(item.id))}
                              className="p-1.5 border border-[#CBD5E1] rounded-[6px] hover:bg-[#F1F5F9]"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Revizyonlar"
                              onClick={() => void handleOpenRevisions(item.id)}
                              className="p-1.5 border border-[#CBD5E1] rounded-[6px] hover:bg-[#F1F5F9]"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                title="Düzenle"
                                onClick={() => void openEditEditor(item.id)}
                                className="p-1.5 border border-[#CBD5E1] rounded-[6px] hover:bg-[#F1F5F9]"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canEdit && item.status === 'Draft' && (
                              <button
                                type="button"
                                title="İncelemeye Gönder"
                                onClick={() => void handleTransition(item.id, 'InReview')}
                                className="px-2 py-1 border border-[#CBD5E1] rounded-[6px] font-semibold"
                              >
                                <Send className="w-3 h-3 inline mr-1" />
                                İncele
                              </button>
                            )}
                            {canApprove && item.status === 'InReview' && (
                              <button
                                type="button"
                                onClick={() => void handleTransition(item.id, 'Approved')}
                                className="px-2 py-1 bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] rounded-[6px] font-semibold"
                              >
                                Onayla
                              </button>
                            )}
                            {canReject && item.status === 'InReview' && (
                              <button
                                type="button"
                                onClick={() => void handleTransition(item.id, 'Rejected', 'Revizyon gerekli')}
                                className="px-2 py-1 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] rounded-[6px] font-semibold"
                              >
                                <XCircle className="w-3 h-3 inline mr-1" />
                                Reddet
                              </button>
                            )}
                            {canApprove && item.status === 'Approved' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleTransition(item.id, 'Published')}
                                  className="px-2 py-1 bg-[#ECFDF5] border border-[#BBF7D0] text-[#166534] rounded-[6px] font-semibold"
                                >
                                  <CheckCircle2 className="w-3 h-3 inline mr-1" />
                                  Yayınla
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setScheduleItem(item)}
                                  className="px-2 py-1 border border-[#CBD5E1] rounded-[6px] font-semibold"
                                >
                                  <CalendarClock className="w-3 h-3 inline mr-1" />
                                  Zamanla
                                </button>
                              </>
                            )}
                            {canDelete && item.status !== 'Archived' && (
                              <button
                                type="button"
                                title="Arşivle"
                                onClick={() => setArchiveTarget(item)}
                                className="p-1.5 border border-[#FECACA] text-[#991B1B] rounded-[6px]"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : pages.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-8 text-center text-xs text-[#64748B]">
              Kayıtlı CMS sayfası bulunamadı.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pages.map((p) => (
                <div
                  key={p.id}
                  className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">{p.title}</p>
                      <p className="text-[11px] font-mono text-[#64748B]">/{p.slug}</p>
                    </div>
                    <AdminStatusTag label={p.status} tone={STATUS_TONE[p.status]} />
                  </div>
                  <p className="text-xs text-[#475569]">{p.description || 'Açıklama yok'}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                    <span className="text-[11px] text-[#64748B]">
                      {p.sections.length} bölüm
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActivePage(p)}
                        className="px-2.5 py-1 text-xs font-semibold border border-[#CBD5E1] rounded-[6px] inline-flex items-center gap-1"
                      >
                        <Layers className="w-3 h-3" />
                        Bölümler
                      </button>
                      {canApprove && p.status === 'Draft' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await transitionAdminCmsPage(p.id, 'InReview');
                            await loadContent();
                          }}
                          className="px-2.5 py-1 text-xs font-semibold border border-[#CBD5E1] rounded-[6px]"
                        >
                          İncelemeye Gönder
                        </button>
                      )}
                      {canApprove && p.status === 'InReview' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await transitionAdminCmsPage(p.id, 'Approved');
                            await loadContent();
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] rounded-[6px]"
                        >
                          Onayla
                        </button>
                      )}
                      {canApprove && p.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await transitionAdminCmsPage(p.id, 'Published');
                            await loadContent();
                          }}
                          className="px-2.5 py-1 text-xs font-semibold bg-[#ECFDF5] border border-[#BBF7D0] text-[#166534] rounded-[6px]"
                        >
                          Yayınla
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 border border-[#CBD5E1] rounded-[8px] disabled:opacity-40"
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
                className="px-2.5 py-1 border border-[#CBD5E1] rounded-[8px] disabled:opacity-40"
              >
                Sonraki
              </button>
            </div>
          )}
        </>
      )}

      {/* Content Editor Drawer */}
      <AdminDetailDrawer
        open={editorOpen}
        title={editingDetail ? 'İçerik Düzenle' : 'Yeni CMS İçeriği'}
        subtitle={editingDetail ? `v${editingDetail.currentRevisionNumber} · ${editingDetail.status}` : 'Taslak'}
        onClose={() => setEditorOpen(false)}
      >
        <form onSubmit={handleSaveContent} className="space-y-3 text-xs">
          {!editingDetail && (
            <div>
              <label className="block font-semibold text-[#334155] mb-1">İçerik Türü</label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as BackendCmsContentType)}
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] bg-[#FFFFFF]"
              >
                {CONTENT_TYPES.map((ct) => (
                  <option key={ct.value} value={ct.value}>
                    {ct.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block font-semibold text-[#334155] mb-1">Başlık</label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">Slug</label>
            <input
              type="text"
              value={formSlug}
              onChange={(e) => setFormSlug(e.target.value)}
              placeholder="otomatik-olusturulur"
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">Kategori</label>
            <input
              type="text"
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">Kapak Görseli (Medya ID / Key)</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={formCoverImageId}
                onChange={(e) => setFormCoverImageId(e.target.value)}
                className="flex-1 px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] font-mono"
              />
              <button
                type="button"
                onClick={() => setMediaPickerOpen(true)}
                className="px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] font-semibold inline-flex items-center gap-1"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Medya Seç
              </button>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">Özet</label>
            <textarea
              rows={2}
              value={formSummary}
              onChange={(e) => setFormSummary(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">İçerik Gövdesi</label>
            <textarea
              rows={6}
              required
              value={formContent}
              onChange={(e) => setFormContent(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#334155] mb-1">Değişiklik Notu</label>
            <input
              type="text"
              value={formChangeNote}
              onChange={(e) => setFormChangeNote(e.target.value)}
              placeholder="Revizyon açıklaması..."
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2 px-3 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px]"
          >
            {editingDetail ? 'Yeni Revizyon Kaydet' : 'Taslak Oluştur'}
          </button>
        </form>
      </AdminDetailDrawer>

      {/* Revisions Drawer */}
      <AdminDetailDrawer
        open={revisionsOpen}
        title="Revizyon Geçmişi"
        subtitle={editingDetail?.title}
        onClose={() => setRevisionsOpen(false)}
      >
        <div className="space-y-2.5 text-xs">
          {revisions.map((r) => (
            <div key={r.id} className="p-3 border border-[#E2E8F0] rounded-[8px] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#0F172A]">Revizyon #{r.revisionNumber}</span>
                <AdminStatusTag label={r.statusAtRevision} tone={STATUS_TONE[r.statusAtRevision]} />
              </div>
              <p className="font-semibold text-[#334155]">{r.title}</p>
              <p className="text-[11px] text-[#64748B]">
                {r.changeNote} · {r.createdByName}
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void handleRollback(r.id)}
                  className="px-2.5 py-1 border border-[#CBD5E1] rounded-[6px] font-semibold inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Bu Sürüme Geri Dön
                </button>
              )}
            </div>
          ))}
        </div>
      </AdminDetailDrawer>

      {/* Preview Drawer */}
      <AdminDetailDrawer
        open={Boolean(previewItem)}
        title="İçerik Önizleme"
        subtitle={previewItem ? `/${previewItem.slug}` : undefined}
        onClose={() => setPreviewItem(null)}
      >
        {previewItem && (
          <div className="space-y-3 text-xs">
            <AdminStatusTag label={previewItem.status} tone={STATUS_TONE[previewItem.status]} />
            <h3 className="text-base font-bold text-[#0F172A]">{previewItem.title}</h3>
            <p className="text-[#475569] italic">{previewItem.summary}</p>
            <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] whitespace-pre-wrap leading-relaxed text-[#0F172A]">
              {previewItem.content}
            </div>
          </div>
        )}
      </AdminDetailDrawer>

      {/* Page Sections Drawer */}
      <AdminDetailDrawer
        open={Boolean(activePage)}
        title={activePage?.title ?? 'Sayfa Bölümleri'}
        subtitle={activePage ? `/${activePage.slug}` : undefined}
        onClose={() => setActivePage(null)}
      >
        {activePage && (
          <div className="space-y-3 text-xs">
            {activePage.sections.map((s) => (
              <div key={s.id} className="p-2.5 border border-[#E2E8F0] rounded-[8px] flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#0F172A]">
                    #{s.sortOrder} · {s.title}
                  </p>
                  <p className="text-[11px] text-[#64748B]">{s.sectionType}</p>
                </div>
                <AdminStatusTag label={s.isActive ? 'Aktif' : 'Pasif'} tone={s.isActive ? 'success' : 'neutral'} />
              </div>
            ))}
            {canEdit && (
              <div className="border-t border-[#E2E8F0] pt-3 space-y-2">
                <p className="font-bold text-[#0F172A]">Yeni Bölüm Ekle</p>
                <select
                  value={newSectionType}
                  onChange={(e) => setNewSectionType(e.target.value as BackendCmsSectionType)}
                  className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] bg-[#FFFFFF]"
                >
                  {SECTION_TYPES.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  placeholder="Bölüm başlığı..."
                  className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                />
                <button
                  type="button"
                  onClick={() => void handleAddSectionToPage()}
                  className="w-full py-2 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px]"
                >
                  Bölüm Ekle
                </button>
              </div>
            )}
          </div>
        )}
      </AdminDetailDrawer>

      {/* New Page Modal */}
      {pageModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePage}
            className="bg-[#FFFFFF] border border-[#CBD5E1] rounded-[8px] w-full max-w-md p-4 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-[#0F172A]">Yeni CMS Sayfası</h3>
            <input
              type="text"
              required
              value={pageTitle}
              onChange={(e) => setPageTitle(e.target.value)}
              placeholder="Sayfa başlığı"
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
            />
            <input
              type="text"
              value={pageSlug}
              onChange={(e) => setPageSlug(e.target.value)}
              placeholder="Slug (isteğe bağlı)"
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] font-mono"
            />
            <textarea
              rows={2}
              value={pageDesc}
              onChange={(e) => setPageDesc(e.target.value)}
              placeholder="Açıklama"
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPageModalOpen(false)}
                className="px-3 py-1.5 border border-[#CBD5E1] rounded-[8px]"
              >
                İptal
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px]"
              >
                Oluştur
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Schedule Modal */}
      {scheduleItem && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] border border-[#CBD5E1] rounded-[8px] w-full max-w-sm p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[#0F172A]">Yayın Zamanla</h3>
            <p className="text-[#475569]">{scheduleItem.title}</p>
            <input
              type="datetime-local"
              value={scheduleDateLocal}
              onChange={(e) => setScheduleDateLocal(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScheduleItem(null)}
                className="px-3 py-1.5 border border-[#CBD5E1] rounded-[8px]"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!scheduleDateLocal) return;
                  const iso = new Date(scheduleDateLocal).toISOString();
                  const targetId = scheduleItem.id;
                  setScheduleItem(null);
                  await handleTransition(targetId, 'Scheduled', 'Zamanlanmış yayın', iso);
                }}
                className="px-3 py-1.5 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px]"
              >
                Zamanla
              </button>
            </div>
          </div>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(archiveTarget)}
        title="İçeriği Arşivle"
        description="Arşivlenen içerik herkese açık API üzerinden kaldırılır."
        confirmLabel="Arşivle"
        confirmTone="danger"
        onCancel={() => setArchiveTarget(null)}
        onConfirm={async () => {
          if (!archiveTarget) return;
          const id = archiveTarget.id;
          setArchiveTarget(null);
          await handleTransition(id, 'Archived', 'Yönetici tarafından arşivlendi');
        }}
      />

      <MediaPickerModal
        open={mediaPickerOpen}
        session={session}
        onClose={() => setMediaPickerOpen(false)}
        onSelect={(asset) => setFormCoverImageId(asset.id)}
      />
    </div>
  );
};

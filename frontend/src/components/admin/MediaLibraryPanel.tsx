import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  FolderPlus,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';
import { API_BASE_URL, ArastaApiError } from '../../services/apiClient';
import {
  archiveMediaAsset,
  BackendMediaAssetDetailDto,
  BackendMediaAssetSummaryDto,
  BackendMediaFolderDto,
  BackendMediaStatus,
  createMediaFolder,
  directUploadMediaFile,
  getAdminMediaById,
  initiateMediaUpload,
  listAdminMedia,
  listMediaFolders,
  updateMediaMetadata,
} from '../../services/mediaApi';
import { AdminUserSession } from '../../types/admin';
import { hasAdminPermission } from '../../utils/adminRbac';
import {
  AdminConfirmModal,
  AdminDetailDrawer,
  AdminStatusTag,
  AdminStatusTone,
} from './shared/AdminPrimitives';

interface MediaLibraryPanelProps {
  session: AdminUserSession;
  selectionMode?: boolean;
  multiple?: boolean;
  initialSelectedIds?: string[];
  onSelectAsset?: (asset: BackendMediaAssetDetailDto) => void;
  onSelectMultiple?: (assets: BackendMediaAssetDetailDto[]) => void;
}

const STATUS_TONE: Record<BackendMediaStatus, AdminStatusTone> = {
  Pending: 'neutral',
  Processing: 'warning',
  Ready: 'success',
  Failed: 'danger',
  Archived: 'danger',
};

export const MediaLibraryPanel: React.FC<MediaLibraryPanelProps> = ({
  session,
  selectionMode = false,
  multiple = false,
  initialSelectedIds = [],
  onSelectAsset,
  onSelectMultiple,
}) => {
  const isBackendMode = session.authMode === 'backend_jwt';
  const canCreate = hasAdminPermission(session, 'icerik', 'create');
  const canEdit = hasAdminPermission(session, 'icerik', 'edit');
  const canDelete = hasAdminPermission(session, 'icerik', 'delete');

  const [assets, setAssets] = useState<BackendMediaAssetSummaryDto[]>([]);
  const [folders, setFolders] = useState<BackendMediaFolderDto[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [uploading, setUploading] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [activeDetail, setActiveDetail] = useState<BackendMediaAssetDetailDto | null>(null);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaAlt, setMetaAlt] = useState('');
  const [archiveTarget, setArchiveTarget] = useState<BackendMediaAssetDetailDto | null>(null);
  const [selectedMultiIds, setSelectedMultiIds] = useState<string[]>(initialSelectedIds);
  const [confirmingMulti, setConfirmingMulti] = useState(false);

  const toggleMultiId = (id: string) => {
    setSelectedMultiIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleConfirmMultiple = async () => {
    if (!onSelectMultiple || selectedMultiIds.length === 0) return;
    setConfirmingMulti(true);
    try {
      const details = await Promise.all(selectedMultiIds.map((id) => getAdminMediaById(id)));
      onSelectMultiple(details);
    } catch (err) {
      setActionMessage({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Seçilen medyalar alınamadı.',
      });
    } finally {
      setConfirmingMulti(false);
    }
  };

  const loadData = useCallback(async () => {
    if (!isBackendMode) return;
    setLoading(true);
    setError(null);
    try {
      const [mediaRes, folderRes] = await Promise.all([
        listAdminMedia({
          status: statusFilter ? (statusFilter as BackendMediaStatus) : undefined,
          folderId: selectedFolderId || undefined,
          search: search.trim() || undefined,
          page,
          pageSize: 12,
        }),
        listMediaFolders(),
      ]);
      setAssets(mediaRes.items);
      setTotalPages(Math.max(1, mediaRes.totalPages));
      setFolders(folderRes);
    } catch (err) {
      const msg = err instanceof ArastaApiError ? err.message : 'Medya kütüphanesi yüklenemedi.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [isBackendMode, statusFilter, selectedFolderId, search, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleOpenDetail = async (id: string) => {
    try {
      const detail = await getAdminMediaById(id);
      setActiveDetail(detail);
      setMetaTitle(detail.title);
      setMetaAlt(detail.altText);
    } catch (err) {
      setActionMessage({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Medya detayı alınamadı.',
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setActionMessage(null);
    try {
      // Check storage provider capability honestly before uploading
      const init = await initiateMediaUpload({
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        fileSize: file.size,
        scope: 'cms',
        folderId: selectedFolderId || null,
      });

      if (!init.uploadSupported) {
        setActionMessage({
          tone: 'error',
          text: init.detail || `Yükleme desteklenmiyor (${init.uploadStatus}). Nesne depolama yapılandırılmamış.`,
        });
        await loadData();
        return;
      }

      const uploaded = await directUploadMediaFile({
        file,
        assetId: init.assetId,
        folderId: selectedFolderId || null,
      });

      setActionMessage({
        tone: 'success',
        text: `Görsel yüklendi (${uploaded.format.toUpperCase()}, ${uploaded.width ?? '?'}×${uploaded.height ?? '?'}).`,
      });
      await loadData();
    } catch (err) {
      setActionMessage({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Dosya yükleme sırasında hata oluştu.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      await createMediaFolder({ name: newFolderName.trim() });
      setNewFolderName('');
      setActionMessage({ tone: 'success', text: 'Medya klasörü oluşturuldu.' });
      await loadData();
    } catch (err) {
      setActionMessage({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Klasör oluşturulamadı.',
      });
    }
  };

  const handleSaveMetadata = async () => {
    if (!activeDetail) return;
    try {
      const updated = await updateMediaMetadata(activeDetail.id, {
        title: metaTitle,
        altText: metaAlt,
        folderId: activeDetail.folderId,
        rowVersion: activeDetail.rowVersion,
      });
      setActiveDetail(updated);
      setActionMessage({ tone: 'success', text: 'Medya metadata bilgileri güncellendi.' });
      await loadData();
    } catch (err) {
      setActionMessage({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Metadata güncellenemedi.',
      });
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    try {
      await archiveMediaAsset(archiveTarget.id);
      setArchiveTarget(null);
      setActiveDetail(null);
      setActionMessage({ tone: 'success', text: 'Medya varlığı arşivlendi.' });
      await loadData();
    } catch (err) {
      setArchiveTarget(null);
      setActionMessage({
        tone: 'error',
        text: err instanceof ArastaApiError ? err.message : 'Medya arşivlenemedi.',
      });
    }
  };

  if (!isBackendMode) {
    return (
      <div className="bg-[#FFFFFF] border border-[#CBD5E1] rounded-[8px] p-4 text-xs text-[#334155]">
        Merkezi Medya Kütüphanesi (`/api/v1/admin/media`) yalnızca gerçek backend JWT oturumu (`backend_jwt`) ile çalışır. Demo oturumunda medya yükleme ve nesne depolama simülasyonu yapılmaz.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {actionMessage && (
        <div
          className={`px-3.5 py-2.5 rounded-[8px] border text-xs flex items-center justify-between gap-2 ${
            actionMessage.tone === 'success'
              ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#166534]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <span>{actionMessage.text}</span>
          <button type="button" onClick={() => setActionMessage(null)} className="font-bold">
            Kapat
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Medya ara (başlık, dosya)..."
              className="pl-8 pr-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] w-52 focus:outline-none focus:border-[#0F172A]"
            />
          </div>

          <select
            value={selectedFolderId}
            onChange={(e) => {
              setPage(1);
              setSelectedFolderId(e.target.value);
            }}
            className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] bg-[#FFFFFF]"
          >
            <option value="">Tüm Klasörler</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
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
            <option value="Ready">Hazır (Ready)</option>
            <option value="Pending">Bekliyor (Pending)</option>
            <option value="Failed">Hatalı (Failed)</option>
            <option value="Archived">Arşivli (Archived)</option>
          </select>

          <button
            type="button"
            onClick={() => void loadData()}
            className="px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] rounded-[8px] text-[#334155] hover:bg-[#F8FAFC] inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Yenile
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (
            <form onSubmit={handleCreateFolder} className="flex items-center gap-1">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Yeni klasör..."
                className="px-2 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] w-32"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 text-xs font-semibold border border-[#CBD5E1] rounded-[8px] hover:bg-[#F8FAFC] inline-flex items-center gap-1"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Klasör
              </button>
            </form>
          )}

          {canCreate && (
            <label className="px-3 py-1.5 text-xs font-semibold bg-[#0F172A] text-[#FFFFFF] rounded-[8px] cursor-pointer hover:bg-[#1E293B] inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Yükleniyor...' : 'Görsel Yükle'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleFileUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      {/* States */}
      {loading ? (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-8 text-center text-xs text-[#64748B]">
          Medya kütüphanesi yükleniyor...
        </div>
      ) : error ? (
        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] p-4 flex items-center justify-between gap-3 text-xs text-[#991B1B]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-2.5 py-1 bg-[#FFFFFF] border border-[#FECACA] rounded-[8px] font-semibold"
          >
            Tekrar Dene
          </button>
        </div>
      ) : assets.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-[8px] p-8 text-center text-xs text-[#64748B]">
          Kriterlere uygun medya kaydı bulunamadı.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {assets.map((asset) => {
            const isSelected = multiple && selectedMultiIds.includes(asset.id);
            const previewUrl =
              asset.status === 'Ready'
                ? `${API_BASE_URL}/public/media/file?key=${encodeURIComponent(asset.storageKey)}`
                : null;
            return (
              <div
                key={asset.id}
                onClick={() => void handleOpenDetail(asset.id)}
                className={`bg-[#FFFFFF] border rounded-[8px] p-2.5 cursor-pointer transition-colors flex flex-col justify-between gap-2 ${
                  isSelected
                    ? 'border-[#0F172A] ring-2 ring-[#0F172A]/20'
                    : 'border-[#E2E8F0] hover:border-[#0F172A]'
                }`}
              >
                <div className="relative aspect-[4/3] bg-[#F8FAFC] border border-[#E2E8F0] rounded-[6px] flex items-center justify-center overflow-hidden">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={asset.altText || asset.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-[#94A3B8]" />
                  )}
                  {selectionMode && multiple && asset.status === 'Ready' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMultiId(asset.id);
                      }}
                      aria-label={`${asset.title} çoklu seçim`}
                      className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-[6px] border flex items-center justify-center text-xs font-bold ${
                        isSelected
                          ? 'bg-[#0F172A] text-[#FFFFFF] border-[#0F172A]'
                          : 'bg-[#FFFFFF]/90 text-[#0F172A] border-[#CBD5E1]'
                      }`}
                    >
                      {isSelected ? <Check className="w-3.5 h-3.5" /> : '+'}
                    </button>
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-[#0F172A] truncate">{asset.title}</p>
                  <p className="text-[11px] text-[#64748B] truncate">
                    {asset.format.toUpperCase()} · {Math.max(1, Math.round(asset.fileSize / 1024))} KB
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <AdminStatusTag label={asset.status} tone={STATUS_TONE[asset.status]} />
                    <span className="text-[10px] text-[#64748B]">{asset.usageCount} kullanım</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectionMode && multiple && selectedMultiIds.length > 0 && (
        <div className="sticky bottom-0 bg-[#FFFFFF] border border-[#CBD5E1] rounded-[8px] px-4 py-2.5 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#0F172A]">
            {selectedMultiIds.length} görsel seçildi
          </span>
          <button
            type="button"
            disabled={confirmingMulti}
            onClick={() => void handleConfirmMultiple()}
            className="px-3.5 py-1.5 rounded-[8px] bg-[#0F172A] text-[#FFFFFF] text-xs font-semibold disabled:opacity-50"
          >
            {confirmingMulti ? 'Ekleniyor...' : 'Seçilenleri Ekle'}
          </button>
        </div>
      )}

      {/* Pagination */}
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
          <span className="text-[#475569]">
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

      {/* Detail & ImageVariantSelector Drawer */}
      <AdminDetailDrawer
        open={Boolean(activeDetail)}
        title={activeDetail?.title ?? 'Medya Detayı'}
        subtitle={activeDetail?.storageKey}
        onClose={() => setActiveDetail(null)}
      >
        {activeDetail && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <AdminStatusTag label={activeDetail.status} tone={STATUS_TONE[activeDetail.status]} />
              <span className="px-2 py-0.5 bg-[#F1F5F9] rounded-[6px] font-mono text-[11px]">
                {activeDetail.storageProvider}
              </span>
              {activeDetail.width && activeDetail.height && (
                <span className="text-[#475569]">
                  {activeDetail.width}×{activeDetail.height}px
                </span>
              )}
            </div>

            {selectionMode && onSelectAsset && activeDetail.status === 'Ready' && (
              <button
                type="button"
                onClick={() => {
                  onSelectAsset(activeDetail);
                  setActiveDetail(null);
                }}
                className="w-full py-2 px-3 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px] inline-flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Bu Medyayı Seç
              </button>
            )}

            <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
              <label className="block font-semibold text-[#334155]">Başlık</label>
              <input
                type="text"
                value={metaTitle}
                onChange={(e) => setMetaTitle(e.target.value)}
                disabled={!canEdit}
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
              />
              <label className="block font-semibold text-[#334155]">Alt Text</label>
              <input
                type="text"
                value={metaAlt}
                onChange={(e) => setMetaAlt(e.target.value)}
                disabled={!canEdit}
                className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px]"
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void handleSaveMetadata()}
                  className="px-3 py-1.5 bg-[#0F172A] text-[#FFFFFF] font-semibold rounded-[8px]"
                >
                  Metadata Kaydet
                </button>
              )}
            </div>

            {/* ImageVariantSelector */}
            <div className="border-t border-[#E2E8F0] pt-3 space-y-2">
              <p className="font-bold text-[#0F172A]">Görsel Varyantları</p>
              {activeDetail.variants.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between gap-2 p-2 border border-[#E2E8F0] rounded-[8px]"
                >
                  <div>
                    <p className="font-semibold text-[#0F172A]">
                      {v.variantKind} ({v.format.toUpperCase()})
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {v.width}×{v.height}px
                    </p>
                  </div>
                  <AdminStatusTag
                    label={v.isGenerated ? 'Hazır' : 'Üretilmedi (Hazır Değil)'}
                    tone={v.isGenerated ? 'success' : 'neutral'}
                  />
                </div>
              ))}
            </div>

            {/* Usages */}
            <div className="border-t border-[#E2E8F0] pt-3 space-y-1.5">
              <p className="font-bold text-[#0F172A]">
                Kullanıldığı Alanlar ({activeDetail.usages.length})
              </p>
              {activeDetail.usages.length === 0 ? (
                <p className="text-[#64748B]">Kayıtlı içerik/ürün referansı bulunmuyor.</p>
              ) : (
                activeDetail.usages.map((u) => (
                  <div
                    key={u.id}
                    className="p-2 bg-[#F8FAFC] border border-[#E2E8F0] rounded-[8px] flex items-center justify-between"
                  >
                    <span className="font-semibold">{u.targetType}</span>
                    <span className="font-mono text-[10px] text-[#64748B]">{u.targetId}</span>
                  </div>
                ))
              )}
            </div>

            {canDelete && activeDetail.status !== 'Archived' && (
              <div className="border-t border-[#E2E8F0] pt-3">
                <button
                  type="button"
                  onClick={() => setArchiveTarget(activeDetail)}
                  className="w-full py-2 px-3 border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] font-semibold rounded-[8px] inline-flex items-center justify-center gap-1.5"
                >
                  <Archive className="w-3.5 h-3.5" />
                  Medyayı Arşivle
                </button>
              </div>
            )}
          </div>
        )}
      </AdminDetailDrawer>

      <AdminConfirmModal
        open={Boolean(archiveTarget)}
        title="Medya Arşivleme Onayı"
        description="Bu medya varlığı arşivlendiğinde herkese açık erişime kapatılır. Aktif ürün veya CMS referansı varsa işlem sunucu tarafından engellenir."
        confirmLabel="Arşivle"
        confirmTone="danger"
        onCancel={() => setArchiveTarget(null)}
        onConfirm={() => void handleConfirmArchive()}
      />
    </div>
  );
};

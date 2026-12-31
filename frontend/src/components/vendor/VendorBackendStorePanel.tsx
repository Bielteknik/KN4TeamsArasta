import React, { useEffect, useState } from 'react';
import { Check, Image as ImageIcon, RefreshCw, Store as StoreIcon, Upload } from 'lucide-react';
import { API_BASE_URL, ArastaApiError } from '../../services/apiClient';
import { BackendStoreDto, fetchCatalogCategories } from '../../services/catalogApi';
import { BackendMediaAssetSummaryDto } from '../../services/mediaApi';
import {
  listVendorMediaApi,
  updateMyStoreApi,
  uploadVendorMediaDirectApi,
} from '../../services/vendorApi';

interface VendorBackendStorePanelProps {
  storeDto: BackendStoreDto;
  onStoreUpdated: (next: BackendStoreDto) => void;
  onNotify: (msg: string) => void;
}

export const VendorBackendStorePanel: React.FC<VendorBackendStorePanelProps> = ({
  storeDto,
  onStoreUpdated,
  onNotify,
}) => {
  const [storeName, setStoreName] = useState(storeDto.storeName);
  const [artisanName, setArtisanName] = useState(storeDto.artisanName);
  const [title, setTitle] = useState(storeDto.title);
  const [city, setCity] = useState(storeDto.city);
  const [specialty, setSpecialty] = useState(storeDto.specialty);
  const [shortDescription, setShortDescription] = useState(storeDto.shortDescription);
  const [story, setStory] = useState(storeDto.story);
  const [logoUrl, setLogoUrl] = useState(storeDto.logoUrl);
  const [logoAssetId, setLogoAssetId] = useState<string | null>(storeDto.logoMediaAssetId ?? null);
  const [coverUrl, setCoverUrl] = useState(storeDto.coverImageUrl);
  const [coverAssetId, setCoverAssetId] = useState<string | null>(storeDto.coverMediaAssetId ?? null);
  const [contactEmail, setContactEmail] = useState(storeDto.contactEmail);
  const [supportPhone, setSupportPhone] = useState(storeDto.supportPhone ?? '');
  const [supportEmail, setSupportEmail] = useState(storeDto.supportEmail ?? '');
  const [storeAddress, setStoreAddress] = useState(storeDto.storeAddress ?? '');
  const [shippingPolicy, setShippingPolicy] = useState(storeDto.shippingPolicy ?? '');
  const [instagramHandle, setInstagramHandle] = useState(storeDto.instagramHandle ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(storeDto.websiteUrl ?? '');
  const [seoTitle, setSeoTitle] = useState(storeDto.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(storeDto.seoDescription ?? '');
  const [operatingStatus, setOperatingStatus] = useState(storeDto.operatingStatus || 'Open');
  const [primaryCategoryId, setPrimaryCategoryId] = useState(storeDto.primaryCategoryId);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);

  const [vendorMedia, setVendorMedia] = useState<BackendMediaAssetSummaryDto[]>([]);
  const [mediaPickerTarget, setMediaPickerTarget] = useState<'logo' | 'cover' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchCatalogCategories()
      .then((cats) => setCategories(cats.map((c) => ({ id: c.id, name: c.name }))))
      .catch(() => {});
  }, []);

  const loadMedia = async () => {
    try {
      const res = await listVendorMediaApi(undefined, 1, 24);
      setVendorMedia(res.items);
    } catch {
      // Ignore silent list error; upload still works
    }
  };

  useEffect(() => {
    if (mediaPickerTarget) {
      void loadMedia();
    }
  }, [mediaPickerTarget]);

  const handleUpload = async (
    target: 'logo' | 'cover',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const asset = await uploadVendorMediaDirectApi(
        file,
        target === 'logo' ? `${storeName} Logo` : `${storeName} Kapak`,
        `${storeName} ${target}`
      );
      const url =
        asset.downloadUrl ||
        `${API_BASE_URL}/public/media/file?key=${encodeURIComponent(asset.storageKey)}`;
      if (target === 'logo') {
        setLogoUrl(url);
        setLogoAssetId(asset.id);
      } else {
        setCoverUrl(url);
        setCoverAssetId(asset.id);
      }
      onNotify(`${target === 'logo' ? 'Logo' : 'Kapak'} görseli yüklendi.`);
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'Görsel yüklenemedi.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await updateMyStoreApi(storeDto.id, {
        primaryCategoryId,
        storeName,
        artisanName,
        title,
        city,
        yearsOfCraft: storeDto.yearsOfCraft,
        specialty,
        shortDescription,
        story,
        manifesto: storeDto.manifesto,
        quote: storeDto.quote,
        logoUrl,
        coverImageUrl: coverUrl,
        contactEmail,
        instagramHandle: instagramHandle || null,
        websiteUrl: websiteUrl || null,
        operatingStatus,
        dailyProductionCapacity: storeDto.dailyProductionCapacity ?? null,
        logoMediaAssetId: logoAssetId,
        coverMediaAssetId: coverAssetId,
        supportPhone: supportPhone || null,
        supportEmail: supportEmail || null,
        storeAddress: storeAddress || null,
        shippingPolicy: shippingPolicy || null,
        seoTitle: seoTitle || null,
        seoDescription: seoDescription || null,
      });
      onStoreUpdated(updated);
      setSuccessMsg('Mağaza bilgileri backend ile kaydedildi.');
      onNotify('Mağaza profili ve görselleri kaydedildi.');
    } catch (err) {
      setError(err instanceof ArastaApiError ? err.message : 'Mağaza güncellenemedi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Üretici Mağaza Yönetimi
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5 flex items-center gap-2">
            <StoreIcon className="w-6 h-6 text-[#A58B68]" />
            <span>{storeDto.storeName}</span>
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Moderasyon: <strong>{storeDto.moderationStatus}</strong> · Yayın:{' '}
            <strong>{storeDto.isPublished ? 'Yayında' : 'Taslak / İncelemede'}</strong>
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C] disabled:opacity-50"
        >
          <Check className="w-4 h-4" />
          <span>{saving ? 'Kaydediliyor...' : 'Mağazayı Kaydet'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-[8px] border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B] font-semibold">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="p-3 rounded-[8px] border border-[#BBF7D0] bg-[#F0FDF4] text-xs text-[#166534] font-semibold">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 space-y-4 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">Mağaza Adı *</label>
              <input
                type="text"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">Mağaza Durumu</label>
              <select
                value={operatingStatus}
                onChange={(e) => setOperatingStatus(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              >
                <option value="Open">Açık (Sipariş Alıyor)</option>
                <option value="Vacation">Tatilde (Geçici Duraklatıldı)</option>
                <option value="Closed">Kapalı</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">Usta Adı *</label>
              <input
                type="text"
                required
                value={artisanName}
                onChange={(e) => setArtisanName(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">Şehir *</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            {categories.length > 0 && (
              <div>
                <label className="block font-semibold text-[#34312C] mb-1">Ana Kategori</label>
                <select
                  value={primaryCategoryId}
                  onChange={(e) => setPrimaryCategoryId(e.target.value)}
                  className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">Uzmanlık</label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#34312C] mb-1">Kısa Açıklama</label>
              <input
                type="text"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#34312C] mb-1">Atölye Hikâyesi</label>
              <textarea
                rows={3}
                value={story}
                onChange={(e) => setStory(e.target.value)}
                className="w-full p-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">İletişim E-postası *</label>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">Destek Telefonu (İletişim)</label>
              <input
                type="text"
                value={supportPhone}
                onChange={(e) => setSupportPhone(e.target.value)}
                placeholder="0212 ..."
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">Destek E-postası</label>
              <input
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">Instagram / Web</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value)}
                  placeholder="@atolye"
                  className="w-1/2 h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
                />
                <input
                  type="text"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-1/2 h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#34312C] mb-1">Mağaza Adresi</label>
              <input
                type="text"
                value={storeAddress}
                onChange={(e) => setStoreAddress(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#34312C] mb-1">Gönderim ve Kargo Bilgisi</label>
              <input
                type="text"
                value={shippingPolicy}
                onChange={(e) => setShippingPolicy(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">SEO Başlığı</label>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#34312C] mb-1">SEO Açıklaması</label>
              <input
                type="text"
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] border border-[#D5C6AE] bg-[#FFFFFF]"
              />
            </div>
          </div>
        </div>

        {/* Logo & Cover Media */}
        <div className="xl:col-span-4 space-y-4">
          <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-4 space-y-3 text-xs">
            <h2 className="font-semibold text-[#20201F] flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-[#A58B68]" />
              <span>Mağaza Logosu</span>
            </h2>
            {logoUrl && (
              <img
                src={logoUrl}
                alt={`${storeName} logo`}
                className="w-24 h-24 object-cover rounded-[8px] border border-[#D5C6AE]"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#20201F] text-[#F5F0E8] font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Yükleniyor...' : 'Logo Yükle'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleUpload('logo', e)}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setMediaPickerTarget('logo')}
                className="px-3 py-1.5 rounded-[8px] border border-[#D5C6AE] font-semibold"
              >
                Medyamdan Seç
              </button>
            </div>
          </div>

          <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-4 space-y-3 text-xs">
            <h2 className="font-semibold text-[#20201F] flex items-center gap-1.5">
              <ImageIcon className="w-4 h-4 text-[#A58B68]" />
              <span>Mağaza Kapak Görseli</span>
            </h2>
            {coverUrl && (
              <img
                src={coverUrl}
                alt={`${storeName} kapak`}
                className="w-full aspect-[16/9] object-cover rounded-[8px] border border-[#D5C6AE]"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#20201F] text-[#F5F0E8] font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Yükleniyor...' : 'Kapak Yükle'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleUpload('cover', e)}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setMediaPickerTarget('cover')}
                className="px-3 py-1.5 rounded-[8px] border border-[#D5C6AE] font-semibold"
              >
                Medyamdan Seç
              </button>
            </div>
          </div>

          {mediaPickerTarget && (
            <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">
                  {mediaPickerTarget === 'logo' ? 'Logo için Medya Seç' : 'Kapak için Medya Seç'}
                </span>
                <button
                  type="button"
                  onClick={() => setMediaPickerTarget(null)}
                  className="text-[#A58B68] font-semibold"
                >
                  Kapat
                </button>
              </div>
              {vendorMedia.length === 0 ? (
                <p className="text-[#6B6257]">Henüz yüklenmiş medyanız yok.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                  {vendorMedia.map((m) => {
                    const url = `${API_BASE_URL}/public/media/file?key=${encodeURIComponent(m.storageKey)}`;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (mediaPickerTarget === 'logo') {
                            setLogoUrl(url);
                            setLogoAssetId(m.id);
                          } else {
                            setCoverUrl(url);
                            setCoverAssetId(m.id);
                          }
                          setMediaPickerTarget(null);
                        }}
                        className="border border-[#D5C6AE] rounded-[6px] p-1 text-left hover:border-[#20201F]"
                      >
                        <img src={url} alt={m.altText || m.title} className="w-full aspect-[4/3] object-cover rounded-[4px]" />
                        <p className="truncate text-[10px] mt-1 font-medium">{m.title}</p>
                      </button>
                    );
                  })}
                </div>
              )}
              <button
                type="button"
                onClick={() => void loadMedia()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#A58B68]"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Yenile</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </form>
  );
};

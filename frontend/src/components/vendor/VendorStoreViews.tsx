import React, { useState, useEffect } from 'react';
import {
  Check,
  Film,
  Image as ImageIcon,
  Megaphone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { CURATED_CRAFT_MEDIA } from '../../data/vendorDemoData';
import {
  ArtisanStore,
  Product,
  StoreAnnouncement,
  StoreCollectionItem,
} from '../../types/mall';
import { MediaFrame } from '../MediaFrame';

// ============================================================
// 1. MAĞAZAM (STORE PROFILE & ANNOUNCEMENTS)
// ============================================================

interface VendorMyStoreViewProps {
  store: ArtisanStore;
  announcements: StoreAnnouncement[];
  onUpdateStore: (storeId: string, patch: Partial<ArtisanStore>) => void;
  onUpdateAnnouncements: (next: StoreAnnouncement[]) => void;
  onPreviewStore: () => void;
}

export const VendorMyStoreView: React.FC<VendorMyStoreViewProps> = ({
  store,
  announcements,
  onUpdateStore,
  onUpdateAnnouncements,
  onPreviewStore,
}) => {
  const [storeName, setStoreName] = useState(store.storeName);
  const [city, setCity] = useState(store.city);
  const [specialty, setSpecialty] = useState(store.specialty);
  const [shortDescription, setShortDescription] = useState(store.shortDescription);
  const [coverImage, setCoverImage] = useState(store.coverImage);
  const [profileImage, setProfileImage] = useState(store.profileImage);
  const [expertise, setExpertise] = useState<string[]>(
    store.expertiseAreas || [store.specialty]
  );
  const [newExpertise, setNewExpertise] = useState('');
  const [mediaTarget, setMediaTarget] = useState<'cover' | 'profile' | null>(null);

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  useEffect(() => {
    setStoreName(store.storeName);
    setCity(store.city);
    setSpecialty(store.specialty);
    setShortDescription(store.shortDescription);
    setCoverImage(store.coverImage);
    setProfileImage(store.profileImage);
    setExpertise(store.expertiseAreas || [store.specialty]);
  }, [store.id]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStore(store.id, {
      storeName: storeName.trim() || store.storeName,
      city: city.trim() || store.city,
      specialty: specialty.trim() || store.specialty,
      shortDescription: shortDescription.trim() || store.shortDescription,
      coverImage,
      profileImage,
      expertiseAreas: expertise,
    });
  };

  const handleAddAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    const item: StoreAnnouncement = {
      id: `ann-${Date.now()}`,
      title: annTitle.trim(),
      body: annBody.trim(),
      date: '21 Aralık 2026',
      active: true,
    };
    onUpdateAnnouncements([item, ...announcements]);
    setAnnTitle('');
    setAnnBody('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Dijital Mağaza Kimliği
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            Mağazam
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Kapak görseli, üretici portresi, uzmanlık alanları ve vitrin duyurularını buradan yönetin.
          </p>
        </div>

        <button
          type="button"
          onClick={onPreviewStore}
          className="px-4 py-2 rounded-[6px] border border-[#20201F] text-xs font-semibold text-[#20201F] hover:bg-[#FFFDF9] whitespace-nowrap"
        >
          Müşteri Vitrinini Önizle
        </button>
      </div>

      <form onSubmit={handleSaveProfile} className="space-y-5">
        {/* Live Cover & Portrait Preview */}
        <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] overflow-hidden">
          <div className="relative h-44 sm:h-52">
            <MediaFrame src={coverImage} alt={storeName} className="w-full h-full" />
            <div className="absolute inset-0 bg-[#20201F]/35" />
            <button
              type="button"
              onClick={() =>
                setMediaTarget((t) => (t === 'cover' ? null : 'cover'))
              }
              className="absolute top-3 right-3 px-3 py-1.5 rounded-[6px] bg-[#20201F]/85 text-[#F5F0E8] text-xs font-semibold hover:bg-[#20201F]"
            >
              Kapak Görselini Değiştir
            </button>
          </div>

          <div className="px-5 pb-5 -mt-10 relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="relative">
                <MediaFrame
                  src={profileImage}
                  alt={store.artisanName}
                  className="w-20 h-20 rounded-[8px] border-2 border-[#FFFDF9]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setMediaTarget((t) => (t === 'profile' ? null : 'profile'))
                  }
                  className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-[4px] bg-[#20201F] text-[#F5F0E8] text-[10px] font-semibold"
                >
                  Değiştir
                </button>
              </div>
              <div className="pt-10">
                <p className="font-editorial text-xl font-semibold text-[#20201F]">
                  {storeName}
                </p>
                <p className="text-xs text-[#34312C]/80">
                  {store.artisanName} · {city}
                </p>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C]"
            >
              <Check className="w-4 h-4" />
              <span>Mağaza Profilini Kaydet</span>
            </button>
          </div>

          {mediaTarget && (
            <div className="p-4 border-t border-[#D5C6AE] bg-[#F5F0E8]/60 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#20201F]">
                  {mediaTarget === 'cover'
                    ? 'Yeni Kapak Görseli Seçin'
                    : 'Yeni Üretici / Logo Görseli Seçin'}
                </p>
                <button
                  type="button"
                  onClick={() => setMediaTarget(null)}
                  className="text-xs text-[#34312C] hover:text-[#20201F]"
                >
                  Kapat
                </button>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 max-h-44 overflow-y-auto">
                {CURATED_CRAFT_MEDIA.map((m) => (
                  <button
                    key={m.src}
                    type="button"
                    onClick={() => {
                      if (mediaTarget === 'cover') setCoverImage(m.src);
                      else setProfileImage(m.src);
                      setMediaTarget(null);
                    }}
                    className="rounded-[6px] overflow-hidden border border-[#D5C6AE] hover:border-[#20201F]"
                  >
                    <MediaFrame src={m.src} alt={m.label} className="aspect-[4/3]" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Profile Form Fields */}
        <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                Mağaza Adı
              </label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                Konum / Şehir
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
              Ana Uzmanlık Başlığı
            </label>
            <input
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
              Hakkımızda / Kısa Mağaza Açıklaması
            </label>
            <textarea
              rows={3}
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
              Uzmanlık Alanları
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {expertise.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#F5F0E8] border border-[#D5C6AE] text-xs text-[#20201F]"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpertise((prev) => prev.filter((x) => x !== tag))
                    }
                    className="text-[#34312C]/60 hover:text-[#B91C1C]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newExpertise}
                onChange={(e) => setNewExpertise(e.target.value)}
                placeholder="Yeni uzmanlık alanı ekle..."
                className="flex-1 px-3 py-1.5 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const v = newExpertise.trim();
                  if (!v || expertise.includes(v)) return;
                  setExpertise((prev) => [...prev, v]);
                  setNewExpertise('');
                }}
                className="px-3 py-1.5 rounded-[6px] border border-[#20201F] text-xs font-semibold"
              >
                Ekle
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Store Announcements */}
      <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-[#D5C6AE]/70">
          <Megaphone className="w-4 h-4 text-[#A58B68]" />
          <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
            Mağaza Duyuruları
          </h2>
        </div>

        <form onSubmit={handleAddAnnouncement} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
            placeholder="Duyuru başlığı (örn: Bayram siparişleri için son tarih)"
            className="md:col-span-4 px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
          />
          <input
            type="text"
            value={annBody}
            onChange={(e) => setAnnBody(e.target.value)}
            placeholder="Duyuru metni..."
            className="md:col-span-6 px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
          />
          <button
            type="submit"
            className="md:col-span-2 px-3 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold"
          >
            Duyuru Yayınla
          </button>
        </form>

        <div className="divide-y divide-[#D5C6AE]/60">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="text-xs font-semibold text-[#20201F]">
                  {a.title}{' '}
                  <span className="font-normal text-[#34312C]/65">· {a.date}</span>
                </p>
                <p className="text-xs text-[#34312C]/85 mt-0.5">{a.body}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAnnouncements(
                      announcements.map((x) =>
                        x.id === a.id ? { ...x, active: !x.active } : x
                      )
                    )
                  }
                  className={`px-2.5 py-1 rounded-[4px] border text-[11px] font-semibold ${
                    a.active
                      ? 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/30'
                      : 'bg-[#F5F0E8] text-[#34312C] border-[#D5C6AE]'
                  }`}
                >
                  {a.active ? 'Yayında' : 'Pasif'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAnnouncements(announcements.filter((x) => x.id !== a.id))
                  }
                  className="p-1.5 text-[#B91C1C]/80 hover:bg-[#DC2626]/10 rounded-[4px]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

// ============================================================
// 2. KOLEKSİYONLAR (COLLECTIONS MANAGER)
// ============================================================

interface VendorCollectionsViewProps {
  store: ArtisanStore;
  products: Product[];
  onCreateCollection: (storeId: string, col: StoreCollectionItem) => void;
  onDeleteCollection: (storeId: string, colId: string, colName: string) => void;
}

export const VendorCollectionsView: React.FC<VendorCollectionsViewProps> = ({
  store,
  products,
  onCreateCollection,
  onDeleteCollection,
}) => {
  const [name, setName] = useState('');
  const [seasonLabel, setSeasonLabel] = useState('2026–2027 Seçkisi');
  const [description, setDescription] = useState('');
  const [story, setStory] = useState('');
  const [coverImage, setCoverImage] = useState(
    products[0]?.image || CURATED_CRAFT_MEDIA[0].src
  );
  const [selectedProdIds, setSelectedProdIds] = useState<string[]>(
    products.slice(0, 2).map((p) => p.id)
  );

  const list = store.storeCollections || [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateCollection(store.id, {
      id: `sc-${Date.now()}`,
      name: name.trim(),
      coverImage,
      description:
        description.trim() || `${store.storeName} kürasyonlu özel koleksiyon.`,
      story: story.trim() || store.story,
      productIds: selectedProdIds,
      seasonLabel: seasonLabel.trim() || undefined,
    });
    setName('');
    setDescription('');
    setStory('');
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#D5C6AE]">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
          Kürasyon ve Vitrin Grupları
        </p>
        <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
          Koleksiyonlar
        </h1>
        <p className="text-xs text-[#34312C]/80 mt-0.5">
          Ürünlerinizi tematik seriler halinde gruplayın; yeni eklediğiniz koleksiyonlar mağaza vitrininizde anında görünür.
        </p>
      </div>

      {/* Create New Collection */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4"
      >
        <h2 className="font-editorial text-lg font-semibold text-[#20201F]">
          Yeni Koleksiyon Oluştur
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Koleksiyon adı *"
            className="px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
          />
          <input
            type="text"
            value={seasonLabel}
            onChange={(e) => setSeasonLabel(e.target.value)}
            placeholder="Sezon / Seri etiketi"
            className="px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
          />
          <select
            value={coverImage}
            onChange={(e) => setCoverImage(e.target.value)}
            aria-label="Kapak görseli"
            className="px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
          >
            {products.map((p) => (
              <option key={p.id} value={p.image}>
                Kapak: {p.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Kısa koleksiyon açıklaması"
            className="px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
          />
          <input
            type="text"
            value={story}
            onChange={(e) => setStory(e.target.value)}
            placeholder="İlham hikâyesi"
            className="px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
          />
        </div>

        <div>
          <p className="text-xs font-semibold text-[#34312C] mb-2">
            Koleksiyona Dahil Ürünler ({selectedProdIds.length} seçili)
          </p>
          <div className="flex flex-wrap gap-2">
            {products.map((p) => {
              const checked = selectedProdIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setSelectedProdIds((prev) =>
                      checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                    )
                  }
                  className={`px-2.5 py-1 rounded-[6px] border text-xs transition-colors ${
                    checked
                      ? 'bg-[#20201F] text-[#F5F0E8] border-[#20201F]'
                      : 'bg-[#F5F0E8]/50 text-[#34312C] border-[#D5C6AE]'
                  }`}
                >
                  {p.title}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Koleksiyonu Yayınla</span>
          </button>
        </div>
      </form>

      {/* Active Collections Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((col) => (
          <div
            key={col.id}
            className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] overflow-hidden flex flex-col justify-between"
          >
            <div>
              <MediaFrame src={col.coverImage} alt={col.name} className="aspect-[16/9]" />
              <div className="p-4">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#A58B68] font-semibold">
                  <span>{col.seasonLabel || 'Atölye Koleksiyonu'}</span>
                  <span className="tabular-nums">{col.productIds.length} ürün</span>
                </div>
                <h3 className="font-editorial text-xl font-semibold text-[#20201F] mt-1">
                  {col.name}
                </h3>
                <p className="text-xs text-[#34312C]/85 mt-1.5 line-clamp-2">
                  {col.description}
                </p>
              </div>
            </div>
            <div className="px-4 py-3 border-t border-[#D5C6AE]/60 flex items-center justify-between">
              <span className="text-[11px] text-[#15803D] font-semibold">Vitrinde Aktif</span>
              <button
                type="button"
                onClick={() => onDeleteCollection(store.id, col.id, col.name)}
                className="text-xs font-semibold text-[#B91C1C] hover:underline"
              >
                Kaldır
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================
// 3. ATÖLYE HİKÂYEM (WORKSHOP STORY, GALLERY & VIDEOS)
// ============================================================

interface VendorStoryViewProps {
  store: ArtisanStore;
  onUpdateStore: (storeId: string, patch: Partial<ArtisanStore>) => void;
}

export const VendorStoryView: React.FC<VendorStoryViewProps> = ({
  store,
  onUpdateStore,
}) => {
  const [story, setStory] = useState(store.story);
  const [originStory, setOriginStory] = useState(store.originStory || '');
  const [manifesto, setManifesto] = useState(store.manifesto);
  const [quote, setQuote] = useState(store.quote);
  const [workshopImages, setWorkshopImages] = useState<string[]>(
    store.workshopImages
  );
  const [videoTitle, setVideoTitle] = useState(store.videoPreviewTitle);
  const [videoDuration, setVideoDuration] = useState(store.videoDuration);
  const [galleryPickerOpen, setGalleryPickerOpen] = useState(false);

  useEffect(() => {
    setStory(store.story);
    setOriginStory(store.originStory || '');
    setManifesto(store.manifesto);
    setQuote(store.quote);
    setWorkshopImages(store.workshopImages);
    setVideoTitle(store.videoPreviewTitle);
    setVideoDuration(store.videoDuration);
  }, [store.id]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStore(store.id, {
      story: story.trim(),
      originStory: originStory.trim() || undefined,
      manifesto: manifesto.trim(),
      quote: quote.trim(),
      workshopImages,
      videoPreviewTitle: videoTitle.trim(),
      videoDuration: videoDuration.trim(),
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#A58B68] font-semibold">
            Zanaat Anlatısı ve Üretim Şeffaflığı
          </p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F] mt-0.5">
            Atölye Hikâyem
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Ustalık yolculuğunuz, manifestonuz, atölye fotoğrafları ve yapım videoları mağaza vitrininizin “Hikâyem” ve “Atölyem” sekmelerini besler.
          </p>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C]"
        >
          <Check className="w-4 h-4" />
          <span>Hikâyeyi Güncelle</span>
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
              Usta ve Atölye Hikâyesi
            </label>
            <textarea
              rows={4}
              value={story}
              onChange={(e) => setStory(e.target.value)}
              className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
              Zanaata Başlangıç Hikâyesi
            </label>
            <textarea
              rows={3}
              value={originStory}
              onChange={(e) => setOriginStory(e.target.value)}
              className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
              Atölye Manifestosu
            </label>
            <input
              type="text"
              value={manifesto}
              onChange={(e) => setManifesto(e.target.value)}
              className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
              Editoryal Alıntı Sözü
            </label>
            <input
              type="text"
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
            />
          </div>
        </div>

        <div className="xl:col-span-5 space-y-5">
          {/* Workshop Photos */}
          <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg font-semibold text-[#20201F] flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#A58B68]" />
                <span>Atölye Fotoğrafları</span>
              </h2>
              <button
                type="button"
                onClick={() => setGalleryPickerOpen((p) => !p)}
                className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F]"
              >
                {galleryPickerOpen ? 'Kapat' : '+ Fotoğraf Ekle'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {workshopImages.map((src, idx) => (
                <div
                  key={`${src}-${idx}`}
                  className="relative rounded-[6px] overflow-hidden border border-[#D5C6AE]"
                >
                  <MediaFrame src={src} alt={`Atölye ${idx + 1}`} className="aspect-[4/3]" />
                  {workshopImages.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setWorkshopImages((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-[4px] bg-[#20201F]/80 text-[#F5F0E8] flex items-center justify-center"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {galleryPickerOpen && (
              <div className="p-2.5 rounded-[6px] bg-[#F5F0E8] border border-[#D5C6AE] grid grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                {CURATED_CRAFT_MEDIA.map((m) => (
                  <button
                    key={m.src}
                    type="button"
                    onClick={() => {
                      if (!workshopImages.includes(m.src)) {
                        setWorkshopImages((prev) => [...prev, m.src]);
                      }
                      setGalleryPickerOpen(false);
                    }}
                    className="rounded-[4px] overflow-hidden border border-[#D5C6AE] hover:border-[#20201F]"
                  >
                    <MediaFrame src={m.src} alt={m.label} className="aspect-square" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Production Video */}
          <div className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
            <h2 className="font-editorial text-lg font-semibold text-[#20201F] flex items-center gap-1.5">
              <Film className="w-4 h-4 text-[#A58B68]" />
              <span>Üretim Süreci Videosu</span>
            </h2>
            <div>
              <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
                Video Başlığı
              </label>
              <input
                type="text"
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#34312C] mb-1">
                Süre
              </label>
              <input
                type="text"
                value={videoDuration}
                onChange={(e) => setVideoDuration(e.target.value)}
                className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs tabular-nums"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};

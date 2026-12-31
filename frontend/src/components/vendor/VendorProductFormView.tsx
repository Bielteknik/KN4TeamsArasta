import React, { useState, useEffect } from 'react';
import {
  Check,
  Image as ImageIcon,
  Plus,
  X,
  Film,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Star,
} from 'lucide-react';
import { CATEGORIES } from '../../data/mallData';
import { CURATED_CRAFT_MEDIA } from '../../data/vendorDemoData';
import { API_BASE_URL, ArastaApiError } from '../../services/apiClient';
import { syncBackendProductImages, USE_BACKEND_CATALOG } from '../../services/catalogApi';
import { BackendMediaAssetDetailDto, BackendMediaAssetSummaryDto } from '../../services/mediaApi';
import { listVendorMediaApi, uploadVendorMediaDirectApi } from '../../services/vendorApi';
import { AdminUserSession } from '../../types/admin';
import {
  ArtisanStore,
  CategorySlug,
  Product,
  ProductionType,
} from '../../types/mall';
import { MediaFrame } from '../MediaFrame';
import { MediaPickerModal } from '../admin/shared/MediaPickerModal';

interface ProductImageDraft {
  src: string;
  altText: string;
  mediaAssetId?: string | null;
  isPrimary: boolean;
}

interface VendorProductFormViewProps {
  store: ArtisanStore;
  editingProduct: Product | null;
  adminSession?: AdminUserSession | null;
  onSaveProduct: (product: Product, isEdit: boolean) => void;
  onCancel: () => void;
}

const PRODUCTION_TYPES: ProductionType[] = [
  'Hazır ürün',
  'Sipariş üzerine üretim',
  'Kişiye özel üretim',
  'Toplu sipariş',
  'Ön sipariş',
];

export const VendorProductFormView: React.FC<VendorProductFormViewProps> = ({
  store,
  editingProduct,
  adminSession = null,
  onSaveProduct,
  onCancel,
}) => {
  const [title, setTitle] = useState(editingProduct?.title || '');
  const [description, setDescription] = useState(editingProduct?.description || '');
  const [categorySlug, setCategorySlug] = useState<CategorySlug>(
    editingProduct?.categorySlug || store.categorySlug
  );
  const [subCraft, setSubCraft] = useState(
    editingProduct?.subCraft || store.expertiseAreas?.[0] || 'El İşi'
  );
  const [price, setPrice] = useState<string>(
    editingProduct ? String(editingProduct.price) : '1250'
  );
  const [stock, setStock] = useState<string>(
    editingProduct?.stock !== undefined ? String(editingProduct.stock) : '10'
  );
  const [productionType, setProductionType] = useState<ProductionType>(
    editingProduct?.productionType || 'Sipariş üzerine üretim'
  );
  const [craftPrepTime, setCraftPrepTime] = useState(
    editingProduct?.craftPrepTime || '3–5 iş günü'
  );
  const [shippingTime, setShippingTime] = useState(
    editingProduct?.shippingTime || '1–2 iş günü kargo'
  );
  const [deliveryDays, setDeliveryDays] = useState<string>(
    editingProduct ? String(editingProduct.deliveryDays) : '5'
  );
  const [material, setMaterial] = useState(
    editingProduct?.material || 'Doğal el işçiliği malzeme'
  );
  const [dimensions, setDimensions] = useState(
    editingProduct?.dimensions || 'Standart atölye ölçüsü'
  );
  const [colors, setColors] = useState<string[]>(
    editingProduct?.availableColors || ['Doğal Keten', 'Krem']
  );
  const [newColor, setNewColor] = useState('');
  const [variants, setVariants] = useState<string[]>(
    editingProduct?.sizeOptions || editingProduct?.variants || ['Standart']
  );
  const [newVariant, setNewVariant] = useState('');
  const [isCustomizable, setIsCustomizable] = useState<boolean>(
    editingProduct?.isCustomizable ?? true
  );
  const [personalizationInfo, setPersonalizationInfo] = useState(
    editingProduct?.personalizationInfo ||
      'İsim, tarih ve renk tonu siparişe özel olarak işlenebilir.'
  );
  const [supportsBulkOrder, setSupportsBulkOrder] = useState<boolean>(
    editingProduct?.supportsBulkOrder ?? false
  );
  const [collectionName, setCollectionName] = useState(
    editingProduct?.collectionName || store.collections[0] || 'Atölye Seçkisi'
  );
  const [imageItems, setImageItems] = useState<ProductImageDraft[]>(() => {
    if (editingProduct) {
      const fromGallery = editingProduct.gallery ?? [];
      if (fromGallery.length > 0) {
        return fromGallery.map((g, idx) => ({
          src: g.src,
          altText: g.caption || editingProduct.title,
          mediaAssetId: g.mediaAssetId ?? null,
          isPrimary: idx === 0,
        }));
      }
      if (editingProduct.image) {
        return [
          {
            src: editingProduct.image,
            altText: editingProduct.title,
            mediaAssetId: null,
            isPrimary: true,
          },
        ];
      }
    }
    return USE_BACKEND_CATALOG
      ? []
      : [
          {
            src: CURATED_CRAFT_MEDIA[0].src,
            altText: CURATED_CRAFT_MEDIA[0].label,
            mediaAssetId: null,
            isPrimary: true,
          },
        ];
  });
  const selectedImages = imageItems.map((i) => i.src);
  const [imageSavingError, setImageSavingError] = useState<string | null>(null);
  const [backendMediaModalOpen, setBackendMediaModalOpen] = useState(false);
  const canUseCentralMediaPicker =
    USE_BACKEND_CATALOG && adminSession?.authMode === 'backend_jwt';
  const [vendorMediaItems, setVendorMediaItems] = useState<BackendMediaAssetSummaryDto[]>([]);
  const [vendorMediaUploading, setVendorMediaUploading] = useState(false);

  const loadVendorMediaForProduct = async () => {
    try {
      const res = await listVendorMediaApi(undefined, 1, 24);
      setVendorMediaItems(res.items);
    } catch {
      // Ignore silent list error; upload still surfaces explicit error
    }
  };

  const handleVendorDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVendorMediaUploading(true);
    setImageSavingError(null);
    try {
      const asset = await uploadVendorMediaDirectApi(
        file,
        title.trim() || file.name,
        title.trim() || 'Ürün görseli'
      );
      const url =
        asset.downloadUrl ||
        `${API_BASE_URL}/public/media/file?key=${encodeURIComponent(asset.storageKey)}`;
      setImageItems((prev) => [
        ...prev,
        {
          src: url,
          altText: asset.altText || asset.title || title || 'Ürün görseli',
          mediaAssetId: asset.id,
          isPrimary: prev.length === 0,
        },
      ]);
      await loadVendorMediaForProduct();
    } catch (err) {
      setImageSavingError(
        err instanceof ArastaApiError ? err.message : 'Ürün görseli yüklenemedi.'
      );
    } finally {
      setVendorMediaUploading(false);
    }
  };
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState(
    editingProduct?.videoUrl || 'Atölye yapım aşaması kısa videosu (01:20)'
  );
  const [listingStatus, setListingStatus] = useState<'Yayında' | 'Taslak'>(
    editingProduct?.listingStatus === 'Taslak' ? 'Taslak' : 'Yayında'
  );
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!editingProduct) {
      setCategorySlug(store.categorySlug);
      setCollectionName(store.collections[0] || 'Atölye Seçkisi');
      setSubCraft(store.expertiseAreas?.[0] || 'El İşi');
    }
  }, [store.id, editingProduct]);

  const handleToggleCuratedImage = (src: string) => {
    setImageItems((prev) => {
      if (prev.some((i) => i.src === src)) {
        return prev.length > 1 ? prev.filter((s) => s.src !== src) : prev;
      }
      return [
        ...prev,
        { src, altText: title || 'Ürün görseli', mediaAssetId: null, isPrimary: prev.length === 0 },
      ];
    });
  };

  const handleAddColor = () => {
    const val = newColor.trim();
    if (!val || colors.includes(val)) return;
    setColors((prev) => [...prev, val]);
    setNewColor('');
  };

  const handleAddVariant = () => {
    const val = newVariant.trim();
    if (!val || variants.includes(val)) return;
    setVariants((prev) => [...prev, val]);
    setNewVariant('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setImageSavingError(null);
    const numericPrice = Number(price);
    const numericStock = Math.max(0, Math.round(Number(stock) || 0));
    const numericDays = Math.max(1, Math.round(Number(deliveryDays) || 4));

    if (!title.trim()) {
      setFormError('Lütfen ürün adını girin.');
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setFormError('Lütfen geçerli bir satış fiyatı (₺) girin.');
      return;
    }
    if (selectedImages.length === 0) {
      setFormError('En az 1 ürün fotoğrafı seçmelisiniz.');
      return;
    }

    const catObj =
      CATEGORIES.find((c) => c.slug === categorySlug) || CATEGORIES[0];
    const isReady = productionType === 'Hazır ürün';
    const deliverySpeed =
      numericDays <= 3 ? 'fast' : numericDays <= 7 ? 'week' : 'custom';

    const builtProduct: Product = {
      ...(editingProduct || {}),
      id: editingProduct?.id || `prod-v-${Date.now()}`,
      title: title.trim(),
      storeId: store.id,
      storeName: store.storeName,
      artisanName: store.artisanName,
      artisanPortrait: store.profileImage,
      artisanCity: store.city,
      categorySlug,
      categoryLabel: catObj.name,
      subCraft: subCraft.trim() || 'El İşi',
      craftTags: Array.from(new Set([subCraft.trim() || 'El İşi', productionType])),
      collectionName: collectionName.trim() || store.collections[0] || 'Atölye Seçkisi',
      productionType,
      isReadyToShip: isReady,
      deliverySpeed,
      deliveryDays: numericDays,
      craftPrepTime: craftPrepTime.trim() || '3–5 iş günü',
      shippingTime: shippingTime.trim() || '1–2 iş günü kargo',
      productionTime: `${craftPrepTime.trim()} · ${shippingTime.trim()}`,
      material: material.trim() || 'Doğal malzeme',
      price: Math.round(numericPrice),
      dimensions: dimensions.trim() || 'Standart',
      sizeOptions: variants.length > 0 ? variants : undefined,
      variants: variants.length > 0 ? variants : undefined,
      edition:
        productionType === 'Ön sipariş'
          ? 'Ön Sipariş Edisyonu'
          : productionType === 'Toplu sipariş'
            ? 'Toplu Davet Serisi'
            : 'Atölye El Yapımı',
      personalizationInfo: isCustomizable
        ? personalizationInfo.trim() || 'Kişiselleştirme yapılabilir.'
        : 'Standart ölçü ve tasarımla gönderilir.',
      isCustomizable,
      supportsBulkOrder,
      availableColors: colors.length > 0 ? colors : ['Doğal'],
      careInfo:
        editingProduct?.careInfo ||
        'Doğal dokusunu korumak için nazik temizlik önerilir.',
      image: imageItems[0]?.src || '',
      gallery: imageItems.map((item, idx) => ({
        src: item.src,
        caption: item.altText || title.trim(),
        type: item.isPrimary || idx === 0 ? 'Ana Görünüm' : idx === 1 ? 'Detay' : 'Atölye',
        mediaAssetId: item.mediaAssetId ?? null,
      })),
      description:
        description.trim() ||
        `${store.storeName} atölyesinde ${store.artisanName} tarafından elde üretilen özgün tasarım.`,
      productionNote:
        editingProduct?.productionNote ||
        `${craftPrepTime.trim()} hazırlık süresi ile atölyeden doğrudan gönderilir.`,
      makerStory: editingProduct?.makerStory || store.story,
      stock: numericStock,
      videoUrl: videoUrl.trim() || undefined,
      listingStatus: numericStock === 0 ? 'Tükendi' : listingStatus,
      isNew: !editingProduct ? true : editingProduct.isNew,
    };

    if (canUseCentralMediaPicker && editingProduct?.id) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        editingProduct.id
      );
      if (isUuid) {
        try {
          await syncBackendProductImages(
            editingProduct.id,
            imageItems.map((item, idx) => ({
              mediaAssetId: item.mediaAssetId ?? null,
              url: item.src,
              altText: item.altText || builtProduct.title,
              imageType: item.isPrimary ? 'Ana Görünüm' : idx === 1 ? 'Detay' : 'Atölye',
              displayOrder: idx,
              isPrimary: item.isPrimary,
            }))
          );
        } catch (err) {
          setImageSavingError(
            err instanceof ArastaApiError
              ? err.message
              : 'Ürün görselleri backend ile senkronize edilemedi.'
          );
          return;
        }
      }
    }

    onSaveProduct(builtProduct, Boolean(editingProduct));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#D5C6AE]">
        <div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#A58B68] hover:text-[#20201F] mb-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ürünlerime Dön</span>
          </button>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#20201F]">
            {editingProduct ? 'Ürünü Düzenle' : 'Yeni Ürün Ekle'}
          </h1>
          <p className="text-xs text-[#34312C]/80 mt-0.5">
            Kaydettiğiniz ürün {store.storeName} mağaza vitrinine ve ARASTA çarşısına anında yansır.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={listingStatus}
            onChange={(e) =>
              setListingStatus(e.target.value as 'Yayında' | 'Taslak')
            }
            aria-label="Yayın durumu"
            className="px-3 py-2 rounded-[6px] bg-[#FFFDF9] border border-[#D5C6AE] text-xs font-semibold text-[#20201F]"
          >
            <option value="Yayında">Durum: Yayında</option>
            <option value="Taslak">Durum: Taslak</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[6px] bg-[#20201F] text-[#F5F0E8] text-xs font-semibold hover:bg-[#34312C]"
          >
            <Check className="w-4 h-4" />
            <span>{editingProduct ? 'Değişiklikleri Kaydet' : 'Ürünü Yayınla'}</span>
          </button>
        </div>
      </div>

      {formError && (
        <div className="p-3 rounded-[6px] bg-[#DC2626]/10 border border-[#DC2626]/30 text-xs font-semibold text-[#B91C1C]">
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Core Details, Specs, Variants & Personalization */}
        <div className="xl:col-span-8 space-y-5">
          {/* Basic Info */}
          <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
            <h2 className="font-editorial text-lg font-semibold text-[#20201F] pb-2 border-b border-[#D5C6AE]/70">
              Temel Ürün Bilgileri
            </h2>

            <div>
              <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                Ürün Adı *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: El İşlemesi Kır Çiçeği Keten Masa Örtüsü"
                className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-sm text-[#20201F] focus:outline-none focus:border-[#A58B68]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                Ürün Açıklaması
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Üretim tekniği, dokusu, kullanım alanları ve el emeği ayrıntılarını anlatın..."
                className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F] focus:outline-none focus:border-[#A58B68]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Kategori
                </label>
                <select
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value as CategorySlug)}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Alt Kategori / Zanaat Dalı
                </label>
                <input
                  type="text"
                  value={subCraft}
                  onChange={(e) => setSubCraft(e.target.value)}
                  placeholder="Örn: İğne oyası, Amigurumi, Masif Ahşap"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Mağaza Koleksiyonu
                </label>
                <select
                  value={collectionName}
                  onChange={(e) => setCollectionName(e.target.value)}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                >
                  {store.collections.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Price, Stock & Production Settings */}
          <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
            <h2 className="font-editorial text-lg font-semibold text-[#20201F] pb-2 border-b border-[#D5C6AE]/70">
              Fiyat, Stok ve Üretim Planlaması
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Satış Fiyatı (₺) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-sm tabular-nums font-semibold text-[#20201F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Stok / Aylık Kontenjan
                </label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-sm tabular-nums text-[#20201F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Üretim Türü
                </label>
                <select
                  value={productionType}
                  onChange={(e) =>
                    setProductionType(e.target.value as ProductionType)
                  }
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs font-medium text-[#20201F]"
                >
                  {PRODUCTION_TYPES.map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Üretim Süresi
                </label>
                <input
                  type="text"
                  value={craftPrepTime}
                  onChange={(e) => setCraftPrepTime(e.target.value)}
                  placeholder="Örn: 3–5 iş günü"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Kargo Hazırlık Süresi
                </label>
                <input
                  type="text"
                  value={shippingTime}
                  onChange={(e) => setShippingTime(e.target.value)}
                  placeholder="Örn: 1–2 iş günü kargo"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Tahmini Teslim (Gün)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={deliveryDays}
                  onChange={(e) => setDeliveryDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs tabular-nums text-[#20201F]"
                />
              </div>
            </div>
          </section>

          {/* Material, Dimensions, Colors, Variants & Customizations */}
          <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
            <h2 className="font-editorial text-lg font-semibold text-[#20201F] pb-2 border-b border-[#D5C6AE]/70">
              Malzeme, Ölçüler, Varyantlar ve Kişiselleştirme
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Malzeme
                </label>
                <input
                  type="text"
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  placeholder="Örn: %100 Organik Keten & İpek İplik"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Ölçüler
                </label>
                <input
                  type="text"
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  placeholder="Örn: 45 × 160 cm"
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                />
              </div>
            </div>

            {/* Color Options */}
            <div>
              <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                Renk Seçenekleri
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {colors.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#F5F0E8] border border-[#D5C6AE] text-xs text-[#20201F]"
                  >
                    <span>{c}</span>
                    <button
                      type="button"
                      onClick={() => setColors((prev) => prev.filter((x) => x !== c))}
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
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddColor();
                    }
                  }}
                  placeholder="Renk ekle (örn: Adaçayı Yeşili)"
                  className="flex-1 px-3 py-1.5 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                />
                <button
                  type="button"
                  onClick={handleAddColor}
                  className="px-3 py-1.5 rounded-[6px] border border-[#20201F] text-xs font-semibold text-[#20201F]"
                >
                  Ekle
                </button>
              </div>
            </div>

            {/* Size / Variant Options */}
            <div>
              <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                Beden ve Varyant Seçenekleri
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {variants.map((v) => (
                  <span
                    key={v}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#F5F0E8] border border-[#D5C6AE] text-xs text-[#20201F]"
                  >
                    <span>{v}</span>
                    <button
                      type="button"
                      onClick={() => setVariants((prev) => prev.filter((x) => x !== v))}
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
                  value={newVariant}
                  onChange={(e) => setNewVariant(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddVariant();
                    }
                  }}
                  placeholder="Beden / ölçü / paket varyantı ekle"
                  className="flex-1 px-3 py-1.5 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                />
                <button
                  type="button"
                  onClick={handleAddVariant}
                  className="px-3 py-1.5 rounded-[6px] border border-[#20201F] text-xs font-semibold text-[#20201F]"
                >
                  Ekle
                </button>
              </div>
            </div>

            {/* Toggles: Personalization & Bulk Orders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <label className="flex items-start gap-2.5 p-3 rounded-[6px] border border-[#D5C6AE] bg-[#F5F0E8]/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCustomizable}
                  onChange={(e) => setIsCustomizable(e.target.checked)}
                  className="mt-0.5 accent-[#20201F]"
                />
                <div>
                  <span className="text-xs font-semibold text-[#20201F] block">
                    Kişiselleştirme Seçeneği Aktif
                  </span>
                  <span className="text-[11px] text-[#34312C]/75">
                    Müşteriler isim, tarih ve özel not ekleyebilir.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-[6px] border border-[#D5C6AE] bg-[#F5F0E8]/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={supportsBulkOrder}
                  onChange={(e) => setSupportsBulkOrder(e.target.checked)}
                  className="mt-0.5 accent-[#20201F]"
                />
                <div>
                  <span className="text-xs font-semibold text-[#20201F] block">
                    Toplu Sipariş ve Teklif Kabul Et
                  </span>
                  <span className="text-[11px] text-[#34312C]/75">
                    Düğün, nişan, mevlid ve kurumsal toplu talep açılır.
                  </span>
                </div>
              </label>
            </div>

            {isCustomizable && (
              <div>
                <label className="block text-xs font-semibold text-[#34312C] mb-1.5">
                  Kişiselleştirme Yönergesi
                </label>
                <input
                  type="text"
                  value={personalizationInfo}
                  onChange={(e) => setPersonalizationInfo(e.target.value)}
                  className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
                />
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Cols: Photos & Product Video */}
        <div className="xl:col-span-4 space-y-5">
          <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#D5C6AE]/70 pb-2">
              <h2 className="font-editorial text-lg font-semibold text-[#20201F] flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#A58B68]" />
                <span>Ürün Fotoğrafları</span>
              </h2>
              {canUseCentralMediaPicker ? (
                <button
                  type="button"
                  onClick={() => setBackendMediaModalOpen(true)}
                  className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F]"
                >
                  Medya Kütüphanesinden Seç
                </button>
              ) : USE_BACKEND_CATALOG ? (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F] cursor-pointer">
                    <span>{vendorMediaUploading ? 'Yükleniyor...' : 'Görsel Yükle'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => void handleVendorDirectUpload(e)}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !mediaPickerOpen;
                      setMediaPickerOpen(next);
                      if (next) void loadVendorMediaForProduct();
                    }}
                    className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F]"
                  >
                    {mediaPickerOpen ? 'Medyamı Kapat' : 'Medyamdan Seç'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setMediaPickerOpen((p) => !p)}
                  className="text-xs font-semibold text-[#A58B68] hover:text-[#20201F]"
                >
                  {mediaPickerOpen ? 'Kütüphaneyi Kapat' : 'Atölye Galerisinden Seç'}
                </button>
              )}
            </div>

            {imageSavingError && (
              <div className="p-2.5 rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] text-xs text-[#991B1B]">
                {imageSavingError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {imageItems.map((item, idx) => (
                <div
                  key={`${item.src}-${idx}`}
                  className="rounded-[6px] overflow-hidden border border-[#D5C6AE] bg-[#F5F0E8]/40 p-2 space-y-2"
                >
                  <div className="relative rounded-[6px] overflow-hidden">
                    <MediaFrame
                      src={item.src}
                      alt={item.altText || `Görsel ${idx + 1}`}
                      className="aspect-[4/3]"
                    />
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-[4px] bg-[#20201F]/80 text-[#F5F0E8] text-[10px] font-semibold">
                      {item.isPrimary ? 'Kapak' : `#${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setImageItems((prev) => {
                          const next = prev.filter((_, i) => i !== idx);
                          if (next.length > 0 && !next.some((x) => x.isPrimary)) {
                            next[0] = { ...next[0], isPrimary: true };
                          }
                          return next;
                        })
                      }
                      aria-label="Görseli kaldır"
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-[4px] bg-[#20201F]/80 text-[#F5F0E8] flex items-center justify-center hover:bg-[#B91C1C]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={item.altText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setImageItems((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, altText: val } : x))
                      );
                    }}
                    placeholder="Alternatif metin (alt text)..."
                    className="w-full px-2 py-1 rounded-[4px] border border-[#D5C6AE] bg-[#FFFDF9] text-[11px] text-[#20201F]"
                  />
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      disabled={item.isPrimary}
                      onClick={() =>
                        setImageItems((prev) =>
                          prev.map((x, i) => ({ ...x, isPrimary: i === idx }))
                        )
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] border border-[#D5C6AE] text-[10px] font-semibold disabled:opacity-50"
                    >
                      <Star className="w-3 h-3" />
                      <span>{item.isPrimary ? 'Kapak Görseli' : 'Kapak Yap'}</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label="Yukarı taşı"
                        onClick={() =>
                          setImageItems((prev) => {
                            if (idx === 0) return prev;
                            const copy = [...prev];
                            [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                            return copy;
                          })
                        }
                        className="p-1 rounded-[4px] border border-[#D5C6AE] disabled:opacity-40"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === imageItems.length - 1}
                        aria-label="Aşağı taşı"
                        onClick={() =>
                          setImageItems((prev) => {
                            if (idx >= prev.length - 1) return prev;
                            const copy = [...prev];
                            [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                            return copy;
                          })
                        }
                        className="p-1 rounded-[4px] border border-[#D5C6AE] disabled:opacity-40"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {canUseCentralMediaPicker && adminSession && (
              <MediaPickerModal
                open={backendMediaModalOpen}
                session={adminSession}
                multiple
                initialSelectedIds={imageItems
                  .map((i) => i.mediaAssetId)
                  .filter((id): id is string => Boolean(id))}
                title="Ürün Görselleri Seç"
                onClose={() => setBackendMediaModalOpen(false)}
                onSelect={(asset: BackendMediaAssetDetailDto) => {
                  const url =
                    asset.downloadUrl ||
                    `${API_BASE_URL}/public/media/file?key=${encodeURIComponent(asset.storageKey)}`;
                  setImageItems((prev) => [
                    ...prev,
                    {
                      src: url,
                      altText: asset.altText || asset.title || title,
                      mediaAssetId: asset.id,
                      isPrimary: prev.length === 0,
                    },
                  ]);
                }}
                onSelectMultiple={(assets: BackendMediaAssetDetailDto[]) => {
                  setImageItems((prev) => {
                    const existingIds = new Set(prev.map((p) => p.mediaAssetId).filter(Boolean));
                    const additions = assets
                      .filter((a) => !existingIds.has(a.id))
                      .map((a, idx) => ({
                        src:
                          a.downloadUrl ||
                          `${API_BASE_URL}/public/media/file?key=${encodeURIComponent(a.storageKey)}`,
                        altText: a.altText || a.title || title,
                        mediaAssetId: a.id,
                        isPrimary: prev.length === 0 && idx === 0,
                      }));
                    return [...prev, ...additions];
                  });
                }}
              />
            )}

            {mediaPickerOpen && USE_BACKEND_CATALOG && !canUseCentralMediaPicker && (
              <div className="p-3 rounded-[6px] bg-[#F5F0E8] border border-[#D5C6AE] max-h-56 overflow-y-auto space-y-2">
                <p className="text-[11px] font-semibold text-[#34312C]">
                  Üretici Medya Arşivi (Tıklayarak ekleyin)
                </p>
                {vendorMediaItems.length === 0 ? (
                  <p className="text-[11px] text-[#6B6257]">Henüz yüklenmiş görseliniz bulunmuyor.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {vendorMediaItems.map((m) => {
                      const url = `${API_BASE_URL}/public/media/file?key=${encodeURIComponent(m.storageKey)}`;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setImageItems((prev) => [
                              ...prev,
                              {
                                src: url,
                                altText: m.altText || m.title || title || 'Ürün görseli',
                                mediaAssetId: m.id,
                                isPrimary: prev.length === 0,
                              },
                            ])
                          }
                          className="rounded-[6px] overflow-hidden border border-[#D5C6AE] text-left hover:border-[#20201F]"
                        >
                          <img src={url} alt={m.altText || m.title} className="w-full aspect-square object-cover" />
                          <span className="block text-[9px] px-1 py-0.5 bg-[#FFFDF9] truncate text-[#20201F]">
                            {m.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {mediaPickerOpen && !USE_BACKEND_CATALOG && (
              <div className="p-3 rounded-[6px] bg-[#F5F0E8] border border-[#D5C6AE] max-h-56 overflow-y-auto space-y-2">
                <p className="text-[11px] font-semibold text-[#34312C]">
                  ARASTA Zanaat Fotoğraf Arşivi (Tıklayarak ekleyin)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {CURATED_CRAFT_MEDIA.map((media) => {
                    const active = selectedImages.includes(media.src);
                    return (
                      <button
                        key={media.src}
                        type="button"
                        onClick={() => handleToggleCuratedImage(media.src)}
                        className={`relative rounded-[6px] overflow-hidden border text-left ${
                          active ? 'border-[#20201F] ring-2 ring-[#A58B68]' : 'border-[#D5C6AE]'
                        }`}
                      >
                        <MediaFrame
                          src={media.src}
                          alt={media.label}
                          className="aspect-square"
                        />
                        <span className="block text-[9px] px-1 py-0.5 bg-[#FFFDF9] truncate text-[#20201F]">
                          {media.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={customImageUrl}
                onChange={(e) => setCustomImageUrl(e.target.value)}
                placeholder="Veya görsel bağlantısı ekle..."
                className="flex-1 px-2.5 py-1.5 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
              />
              <button
                type="button"
                onClick={() => {
                  const u = customImageUrl.trim();
                  if (!u) return;
                  setImageItems((prev) => [
                    ...prev,
                    { src: u, altText: title || 'Ürün görseli', mediaAssetId: null, isPrimary: prev.length === 0 },
                  ]);
                  setCustomImageUrl('');
                }}
                className="px-2.5 py-1.5 rounded-[6px] border border-[#20201F] text-xs font-semibold text-[#20201F]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          <section className="rounded-[8px] bg-[#FFFDF9] border border-[#D5C6AE] p-5 space-y-3">
            <h2 className="font-editorial text-lg font-semibold text-[#20201F] flex items-center gap-1.5 pb-2 border-b border-[#D5C6AE]/70">
              <Film className="w-4 h-4 text-[#A58B68]" />
              <span>Ürün Videosu</span>
            </h2>
            <input
              type="text"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="Video başlığı veya bağlantı (opsiyonel)"
              className="w-full px-3 py-2 rounded-[6px] bg-[#F5F0E8]/40 border border-[#D5C6AE] text-xs text-[#20201F]"
            />
            <p className="text-[11px] text-[#34312C]/75">
              El işçiliği detaylarını ve dokusunu gösteren 15–60 saniyelik atölye videoları dönüşümü artırır.
            </p>
          </section>
        </div>
      </div>
    </form>
  );
};

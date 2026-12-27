import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  Heart,
  ShoppingBag,
  Play,
  Film,
  Check,
  Clock,
  ArrowUpRight,
  Minus,
  Plus,
} from 'lucide-react';
import {
  ArtisanStore,
  CustomOrderDetails,
  Product,
} from '../types/mall';
import { MediaFrame } from './MediaFrame';
import { ProductCard } from './ProductCard';

/* 1. USTA MAĞAZASI VİTRİN MODALI */
interface StorefrontModalProps {
  store: ArtisanStore | null;
  products: Product[];
  favoriteIds: string[];
  onClose: () => void;
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
}

export const StorefrontModal: React.FC<StorefrontModalProps> = ({
  store,
  products,
  favoriteIds,
  onClose,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
}) => {
  const [activeCollection, setActiveCollection] = useState<string>('all');
  const [playingVideo, setPlayingVideo] = useState(false);

  if (!store) return null;

  const storeProducts = products.filter((p) => p.storeId === store.id);
  const filteredStoreProducts =
    activeCollection === 'all'
      ? storeProducts
      : storeProducts.filter((p) => p.collectionName === activeCollection);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${store.storeName} Mağaza Vitrini`}
    >
      <div className="w-full max-w-5xl bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-[8px] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[var(--theme-border)] flex items-center justify-between shrink-0">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--theme-accent)] font-semibold">
              Bağımsız Üretici Mağazası
            </p>
            <h2 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
              {store.storeName}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setPlayingVideo(false);
              onClose();
            }}
            aria-label="Mağaza vitrinini kapat"
            className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          <div className="relative h-56 sm:h-72">
            <MediaFrame
              src={store.coverImage}
              alt={`${store.storeName} kapak görseli`}
              className="w-full h-full"
            />
            <div className="absolute inset-0 bg-[var(--theme-scrim)]" />
            <div className="absolute bottom-5 left-6 right-6 text-white">
              <p className="text-xs uppercase tracking-[0.14em] text-white/85">
                {store.city} · {store.yearsOfCraft} Yıllık Üretim Geleneği
              </p>
              <p className="font-editorial text-3xl sm:text-4xl font-medium mt-1">
                {store.storeName}
              </p>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-4 flex items-start gap-4">
                <MediaFrame
                  src={store.profileImage}
                  alt={store.artisanName}
                  className="w-24 h-28 rounded-[8px] border border-[var(--theme-border)] shrink-0"
                />
                <div>
                  <h3 className="font-editorial text-2xl font-semibold text-[var(--theme-text)]">
                    {store.artisanName}
                  </h3>
                  <p className="text-xs text-[var(--theme-accent)] font-semibold mt-0.5">
                    {store.title}
                  </p>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-2 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <span>{store.city}</span>
                  </p>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4">
                <p className="font-editorial-italic text-xl sm:text-2xl text-[var(--theme-text)] leading-snug">
                  “{store.manifesto}”
                </p>
                <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                  {store.story}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 border-t border-[var(--theme-border)]">
              <div className="lg:col-span-7">
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-3">
                  Atölyeden Kareler
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {store.workshopImages.map((img, i) => (
                    <MediaFrame
                      key={i}
                      src={img}
                      alt={`${store.storeName} atölye ${i + 1}`}
                      className="aspect-[4/3] rounded-[8px] border border-[var(--theme-border)]"
                    />
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5">
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-3">
                  Üretim Videosu ve Süreci
                </p>
                <div className="rounded-[8px] border border-[var(--theme-on-primary-border)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[var(--theme-on-primary-muted)] inline-flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-[var(--theme-on-primary-accent)]" />
                        <span className="tabular-nums">{store.videoDuration}</span>
                      </p>
                      <h4 className="font-editorial text-xl font-medium mt-1">
                        {store.videoPreviewTitle}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPlayingVideo((p) => !p)}
                      className="w-10 h-10 rounded-[8px] bg-[var(--theme-on-primary)] text-[var(--theme-primary)] flex items-center justify-center hover:bg-[var(--theme-surface-muted)] shrink-0"
                      aria-label="Üretim filmi adımlarını oynat"
                    >
                      <Play className="w-4 h-4 fill-current" />
                    </button>
                  </div>

                  <ul className="mt-4 pt-3 border-t border-[var(--theme-on-primary-border)] space-y-2 text-xs text-[var(--theme-on-primary-muted)]">
                    {store.videoSteps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="tabular-nums text-[var(--theme-on-primary-accent)] font-semibold">
                          0{idx + 1}.
                        </span>
                        <span className={playingVideo && idx === 0 ? 'text-[var(--theme-on-primary)] font-semibold' : ''}>
                          {step}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-[var(--theme-border)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--theme-text)]">
                  Mağaza Ürünleri ve Koleksiyonları
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveCollection('all')}
                    className={`px-3 py-1.5 rounded-[8px] text-xs font-medium ${
                      activeCollection === 'all'
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'border border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                    }`}
                  >
                    Tümü ({storeProducts.length})
                  </button>
                  {store.collections.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setActiveCollection(col)}
                      className={`px-3 py-1.5 rounded-[8px] text-xs font-medium ${
                        activeCollection === col
                          ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'border border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                      }`}
                    >
                      {col}
                    </button>
                  ))}
                </div>
              </div>

              {filteredStoreProducts.length === 0 ? (
                <p className="text-sm text-[var(--theme-text-muted)] py-6">
                  Bu alt koleksiyondaki ürünler şu an atölyede hazırlanıyor.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredStoreProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      isFavorite={favoriteIds.includes(product.id)}
                      onToggleFavorite={onToggleFavorite}
                      onAddToCart={onAddToCart}
                      onSelectProduct={onSelectProduct}
                      onOpenStore={() => {}}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 2. ÜRÜN DETAYI + TOPLU VE KİŞİYE ÖZEL SİPARİŞ MODALI */
interface ProductDetailModalProps {
  product: Product | null;
  isFavorite: boolean;
  onClose: () => void;
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (
    product: Product,
    customNote?: string,
    quantity?: number,
    orderDetails?: CustomOrderDetails
  ) => void;
  onOpenStore: (storeId: string) => void;
}

const COLOR_SWATCHES: Record<string, string> = {
  'Doğal Keten': '#D5C6AE',
  'Krem İpek': '#F5F0E8',
  'Toz Gül': '#C9A89B',
  'Adaçayı Yeşili': '#8B9A82',
  'Altın Kurdele': '#C5A059',
};

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isFavorite,
  onClose,
  onToggleFavorite,
  onAddToCart,
  onOpenStore,
}) => {
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [requestSent, setRequestSent] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [bulkPackQty, setBulkPackQty] = useState(50);
  const [customName, setCustomName] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [requestedDeliveryDate, setRequestedDeliveryDate] = useState('');
  const [specialNote, setSpecialNote] = useState('');

  useEffect(() => {
    if (product) {
      setQuantity(1);
      setBulkPackQty(50);
      setCustomName('');
      setEventDate('');
      setSelectedColor(product.availableColors?.[0] || 'Doğal Keten');
      setRequestedDeliveryDate('');
      setSpecialNote('');
      setAddedFeedback(false);
      setRequestSent(false);
    }
  }, [product]);

  if (!product) return null;

  const isSpecialOrderCapable = Boolean(
    product.isCustomizable ||
      product.supportsBulkOrder ||
      product.categorySlug === 'dugun-nisan-ve-ozel-gunler'
  );

  const buildOrderDetails = (): CustomOrderDetails | undefined => {
    if (!isSpecialOrderCapable) return undefined;
    return {
      customName: customName.trim() || undefined,
      eventDate: eventDate || undefined,
      selectedColor: selectedColor || undefined,
      requestedDeliveryDate: requestedDeliveryDate || undefined,
      bulkPackQty: product.supportsBulkOrder ? bulkPackQty : undefined,
      specialNote: specialNote.trim() || undefined,
    };
  };

  const handleAdd = () => {
    const summaryParts: string[] = [];
    if (product.supportsBulkOrder) summaryParts.push(`${bulkPackQty} adetlik özel paket`);
    if (selectedColor) summaryParts.push(`Renk: ${selectedColor}`);
    if (customName.trim()) summaryParts.push(`İsim: ${customName.trim()}`);
    if (eventDate) summaryParts.push(`Tarih: ${eventDate}`);
    if (requestedDeliveryDate) summaryParts.push(`Teslim: ${requestedDeliveryDate}`);
    if (specialNote.trim()) summaryParts.push(specialNote.trim());

    onAddToCart(
      product,
      summaryParts.length > 0 ? summaryParts.join(' · ') : undefined,
      quantity,
      buildOrderDetails()
    );
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleCustomInquiry = () => {
    setRequestSent(true);
    setTimeout(() => setRequestSent(false), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
    >
      <div className="w-full max-w-5xl bg-[var(--theme-background)] border border-[var(--theme-border)] rounded-[8px] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="grid grid-cols-1 md:grid-cols-12 overflow-y-auto">
          {/* Left Visual & Maker Story */}
          <div className="md:col-span-5 flex flex-col border-b md:border-b-0 md:border-r border-[var(--theme-border)]">
            <div className="aspect-[4/3] w-full">
              <MediaFrame
                src={product.image}
                alt={product.title}
                className="w-full h-full"
              />
            </div>

            <div className="p-5 sm:p-6 bg-[var(--theme-surface-muted)] flex-1 flex flex-col justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-3">
                  Üreticinin Hikâyesi
                </p>
                <div className="flex items-center gap-3 mb-3">
                  <MediaFrame
                    src={product.artisanPortrait}
                    alt={product.artisanName}
                    className="w-12 h-12 rounded-[8px] border border-[var(--theme-border)] shrink-0"
                  />
                  <div>
                    <h4 className="font-editorial text-lg font-semibold text-[var(--theme-text)]">
                      {product.artisanName}
                    </h4>
                    <p className="text-xs text-[var(--theme-text-muted)]">
                      {product.storeName} · {product.artisanCity}
                    </p>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] leading-relaxed">
                  “{product.makerStory}”
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenStore(product.storeId);
                }}
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--theme-text)] hover:text-[var(--theme-accent)] underline underline-offset-4 self-start"
              >
                <span>Üreticinin Mağazasını Ziyaret Et</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right Specs + Bulk & Custom Order Controls */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.12em] text-[var(--theme-accent)] font-semibold">
                    {product.categoryLabel} · {product.subCraft}
                  </p>
                  <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--theme-text)] mt-1">
                    {product.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Ürün detayını kapat"
                  className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)] shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-4 mt-3">
                <p className="tabular-nums font-editorial text-3xl font-semibold text-[var(--theme-text)]">
                  {(product.price * quantity).toLocaleString('tr-TR')} ₺
                </p>
                <span className="text-xs font-semibold text-[var(--theme-accent)]">
                  {product.productionType}
                </span>
              </div>

              <p className="text-sm text-[var(--theme-text-muted)] mt-3 leading-relaxed">
                {product.description}
              </p>

              {/* Specs */}
              <dl className="mt-4 pt-4 border-t border-[var(--theme-border)] grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--theme-text-muted)]">Üretim Türü</dt>
                  <dd className="font-semibold text-[var(--theme-text)]">{product.productionType}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--theme-text-muted)]">Ölçü</dt>
                  <dd className="font-medium text-[var(--theme-text)] tabular-nums">{product.dimensions}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--theme-text-muted)]">Üretim Süresi</dt>
                  <dd className="font-semibold text-[var(--theme-text)] tabular-nums">{product.craftPrepTime}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--theme-text-muted)]">Kargo Süresi</dt>
                  <dd className="font-semibold text-[var(--theme-text)] tabular-nums">{product.shippingTime}</dd>
                </div>
                <div className="sm:col-span-2 flex justify-between gap-2">
                  <dt className="text-[var(--theme-text-muted)] shrink-0">Malzeme</dt>
                  <dd className="font-medium text-[var(--theme-text)] text-right">{product.material}</dd>
                </div>
                <div className="sm:col-span-2 flex justify-between gap-2">
                  <dt className="text-[var(--theme-text-muted)] shrink-0">Bakım</dt>
                  <dd className="font-medium text-[var(--theme-text-muted)] text-right">{product.careInfo}</dd>
                </div>
              </dl>

              {/* TOPLU VE KİŞİYE ÖZEL SİPARİŞ ALANI */}
              <div className="mt-5 p-4 sm:p-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs uppercase tracking-[0.12em] text-[var(--theme-text)] font-semibold">
                    {product.supportsBulkOrder
                      ? 'Toplu & Kişiye Özel Sipariş Seçenekleri'
                      : 'Sipariş & Kişiselleştirme Seçenekleri'}
                  </p>
                  <span className="text-[11px] text-[var(--theme-accent)]">
                    {product.personalizationInfo}
                  </span>
                </div>

                {/* Adet / Toplu Paket Seçimi */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                      {product.supportsBulkOrder ? 'Toplu Adet Seçimi' : 'Adet Seçimi'}
                    </label>
                    {product.supportsBulkOrder ? (
                      <div className="flex flex-wrap gap-1.5">
                        {[25, 50, 100, 150, 250].map((qty) => (
                          <button
                            key={qty}
                            type="button"
                            onClick={() => setBulkPackQty(qty)}
                            className={`tabular-nums px-3 py-1.5 rounded-[8px] text-xs font-semibold border transition-colors ${
                              bulkPackQty === qty
                                ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                                : 'bg-[var(--theme-surface)] border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:border-[var(--theme-accent)]'
                            }`}
                          >
                            {qty} Adet
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="inline-flex items-center border border-[var(--theme-border)] rounded-[8px] bg-[var(--theme-surface)]">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          aria-label="Adedi azalt"
                          className="w-9 h-9 flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="tabular-nums px-3 text-sm font-semibold text-[var(--theme-text)]">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => q + 1)}
                          aria-label="Adedi artır"
                          className="w-9 h-9 flex items-center justify-center text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Renk Seçimi */}
                  {product.availableColors && product.availableColors.length > 0 && (
                    <div>
                      <label className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                        Renk Seçimi ({selectedColor})
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {product.availableColors.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => setSelectedColor(color)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-xs border transition-colors ${
                              selectedColor === color
                                ? 'border-[var(--theme-primary)] bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                                : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text-muted)]'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-[var(--theme-border)] shrink-0"
                              style={{ backgroundColor: COLOR_SWATCHES[color] || '#D5C6AE' }}
                              aria-hidden="true"
                            />
                            <span>{color}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {isSpecialOrderCapable && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1">
                        İsim / Baş Harf
                      </label>
                      <input
                        type="text"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="Örn: Zeynep & Can"
                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1">
                        Özel Gün Tarihi
                      </label>
                      <input
                        type="text"
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        placeholder="Örn: 18.05.2027"
                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1">
                        İstenen Teslim Tarihi
                      </label>
                      <input
                        type="date"
                        value={requestedDeliveryDate}
                        onChange={(e) => setRequestedDeliveryDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1">
                        Üreticiye Özel Sipariş Notu
                      </label>
                      <textarea
                        rows={2}
                        value={specialNote}
                        onChange={(e) => setSpecialNote(e.target.value)}
                        placeholder="Kurdele tonu, ambalaj kartı yazısı veya özel ölçü talebinizi yazabilirsiniz..."
                        className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-accent)]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--theme-border)] flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 min-w-[180px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
              >
                {addedFeedback ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Sepete Eklendi</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>Sepete Ekle</span>
                  </>
                )}
              </button>

              {isSpecialOrderCapable && (
                <button
                  type="button"
                  onClick={handleCustomInquiry}
                  className="px-4 py-3 rounded-[8px] border border-[var(--theme-accent)] text-xs sm:text-sm font-semibold text-[var(--theme-accent)] hover:bg-[var(--theme-surface-muted)] transition-colors whitespace-nowrap"
                >
                  {requestSent
                    ? 'Talebiniz Üreticiye İletildi'
                    : 'Üreticiye Özel Talep Gönder'}
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleFavorite(product)}
                aria-label="Favorilere ekle veya çıkar"
                className={`w-11 h-11 rounded-[8px] border flex items-center justify-center transition-colors shrink-0 ${
                  isFavorite
                    ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                    : 'border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                }`}
              >
                <Heart className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

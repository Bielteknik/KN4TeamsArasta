import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  MapPin,
  MessageSquare,
  Package,
  Search,
  Send,
  Star,
  Store,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ArtisanStore,
  CustomerMessageThread,
  CustomOrderDetails,
  Product,
  ProductReview,
  StoreCollectionItem,
} from '../types/mall';
import {
  getProductRatingSummary,
  isProductReadyInStock,
} from '../utils/catalogFilter';
import { MediaFrame } from './MediaFrame';
import { ProductCard } from './ProductCard';

export type StoreTab =
  | 'home'
  | 'products'
  | 'collections'
  | 'workshop'
  | 'story'
  | 'reviews';

type StoreSortOption =
  | 'featured'
  | 'newest'
  | 'bestsellers'
  | 'price-asc'
  | 'price-desc';
type PriceBand = 'all' | 'under-2000' | '2000-4500' | 'over-4500';
type StockFilter = 'all' | 'ready' | 'made-to-order';

interface StorefrontPageProps {
  store: ArtisanStore;
  allStores: ArtisanStore[];
  products: Product[];
  favoriteIds: string[];
  isFollowing: boolean;
  initialTab?: StoreTab;
  existingThread?: CustomerMessageThread | null;
  lastViewedProduct?: Product | null;
  onReturnToProduct?: (product: Product) => void;
  onToggleFollow: (storeId: string) => void;
  onCreateCollection?: (storeId: string, collection: StoreCollectionItem) => void;
  onOpenStoreMessageThread?: (
    store: ArtisanStore,
    product?: Product,
    initialMessage?: string
  ) => void;
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (
    product: Product,
    customNote?: string,
    quantity?: number,
    orderDetails?: CustomOrderDetails
  ) => void;
  onSelectProduct: (product: Product) => void;
  onOpenStore: (storeId: string, tab?: StoreTab) => void;
  onBackPrevious?: () => void;
  previousPageLabel?: string;
  onBackHome: () => void;
  onBackToCatalog: () => void;
  onNotify: (message: string) => void;
}

const PRICE_BAND_OPTIONS: { key: PriceBand; label: string }[] = [
  { key: 'all', label: 'Tüm fiyatlar' },
  { key: 'under-2000', label: '2.000 ₺ altı' },
  { key: '2000-4500', label: '2.000 – 4.500 ₺' },
  { key: 'over-4500', label: '4.500 ₺ üzeri' },
];

const SORT_OPTIONS: { key: StoreSortOption; label: string }[] = [
  { key: 'featured', label: 'Önerilen' },
  { key: 'newest', label: 'En yeni' },
  { key: 'bestsellers', label: 'Çok satanlar' },
  { key: 'price-asc', label: 'Fiyat artan' },
  { key: 'price-desc', label: 'Fiyat azalan' },
];

export const StorefrontPage: React.FC<StorefrontPageProps> = ({
  store,
  allStores,
  products,
  favoriteIds,
  isFollowing,
  initialTab = 'products',
  existingThread = null,
  lastViewedProduct,
  onReturnToProduct,
  onToggleFollow,
  onOpenStoreMessageThread,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
  onOpenStore,
  onBackPrevious,
  previousPageLabel = 'Geri Dön',
  onBackHome,
  onBackToCatalog,
  onNotify,
}) => {
  // Normalize 'home' -> 'products' so visitors immediately reach the shop & products
  const normalizeTab = (tab: StoreTab): Exclude<StoreTab, 'home'> =>
    tab === 'home' ? 'products' : tab;

  const [activeTab, setActiveTab] = useState<Exclude<StoreTab, 'home'>>(
    normalizeTab(initialTab)
  );

  // Store product filtering & sorting
  const [storeSearch, setStoreSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [selectedCollectionFilter, setSelectedCollectionFilter] = useState<string>('all');
  const [priceBand, setPriceBand] = useState<PriceBand>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [sortBy, setSortBy] = useState<StoreSortOption>('featured');

  // Collections & Workshop state
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [activeWorkshopIdx, setActiveWorkshopIdx] = useState<number>(0);

  // Reviews (real store & store-product reviews + session additions)
  const [sessionReviewsByStore, setSessionReviewsByStore] = useState<
    Record<string, ProductReview[]>
  >({});
  const [revAuthor, setRevAuthor] = useState('');
  const [revCity, setRevCity] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revSubmitted, setRevSubmitted] = useState(false);

  // Messaging Modal state (supports general inquiry, product-referenced inquiry, or opening existing thread)
  const [messageModalOpen, setMessageModalOpen] = useState(false);
  const [messageProductId, setMessageProductId] = useState<string>('');
  const [messageText, setMessageText] = useState('');
  const [messageError, setMessageError] = useState<string | null>(null);

  useEffect(() => {
    if (!messageModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMessageModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [messageModalOpen]);

  // Published products belonging to this store
  const storeProducts = useMemo(
    () =>
      products.filter(
        (p) => p.storeId === store.id && p.listingStatus !== 'Taslak'
      ),
    [products, store.id]
  );

  // Real store collections (only collections that actually have matching products or explicit definition)
  const storeCollections: StoreCollectionItem[] = useMemo(() => {
    if (store.storeCollections && store.storeCollections.length > 0) {
      return store.storeCollections;
    }
    return [];
  }, [store.storeCollections]);

  const getCollectionProducts = (col: StoreCollectionItem) =>
    storeProducts.filter((p) => col.productIds.includes(p.id));

  // Reset store-local state when switching stores or initialTab
  useEffect(() => {
    setActiveTab(normalizeTab(initialTab));
    setStoreSearch('');
    setSelectedCategoryFilter('all');
    setSelectedCollectionFilter('all');
    setPriceBand('all');
    setStockFilter('all');
    setSortBy('featured');
    setActiveCollectionId(storeCollections[0]?.id || null);
    setActiveWorkshopIdx(0);
    setRevSubmitted(false);
    setMessageModalOpen(false);
    setMessageProductId('');
    setMessageText('');
    setMessageError(null);
  }, [store.id, initialTab, storeCollections]);

  // Real categories & craft facets derived strictly from this store's products
  const storeCategoryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    storeProducts.forEach((p) => {
      counts.set(p.categoryLabel, (counts.get(p.categoryLabel) || 0) + 1);
    });
    if (counts.size > 1) {
      return {
        mode: 'category' as const,
        items: Array.from(counts.entries()).map(([label, count]) => ({ label, count })),
      };
    }
    // If all products are in one top-level category, derive real subCraft options
    const subCounts = new Map<string, number>();
    storeProducts.forEach((p) => {
      subCounts.set(p.subCraft, (subCounts.get(p.subCraft) || 0) + 1);
    });
    return {
      mode: 'subcraft' as const,
      items: Array.from(subCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([label, count]) => ({ label, count })),
    };
  }, [storeProducts]);

  // Real reviews only (never fabricate reviews or ratings!)
  const allStoreReviews: ProductReview[] = useMemo(() => {
    const baseStoreReviews = store.storeReviews || [];
    const productLevelReviews = storeProducts.flatMap((p) =>
      (p.reviews || []).map((rev) => ({
        ...rev,
        variantNote: rev.variantNote ? `${p.title} · ${rev.variantNote}` : p.title,
      }))
    );

    const seen = new Set(baseStoreReviews.map((r) => r.comment.slice(0, 36)));
    const uniqueProductReviews = productLevelReviews.filter(
      (r) => !seen.has(r.comment.slice(0, 36))
    );
    const sessionAdded = sessionReviewsByStore[store.id] || [];
    return [...sessionAdded, ...baseStoreReviews, ...uniqueProductReviews];
  }, [store.id, store.storeReviews, storeProducts, sessionReviewsByStore]);

  const reviewStats = useMemo(() => {
    const count = allStoreReviews.length;
    if (count === 0) {
      return {
        count: 0,
        average: null as string | null,
        distribution: [5, 4, 3, 2, 1].map((star) => ({ star, count: 0, percent: 0 })),
      };
    }
    const sum = allStoreReviews.reduce((acc, r) => acc + r.rating, 0);
    const distribution = [5, 4, 3, 2, 1].map((star) => {
      const c = allStoreReviews.filter((r) => Math.round(r.rating) === star).length;
      return { star, count: c, percent: Math.round((c / count) * 100) };
    });
    return {
      count,
      average: (sum / count).toFixed(1),
      distribution,
    };
  }, [allStoreReviews]);

  // Follower count (only if numeric followerCount exists on store)
  const displayedFollowerCount =
    typeof store.followerCount === 'number'
      ? store.followerCount + (isFollowing ? 1 : 0)
      : null;

  // Filtered & sorted store products
  const filteredProducts = useMemo(() => {
    const q = storeSearch.trim().toLocaleLowerCase('tr-TR');
    const selectedColObj =
      selectedCollectionFilter !== 'all'
        ? storeCollections.find((c) => c.id === selectedCollectionFilter)
        : undefined;

    const list = storeProducts.filter((p) => {
      if (selectedCategoryFilter !== 'all') {
        if (
          storeCategoryOptions.mode === 'category' &&
          p.categoryLabel !== selectedCategoryFilter
        ) {
          return false;
        }
        if (
          storeCategoryOptions.mode === 'subcraft' &&
          p.subCraft !== selectedCategoryFilter
        ) {
          return false;
        }
      }
      if (selectedColObj && !selectedColObj.productIds.includes(p.id)) {
        return false;
      }
      if (priceBand === 'under-2000' && p.price >= 2000) return false;
      if (priceBand === '2000-4500' && (p.price < 2000 || p.price > 4500)) return false;
      if (priceBand === 'over-4500' && p.price <= 4500) return false;
      if (stockFilter === 'ready' && !isProductReadyInStock(p)) return false;
      if (stockFilter === 'made-to-order' && p.isReadyToShip) return false;

      if (q) {
        const hay = `${p.title} ${p.subCraft} ${p.material} ${p.description} ${p.collectionName}`.toLocaleLowerCase(
          'tr-TR'
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price || a.title.localeCompare(b.title, 'tr'));
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price || a.title.localeCompare(b.title, 'tr'));
    } else if (sortBy === 'newest') {
      sorted.sort(
        (a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew))
      );
    } else if (sortBy === 'bestsellers') {
      const score = (p: Product) => {
        const rs = getProductRatingSummary(p);
        return (
          rs.reviewCount * 60 +
          Math.round(rs.rating * 15) +
          (p.supportsBulkOrder ? 30 : 0) +
          (p.isReadyToShip ? 20 : 0)
        );
      };
      sorted.sort((a, b) => score(b) - score(a) || a.price - b.price);
    }

    return sorted;
  }, [
    storeProducts,
    storeCollections,
    storeSearch,
    selectedCategoryFilter,
    storeCategoryOptions.mode,
    selectedCollectionFilter,
    priceBand,
    stockFilter,
    sortBy,
  ]);

  const hasActiveFilters =
    storeSearch.trim().length > 0 ||
    selectedCategoryFilter !== 'all' ||
    selectedCollectionFilter !== 'all' ||
    priceBand !== 'all' ||
    stockFilter !== 'all';

  const resetStoreFilters = () => {
    setStoreSearch('');
    setSelectedCategoryFilter('all');
    setSelectedCollectionFilter('all');
    setPriceBand('all');
    setStockFilter('all');
    setSortBy('featured');
  };

  // Supported sections check (Section 3: show only tabs backed by real data/capabilities)
  const hasCollectionsTab = storeCollections.length > 0;
  const hasStoryTab = Boolean(
    store.story ||
      store.originStory ||
      store.productionPhilosophy ||
      store.manifesto ||
      (store.workshopMaterials && store.workshopMaterials.length > 0) ||
      (store.workshopTechniques && store.workshopTechniques.length > 0)
  );
  const hasWorkshopTab = Boolean(
    (store.workshopImages && store.workshopImages.length > 0) ||
      store.workshopStory ||
      (store.workshopMaterials && store.workshopMaterials.length > 0) ||
      (store.workshopTechniques && store.workshopTechniques.length > 0)
  );

  const navTabs = useMemo(() => {
    const list: {
      id: Exclude<StoreTab, 'home'>;
      label: string;
      count?: number;
    }[] = [{ id: 'products', label: 'Tüm Ürünler', count: storeProducts.length }];
    if (hasCollectionsTab) {
      list.push({
        id: 'collections',
        label: 'Koleksiyonlar',
        count: storeCollections.length,
      });
    }
    if (hasStoryTab) {
      list.push({ id: 'story', label: 'Üretim Hikâyemiz' });
    }
    if (hasWorkshopTab) {
      list.push({ id: 'workshop', label: 'Atölyemiz' });
    }
    list.push({
      id: 'reviews',
      label: 'Değerlendirmeler',
      count: reviewStats.count > 0 ? reviewStats.count : undefined,
    });
    return list;
  }, [
    storeProducts.length,
    hasCollectionsTab,
    storeCollections.length,
    hasStoryTab,
    hasWorkshopTab,
    reviewStats.count,
  ]);

  // Ensure activeTab stays valid if switching to a store without collections
  const effectiveTab = navTabs.some((t) => t.id === activeTab) ? activeTab : 'products';

  const handleExploreCollection = (colId: string) => {
    setSelectedCollectionFilter(colId);
    setActiveTab('products');
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revAuthor.trim() || !revComment.trim()) return;
    const todayFormatted = new Intl.DateTimeFormat('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
    const created: ProductReview = {
      id: `user-srev-${Date.now()}`,
      author: revAuthor.trim(),
      city: revCity.trim() || 'Türkiye',
      date: todayFormatted,
      rating: revRating,
      comment: revComment.trim(),
      verifiedPurchase: false,
      variantNote: 'Mağaza Değerlendirmesi',
    };
    setSessionReviewsByStore((prev) => ({
      ...prev,
      [store.id]: [created, ...(prev[store.id] || [])],
    }));
    setRevAuthor('');
    setRevCity('');
    setRevRating(5);
    setRevComment('');
    setRevSubmitted(true);
    onNotify('Değerlendirmeniz bu oturumda mağaza sayfasına eklendi.');
  };

  const handleSendMessageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) {
      setMessageError('Lütfen üreticiye iletmek istediğiniz mesajı yazın.');
      return;
    }
    setMessageError(null);
    const refProduct = storeProducts.find((p) => p.id === messageProductId);
    if (onOpenStoreMessageThread) {
      onOpenStoreMessageThread(store, refProduct, messageText.trim());
    } else {
      onNotify(
        `${store.storeName} için demo mesajınız yerel önizlemede kaydedildi.`
      );
    }
    setMessageModalOpen(false);
    setMessageText('');
    setMessageProductId('');
  };

  const otherStores = useMemo(
    () => allStores.filter((s) => s.id !== store.id).slice(0, 4),
    [allStores, store.id]
  );

  const workshopGalleryImages = store.workshopImages || [];
  const activeWorkshopImageSrc =
    workshopGalleryImages[activeWorkshopIdx] || workshopGalleryImages[0] || store.coverImage;
  const activeWorkshopCaption =
    store.workshopCaptions?.[activeWorkshopIdx] ||
    `${store.storeName} · ${store.city} atölye çalışma alanı`;

  const selectedCollectionObj =
    storeCollections.find((c) => c.id === activeCollectionId) || storeCollections[0] || null;

  return (
    <div className="min-h-screen bg-[var(--theme-background)] text-[var(--theme-text)] pb-16">
      {/* TOP BREADCRUMB BAR */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--theme-text-muted)]">
          <nav aria-label="Sayfa konumu" className="flex flex-wrap items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={onBackPrevious || onBackHome}
              className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] mr-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{previousPageLabel}</span>
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              Ana Sayfa
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={onBackToCatalog}
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              Çarşı &amp; Mağazalar
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[var(--theme-text)] truncate max-w-[220px] sm:max-w-none">
              {store.storeName}
            </span>
          </nav>

          {lastViewedProduct && onReturnToProduct && (
            <button
              type="button"
              onClick={() => onReturnToProduct(lastViewedProduct)}
              className="inline-flex items-center gap-1 font-semibold text-[var(--theme-accent)] hover:text-[var(--theme-text)] underline underline-offset-4 truncate max-w-xs"
            >
              <span>Son ürün: {lastViewedProduct.title}</span>
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: UNIFIED DIGITAL STOREFRONT HEADER (COMPACT COVER + STRONG PRODUCER IDENTITY) */}
      <header className="bg-[var(--theme-surface)] border-b border-[var(--theme-border)]">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 pt-4 sm:pt-5">
          {/* Compact Wide Workshop Cover Image — Does Not Delay Access to Products */}
          <div className="relative h-36 sm:h-48 lg:h-56 w-full rounded-[8px] overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]">
            <MediaFrame
              src={store.coverImage}
              alt={`${store.storeName} atölye kapak fotoğrafı`}
              className="w-full h-full"
              imgClassName="w-full h-full object-cover"
            />
          </div>

          {/* Identity + Actions Row */}
          <div className="py-5 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0 flex-1">
              {/* Store / Artisan Profile Photo */}
              <div className="-mt-12 sm:-mt-14 ml-3 sm:ml-5 relative z-10 shrink-0 self-start">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-[8px] border-[3px] border-[var(--theme-surface)] overflow-hidden bg-[var(--theme-surface-muted)] shadow-sm">
                  <MediaFrame
                    src={store.profileImage}
                    alt={`${store.artisanName} — ${store.storeName}`}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--theme-text-muted)]">
                  <span className="font-semibold text-[var(--theme-accent)]">
                    {store.artisanName} · {store.title}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <strong className="font-medium text-[var(--theme-text)]">
                      {store.city}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{store.yearsOfCraft} yıllık ustalık</span>
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--theme-text)] leading-tight">
                  {store.storeName}
                </h1>

                {store.shortDescription && (
                  <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed max-w-3xl">
                    {store.shortDescription}
                  </p>
                )}

                {/* Expertise Areas & Real Stats Strip */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-[var(--theme-text-muted)]">
                  {reviewStats.average && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('reviews')}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--theme-text)] hover:text-[var(--theme-primary)] tabular-nums"
                    >
                      <Star className="w-3.5 h-3.5 text-[var(--theme-accent)] fill-current" />
                      <span>{reviewStats.average}</span>
                      <span className="font-normal text-[var(--theme-text-muted)]">
                        ({reviewStats.count} değerlendirme)
                      </span>
                    </button>
                  )}

                  {displayedFollowerCount !== null && (
                    <span className="tabular-nums">
                      <strong className="text-[var(--theme-text)]">
                        {displayedFollowerCount.toLocaleString('tr-TR')}
                      </strong>{' '}
                      takipçi
                    </span>
                  )}

                  <span className="tabular-nums">
                    <strong className="text-[var(--theme-text)]">
                      {storeProducts.length}
                    </strong>{' '}
                    ürün
                  </span>

                  {store.responseTime && (
                    <span>
                      Yanıt süresi:{' '}
                      <strong className="text-[var(--theme-text)]">
                        {store.responseTime}
                      </strong>
                    </span>
                  )}
                </div>

                {store.expertiseAreas && store.expertiseAreas.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {store.expertiseAreas.slice(0, 6).map((area) => (
                      <span
                        key={area}
                        className="px-2.5 py-0.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-[11px] font-medium text-[var(--theme-text-muted)]"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons: Follow Workshop & Send Message */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onToggleFollow(store.id)}
                aria-pressed={isFollowing}
                className={`h-10 px-4 sm:px-5 rounded-[8px] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  isFollowing
                    ? 'bg-[var(--theme-surface-muted)] border border-[var(--theme-primary)] text-[var(--theme-primary)]'
                    : 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)]'
                }`}
              >
                {isFollowing ? (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Atölye Takip Ediliyor</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Atölyeyi Takip Et</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMessageError(null);
                  setMessageModalOpen(true);
                }}
                className="h-10 px-4 rounded-[8px] border border-[var(--theme-primary)] bg-[var(--theme-surface)] text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-surface-muted)] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Mesaj Gönder</span>
              </button>

              {existingThread && onOpenStoreMessageThread && (
                <button
                  type="button"
                  onClick={() => onOpenStoreMessageThread(store)}
                  className="h-10 px-3.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>Konuşmayı Aç</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* SECTION 3: STORE NAVIGATION TABS (ONLY SUPPORTED SECTIONS) */}
          <nav
            aria-label="Mağaza bölümleri"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto -mb-px"
          >
            {navTabs.map((tab) => {
              const active = effectiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors inline-flex items-center gap-1.5 shrink-0 ${
                    active
                      ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                      : 'border-transparent text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:border-[var(--theme-border)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span
                      className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-[6px] ${
                        active
                          ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* MAIN STORE BODY */}
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 pt-6 lg:pt-8 space-y-12">
        {/* TAB 1: TÜM ÜRÜNLER */}
        {effectiveTab === 'products' && (
          <section aria-label={`${store.storeName} ürünleri`} className="space-y-5">
            {/* Compact Filter & Sort Toolbar */}
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 space-y-3.5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* In-store Search */}
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[var(--theme-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder={`${store.storeName} ürünlerinde ara...`}
                    aria-label="Mağaza içinde ürün ara"
                    className="w-full pl-9 pr-8 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                  {storeSearch && (
                    <button
                      type="button"
                      onClick={() => setStoreSearch('')}
                      aria-label="Aramayı temizle"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Price Band + Stock + Sort Controls */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    aria-label="Fiyat filtresi"
                    value={priceBand}
                    onChange={(e) => setPriceBand(e.target.value as PriceBand)}
                    className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-medium text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  >
                    {PRICE_BAND_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Stok durumu filtresi"
                    value={stockFilter}
                    onChange={(e) => setStockFilter(e.target.value as StockFilter)}
                    className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-medium text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  >
                    <option value="all">Tüm stok durumları</option>
                    <option value="ready">Stokta / Hemen Gönderim</option>
                    <option value="made-to-order">Sipariş Üzerine Üretim</option>
                  </select>

                  <select
                    aria-label="Ürün sıralama"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as StoreSortOption)}
                    className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  >
                    {SORT_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        Sırala: {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dynamic Category / Sub-Craft & Collection Filter Pills */}
              {(storeCategoryOptions.items.length > 1 || storeCollections.length > 0) && (
                <div className="pt-3 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategoryFilter('all');
                        setSelectedCollectionFilter('all');
                      }}
                      className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold border transition-colors ${
                        selectedCategoryFilter === 'all' &&
                        selectedCollectionFilter === 'all'
                          ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'bg-[var(--theme-background)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                      }`}
                    >
                      Tümü ({storeProducts.length})
                    </button>

                    {storeCategoryOptions.items.length > 1 &&
                      storeCategoryOptions.items.map((item) => {
                        const active = selectedCategoryFilter === item.label;
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() =>
                              setSelectedCategoryFilter((prev) =>
                                prev === item.label ? 'all' : item.label
                              )
                            }
                            className={`px-3 py-1.5 rounded-[8px] text-xs font-medium border transition-colors ${
                              active
                                ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                                : 'bg-[var(--theme-background)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                            }`}
                          >
                            {item.label}{' '}
                            <span className="opacity-70 tabular-nums">({item.count})</span>
                          </button>
                        );
                      })}

                    {storeCollections.length > 0 &&
                      storeCollections.map((col) => {
                        const active = selectedCollectionFilter === col.id;
                        const count = getCollectionProducts(col).length;
                        if (count === 0) return null;
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() =>
                              setSelectedCollectionFilter((prev) =>
                                prev === col.id ? 'all' : col.id
                              )
                            }
                            className={`px-3 py-1.5 rounded-[8px] text-xs font-medium border transition-colors ${
                              active
                                ? 'bg-[var(--theme-secondary)] border-[var(--theme-secondary)] text-[var(--theme-on-secondary)]'
                                : 'bg-[var(--theme-background)] border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-text)]'
                            }`}
                          >
                            {col.name}{' '}
                            <span className="opacity-70 tabular-nums">({count})</span>
                          </button>
                        );
                      })}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[var(--theme-text-muted)] shrink-0">
                    <span className="tabular-nums">
                      <strong className="text-[var(--theme-text)]">
                        {filteredProducts.length}
                      </strong>{' '}
                      ürün
                    </span>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetStoreFilters}
                        className="font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4"
                      >
                        Filtreleri Temizle
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Product Grid */}
            {filteredProducts.length === 0 ? (
              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] py-14 px-6 text-center space-y-3">
                <p className="text-lg font-bold text-[var(--theme-text)]">
                  Seçili filtrelere uygun mağaza ürünü bulunamadı
                </p>
                <p className="text-sm text-[var(--theme-text-muted)]">
                  Filtreleri temizleyerek {store.storeName} atölyesinin tüm ürünlerini görüntüleyebilirsiniz.
                </p>
                <button
                  type="button"
                  onClick={resetStoreFilters}
                  className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                >
                  Tüm Mağaza Ürünlerini Göster
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isFavorite={favoriteIds.includes(product.id)}
                    onToggleFavorite={onToggleFavorite}
                    onAddToCart={(p) => onAddToCart(p)}
                    onSelectProduct={onSelectProduct}
                    onOpenStore={(sid) => onOpenStore(sid, 'products')}
                  />
                ))}
              </div>
            )}

            {/* Compact Producer Story & Workshop Preview Below Products (Supports Trust Without Blocking Shopping) */}
            {(hasCollectionsTab || hasStoryTab) && (
              <div className="pt-8 border-t border-[var(--theme-border)] grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {hasStoryTab && (
                  <div className="lg:col-span-7 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--theme-accent)]">
                        Üreticinin Hikâyesi · {store.city}
                      </span>
                      <h2 className="text-xl font-bold text-[var(--theme-text)]">
                        {store.artisanName} ile {store.storeName}
                      </h2>
                      <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                        {store.story}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('story')}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4"
                      >
                        <span>Üretim hikâyemizi oku</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      {hasWorkshopTab && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('workshop')}
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                        >
                          <span>Atölyeden kareler</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {workshopGalleryImages.length > 0 && (
                  <div className="lg:col-span-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--theme-text)]">
                        Atölyemizden Kareler
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('workshop')}
                        className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4"
                      >
                        Tümünü Gör
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      {workshopGalleryImages.slice(0, 3).map((img, i) => (
                        <button
                          key={`${img}-${i}`}
                          type="button"
                          onClick={() => {
                            setActiveWorkshopIdx(i);
                            setActiveTab('workshop');
                          }}
                          className="aspect-[4/3] rounded-[8px] overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]"
                        >
                          <MediaFrame
                            src={img}
                            alt={`${store.storeName} atölye ${i + 1}`}
                            className="w-full h-full"
                            imgClassName="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                          />
                        </button>
                      ))}
                    </div>
                    {store.manifesto && (
                      <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed pt-2 border-t border-[var(--theme-border)]">
                        “{store.manifesto}”
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: KOLEKSİYONLAR */}
        {effectiveTab === 'collections' && hasCollectionsTab && (
          <section aria-label="Mağaza koleksiyonları" className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {storeCollections.map((col) => {
                const colProducts = getCollectionProducts(col);
                const isSelected = selectedCollectionObj?.id === col.id;
                return (
                  <article
                    key={col.id}
                    className={`rounded-[8px] border bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'border-[var(--theme-primary)] ring-1 ring-[var(--theme-primary)]'
                        : 'border-[var(--theme-border)] hover:border-[var(--theme-primary)]'
                    }`}
                  >
                    <div>
                      <div className="aspect-[4/3] overflow-hidden bg-[var(--theme-surface-muted)]">
                        <MediaFrame
                          src={col.coverImage}
                          alt={col.name}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--theme-accent)]">
                          <span>{col.seasonLabel || 'Atölye Koleksiyonu'}</span>
                          <span className="tabular-nums text-[var(--theme-text-muted)]">
                            {colProducts.length} ürün
                          </span>
                        </div>
                        <h2 className="text-base font-bold text-[var(--theme-text)] leading-snug">
                          {col.name}
                        </h2>
                        <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed line-clamp-3">
                          {col.description}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveCollectionId(col.id)}
                        className="flex-1 h-9 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] transition-colors"
                      >
                        Önizle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExploreCollection(col.id)}
                        className="flex-1 h-9 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors inline-flex items-center justify-center gap-1"
                      >
                        <span>Koleksiyonu Keşfet</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Selected Collection Product Showcase */}
            {selectedCollectionObj && (
              <div className="pt-6 border-t border-[var(--theme-border)] space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="max-w-2xl">
                    <span className="text-xs font-semibold text-[var(--theme-accent)]">
                      {selectedCollectionObj.seasonLabel || 'Seçili Koleksiyon'}
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)] mt-0.5">
                      {selectedCollectionObj.name}
                    </h3>
                    {selectedCollectionObj.story && (
                      <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 leading-relaxed">
                        {selectedCollectionObj.story}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExploreCollection(selectedCollectionObj.id)}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 shrink-0"
                  >
                    <span>Tüm Ürünlerde Filtrele</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {getCollectionProducts(selectedCollectionObj).map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      isFavorite={favoriteIds.includes(product.id)}
                      onToggleFavorite={onToggleFavorite}
                      onAddToCart={(p) => onAddToCart(p)}
                      onSelectProduct={onSelectProduct}
                      onOpenStore={(sid) => onOpenStore(sid, 'products')}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: ÜRETİM HİKÂYEMİZ (ONLY REAL NON-EMPTY FIELDS) */}
        {effectiveTab === 'story' && hasStoryTab && (
          <section aria-label="Üreticinin hikâyesi" className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Editorial Narrative */}
              <div className="lg:col-span-7 space-y-6">
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--theme-accent)]">
                      {store.city} · {store.yearsOfCraft} Yıllık Zanaat Yolculuğu
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] mt-1.5">
                      {store.artisanName} ve {store.storeName}
                    </h2>
                  </div>

                  {store.story && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--theme-text-muted)]">
                        Üretici Tanıtımı
                      </h3>
                      <p className="text-sm sm:text-base text-[var(--theme-text)] leading-relaxed">
                        {store.story}
                      </p>
                    </div>
                  )}

                  {store.originStory && (
                    <div className="space-y-2 pt-4 border-t border-[var(--theme-border)]">
                      <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--theme-text-muted)]">
                        Üretime Başlama Hikâyesi
                      </h3>
                      <p className="text-sm sm:text-base text-[var(--theme-text-muted)] leading-relaxed">
                        {store.originStory}
                      </p>
                    </div>
                  )}

                  {(store.productionPhilosophy || store.manifesto) && (
                    <div className="space-y-2 pt-4 border-t border-[var(--theme-border)]">
                      <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--theme-text-muted)]">
                        Üretim Yaklaşımımız
                      </h3>
                      <p className="text-sm sm:text-base text-[var(--theme-text-muted)] leading-relaxed">
                        {store.productionPhilosophy || store.manifesto}
                      </p>
                    </div>
                  )}
                </div>

                {/* Materials & Techniques (Only if data exists) */}
                {((store.workshopMaterials && store.workshopMaterials.length > 0) ||
                  (store.workshopTechniques && store.workshopTechniques.length > 0)) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {store.workshopMaterials && store.workshopMaterials.length > 0 && (
                      <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-3">
                        <h3 className="text-sm font-bold text-[var(--theme-text)] pb-2 border-b border-[var(--theme-border)]">
                          Kullanılan Malzemeler
                        </h3>
                        <ul className="space-y-3">
                          {store.workshopMaterials.map((mat) => (
                            <li key={mat.name} className="text-xs space-y-0.5">
                              <div className="font-semibold text-[var(--theme-text)]">
                                {mat.name}{' '}
                                <span className="font-normal text-[var(--theme-accent)]">
                                  · {mat.origin}
                                </span>
                              </div>
                              <p className="text-[var(--theme-text-muted)] leading-relaxed">
                                {mat.detail}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {store.workshopTechniques && store.workshopTechniques.length > 0 && (
                      <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-3">
                        <h3 className="text-sm font-bold text-[var(--theme-text)] pb-2 border-b border-[var(--theme-border)]">
                          El İşçiliği Teknikleri
                        </h3>
                        <ul className="space-y-3">
                          {store.workshopTechniques.map((tech) => (
                            <li key={tech.name} className="text-xs space-y-0.5">
                              <div className="font-semibold text-[var(--theme-text)]">
                                {tech.name}
                              </div>
                              <p className="text-[var(--theme-text-muted)] leading-relaxed">
                                {tech.description}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Maker Portrait, Region, Expertise & Workshop Photos */}
              <div className="lg:col-span-5 space-y-5">
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-4">
                  <div className="aspect-[4/3] rounded-[8px] overflow-hidden border border-[var(--theme-border)]">
                    <MediaFrame
                      src={store.profileImage}
                      alt={store.artisanName}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover"
                    />
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-2 border-b border-[var(--theme-border)]">
                      <span className="text-[var(--theme-text-muted)]">Üretim Bölgesi</span>
                      <strong className="text-[var(--theme-text)]">{store.city}</strong>
                    </div>
                    <div className="flex justify-between py-2 border-b border-[var(--theme-border)]">
                      <span className="text-[var(--theme-text-muted)]">Uzmanlık</span>
                      <strong className="text-[var(--theme-text)] text-right max-w-[65%]">
                        {store.specialty}
                      </strong>
                    </div>
                    <div className="flex justify-between py-2">
                      <span className="text-[var(--theme-text-muted)]">Deneyim</span>
                      <strong className="text-[var(--theme-text)] tabular-nums">
                        {store.yearsOfCraft} Yıl
                      </strong>
                    </div>
                  </div>
                </div>

                {workshopGalleryImages.length > 0 && (
                  <div className="grid grid-cols-2 gap-3">
                    {workshopGalleryImages.slice(0, 4).map((img, i) => (
                      <div
                        key={`${img}-${i}`}
                        className="aspect-[4/3] rounded-[8px] overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]"
                      >
                        <MediaFrame
                          src={img}
                          alt={
                            store.workshopCaptions?.[i] ||
                            `${store.storeName} atölye fotoğrafı ${i + 1}`
                          }
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: ATÖLYEMİZ (WORKSHOP GALLERY & CRAFT PROCESS) */}
        {effectiveTab === 'workshop' && hasWorkshopTab && (
          <section aria-label="Atölyemiz" className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Interactive Workshop Photo Showcase */}
              <div className="lg:col-span-7 space-y-3">
                <div className="aspect-[16/10] rounded-[8px] overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]">
                  <MediaFrame
                    src={activeWorkshopImageSrc}
                    alt={activeWorkshopCaption}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  {activeWorkshopCaption}
                </p>

                {workshopGalleryImages.length > 1 && (
                  <div className="grid grid-cols-4 gap-2.5">
                    {workshopGalleryImages.map((img, idx) => (
                      <button
                        key={`${img}-${idx}`}
                        type="button"
                        onClick={() => setActiveWorkshopIdx(idx)}
                        className={`aspect-[4/3] rounded-[8px] overflow-hidden border transition-colors ${
                          idx === activeWorkshopIdx
                            ? 'border-[var(--theme-primary)] ring-2 ring-[var(--theme-primary)]/30'
                            : 'border-[var(--theme-border)] opacity-80 hover:opacity-100'
                        }`}
                      >
                        <MediaFrame
                          src={img}
                          alt={`${store.storeName} atölye önizleme ${idx + 1}`}
                          className="w-full h-full"
                          imgClassName="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Workshop Story, Process Steps & Tools */}
              <div className="lg:col-span-5 space-y-5">
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--theme-accent)]">
                      {store.city} Atölyesi
                    </span>
                    <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)] mt-1">
                      Üretim Alanı ve El İşçiliği Süreci
                    </h2>
                  </div>

                  {store.workshopStory ? (
                    <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                      {store.workshopStory}
                    </p>
                  ) : (
                    <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                      {store.story}
                    </p>
                  )}

                  {store.videoSteps && store.videoSteps.length > 0 && (
                    <div className="pt-4 border-t border-[var(--theme-border)] space-y-2.5">
                      <h3 className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--theme-text)]">
                        Üretim Aşamaları
                      </h3>
                      <ol className="space-y-2">
                        {store.videoSteps.map((step, i) => (
                          <li
                            key={step}
                            className="flex items-start gap-2.5 text-xs text-[var(--theme-text-muted)]"
                          >
                            <span className="w-5 h-5 rounded-[6px] bg-[var(--theme-surface-muted)] border border-[var(--theme-border)] text-[var(--theme-text)] font-bold tabular-nums inline-flex items-center justify-center shrink-0">
                              {i + 1}
                            </span>
                            <span className="pt-0.5 leading-relaxed">{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  <div className="pt-3 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('products')}
                      className="h-10 px-4 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors inline-flex items-center gap-1.5"
                    >
                      <Package className="w-4 h-4" />
                      <span>Mağaza Ürünlerini İncele ({storeProducts.length})</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: DEĞERLENDİRMELER VE GÜVEN (TRUTHFUL, ZERO FAKE CLAIMS) */}
        {effectiveTab === 'reviews' && (
          <section aria-label="Mağaza değerlendirmeleri" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-5">
              {reviewStats.count > 0 ? (
                <>
                  {/* Rating Summary */}
                  <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                    <div className="sm:col-span-4 sm:border-r sm:border-[var(--theme-border)] sm:pr-5">
                      <span className="text-4xl font-bold text-[var(--theme-text)] tabular-nums block leading-none">
                        {reviewStats.average}
                      </span>
                      <div className="flex items-center gap-0.5 mt-2">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-4 h-4 ${
                              i < Math.round(Number(reviewStats.average))
                                ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                                : 'text-[var(--theme-border)]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-[var(--theme-text-muted)] mt-1.5 tabular-nums">
                        {reviewStats.count} değerlendirme
                      </p>
                    </div>

                    <div className="sm:col-span-8 space-y-1.5">
                      {reviewStats.distribution.map((row) => (
                        <div
                          key={row.star}
                          className="flex items-center gap-2.5 text-xs text-[var(--theme-text-muted)]"
                        >
                          <span className="w-12 shrink-0 tabular-nums font-medium text-[var(--theme-text)]">
                            {row.star} yıldız
                          </span>
                          <div className="flex-1 h-2 rounded-[4px] bg-[var(--theme-surface-muted)] overflow-hidden">
                            <div
                              className="h-full bg-[var(--theme-primary)]"
                              style={{ width: `${row.percent}%` }}
                            />
                          </div>
                          <span className="w-8 text-right tabular-nums">{row.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Reviews List */}
                  <div className="space-y-3">
                    {allStoreReviews.map((rev) => {
                      const isSession = rev.id.startsWith('user-srev-');
                      return (
                        <article
                          key={rev.id}
                          className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-bold text-sm text-[var(--theme-text)]">
                                {rev.author}
                              </span>
                              <span className="text-[var(--theme-text-muted)]">
                                · {rev.city}
                              </span>
                              <span className="px-2 py-0.5 rounded-[6px] bg-[var(--theme-surface-muted)] border border-[var(--theme-border)] text-[11px] font-medium text-[var(--theme-text-muted)]">
                                {isSession ? 'Bu oturumda eklendi' : 'Örnek değerlendirme'}
                              </span>
                            </div>
                            <time className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                              {rev.date}
                            </time>
                          </div>

                          <div className="flex flex-wrap items-center gap-1 mt-2">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className={`w-3.5 h-3.5 ${
                                  i < rev.rating
                                    ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                                    : 'text-[var(--theme-border)]'
                                }`}
                              />
                            ))}
                            {rev.variantNote && (
                              <span className="ml-2 text-xs text-[var(--theme-text-muted)]">
                                {rev.variantNote}
                              </span>
                            )}
                          </div>

                          <p className="text-sm text-[var(--theme-text)] mt-2.5 leading-relaxed">
                            {rev.comment}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-10 text-center space-y-2">
                  <p className="text-base font-bold text-[var(--theme-text)]">
                    Bu mağaza için henüz kayıtlı değerlendirme bulunmuyor
                  </p>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] max-w-md mx-auto leading-relaxed">
                    {store.storeName} atölyesiyle ilgili deneyiminizi sağdaki form aracılığıyla paylaşabilirsiniz.
                  </p>
                </div>
              )}
            </div>

            {/* Write Store Review Form */}
            <form
              onSubmit={handleSubmitReview}
              className="lg:col-span-5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-[var(--theme-text)]">
                  Mağaza Değerlendirmesi Yaz
                </h2>
                <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                  İletişim, el işçiliği ve paketleme deneyiminizi paylaşın.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="store-rev-author"
                    className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1"
                  >
                    Adınız
                  </label>
                  <input
                    id="store-rev-author"
                    type="text"
                    required
                    value={revAuthor}
                    onChange={(e) => setRevAuthor(e.target.value)}
                    placeholder="Örn: Selin K."
                    className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="store-rev-city"
                    className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1"
                  >
                    Şehir (Opsiyonel)
                  </label>
                  <input
                    id="store-rev-city"
                    type="text"
                    value={revCity}
                    onChange={(e) => setRevCity(e.target.value)}
                    placeholder="Örn: İzmir"
                    className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1">
                  Puanınız
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setRevRating(num)}
                      aria-label={`${num} yıldız`}
                      className="p-1"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          num <= revRating
                            ? 'fill-[var(--theme-accent)] text-[var(--theme-accent)]'
                            : 'text-[var(--theme-border)]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="store-rev-comment"
                  className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1"
                >
                  Yorumunuz
                </label>
                <textarea
                  id="store-rev-comment"
                  rows={3}
                  required
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Atölye deneyiminizi ve ürün kalitesini yazın..."
                  className="w-full px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
              >
                {revSubmitted ? 'Değerlendirmeniz Eklendi' : 'Değerlendirmeyi Gönder'}
              </button>
            </form>
          </section>
        )}

        {/* DISCOVER OTHER WORKSHOPS */}
        {otherStores.length > 0 && (
          <section
            aria-label="Diğer üretici mağazaları"
            className="pt-8 border-t border-[var(--theme-border)] space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg sm:text-xl font-bold text-[var(--theme-text)]">
                ARASTA&apos;daki Diğer Üretici Mağazaları
              </h2>
              <button
                type="button"
                onClick={onBackToCatalog}
                className="text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4"
              >
                Tüm Çarşıyı Keşfet
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {otherStores.map((other) => (
                <button
                  key={other.id}
                  type="button"
                  onClick={() => onOpenStore(other.id, 'products')}
                  className="group flex items-center gap-3.5 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] transition-colors text-left"
                >
                  <div className="w-14 h-14 rounded-[8px] overflow-hidden border border-[var(--theme-border)] shrink-0 bg-[var(--theme-surface-muted)]">
                    <MediaFrame
                      src={other.profileImage}
                      alt={other.storeName}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] truncate">
                      {other.storeName}
                    </p>
                    <p className="text-xs text-[var(--theme-text-muted)] truncate">
                      {other.artisanName} · {other.city.split(',')[0]}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* SECTION 8: STORE MESSAGING MODAL (CONNECTED TO APP MESSAGE THREADS) */}
      {messageModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`${store.storeName} ile mesajlaş`}
          onClick={() => setMessageModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--theme-border)]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[8px] overflow-hidden border border-[var(--theme-border)] shrink-0">
                  <MediaFrame
                    src={store.profileImage}
                    alt={store.artisanName}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--theme-text)]">
                    {store.storeName} ile İletişime Geç
                  </h3>
                  <p className="text-xs text-[var(--theme-text-muted)]">
                    {store.artisanName} · {store.city}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMessageModalOpen(false)}
                aria-label="Mesaj penceresini kapat"
                className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {existingThread && onOpenStoreMessageThread && (
              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-semibold text-[var(--theme-text)]">
                    Bu mağaza ile mevcut konuşmanız var
                  </p>
                  <p className="text-[var(--theme-text-muted)] mt-0.5 tabular-nums">
                    {existingThread.messages.length} mesaj · Son hareket: {existingThread.lastMessageAt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMessageModalOpen(false);
                    onOpenStoreMessageThread(store);
                  }}
                  className="px-3.5 py-2 rounded-[8px] border border-[var(--theme-primary)] text-xs font-semibold text-[var(--theme-primary)] hover:bg-[var(--theme-surface-muted)] inline-flex items-center gap-1.5"
                >
                  <span>Mevcut Konuşmayı Aç</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <form onSubmit={handleSendMessageSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="store-msg-product"
                  className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1"
                >
                  İlgili Ürün (Opsiyonel — Ürün referanslı soru)
                </label>
                <select
                  id="store-msg-product"
                  value={messageProductId}
                  onChange={(e) => setMessageProductId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                >
                  <option value="">Genel mağaza / özel sipariş sorusu</option>
                  {storeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.price.toLocaleString('tr-TR')} ₺)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="store-msg-body"
                  className="block text-xs font-semibold text-[var(--theme-text-muted)] mb-1"
                >
                  Mesajınız
                </label>
                <textarea
                  id="store-msg-body"
                  rows={4}
                  value={messageText}
                  onChange={(e) => {
                    setMessageText(e.target.value);
                    setMessageError(null);
                  }}
                  placeholder="Ölçü, renk seçeneği, hazırlık süresi veya kişiselleştirme hakkında sorunuzu yazabilirsiniz..."
                  className="w-full px-3 py-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                />
              </div>

              {messageError && (
                <p role="alert" className="text-xs font-medium text-[var(--theme-accent)]">
                  {messageError}
                </p>
              )}

              <p className="text-[11px] text-[var(--theme-text-muted)] leading-relaxed">
                Not: Bu önizleme ortamında mesajlar yerel oturumunuzdaki Hesabım &gt; Mesajlar alanına demo mesajlaşma olarak kaydedilir; harici sunucu gönderimi yapılmaz.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setMessageModalOpen(false)}
                  className="h-10 px-4 rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)]"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  className="h-10 px-5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] inline-flex items-center gap-2 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Mesajı Gönder</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

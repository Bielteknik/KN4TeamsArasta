import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Check,
  Heart,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  UserMinus,
  X,
} from 'lucide-react';
import {
  ArtisanStore,
  CategorySlug,
  Collection,
  Product,
} from '../types/mall';
import { isProductOutOfStock, isProductReadyInStock } from '../utils/catalogFilter';
import { FavoritesTab } from '../utils/router';
import { MediaFrame } from './MediaFrame';
import { ProductCard } from './ProductCard';

export interface LastRemovedFavoriteInfo {
  type: 'product' | 'store' | 'collection';
  id: string;
  label: string;
}

interface FavoritesPageProps {
  activeTab: FavoritesTab;
  onSelectTab: (tab: FavoritesTab) => void;
  favoriteIds: string[];
  followedStoreIds: string[];
  favoriteCollectionIds: string[];
  allProducts: Product[];
  allStores: ArtisanStore[];
  allCollections: Collection[];
  lastRemovedItem?: LastRemovedFavoriteInfo | null;
  onUndoLastRemoved?: () => void;
  onToggleFavoriteProduct: (product: Product) => void;
  onRemoveUnavailableFavoriteId: (productId: string) => void;
  onToggleFollowStore: (storeId: string) => void;
  onToggleFavoriteCollection: (collectionId: string) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onOpenStore: (storeId: string) => void;
  onSelectCategory: (slug: CategorySlug | 'all') => void;
  onBackHome: () => void;
}

type FavSortOption = 'saved' | 'price-asc' | 'price-desc' | 'newest';
type FavStockFilter = 'all' | 'ready' | 'made-to-order';

export const FavoritesPage: React.FC<FavoritesPageProps> = ({
  activeTab,
  onSelectTab,
  favoriteIds,
  followedStoreIds,
  favoriteCollectionIds,
  allProducts,
  allStores,
  allCollections,
  lastRemovedItem = null,
  onUndoLastRemoved,
  onToggleFavoriteProduct,
  onRemoveUnavailableFavoriteId,
  onToggleFollowStore,
  onToggleFavoriteCollection,
  onAddToCart,
  onSelectProduct,
  onOpenStore,
  onSelectCategory,
  onBackHome,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<FavStockFilter>('all');
  const [sortBy, setSortBy] = useState<FavSortOption>('saved');
  const [addedProductId, setAddedProductId] = useState<string | null>(null);

  // Deduplicated saved IDs preserving order
  const uniqueFavoriteIds = useMemo(
    () => Array.from(new Set(favoriteIds)),
    [favoriteIds]
  );
  const uniqueFollowedStoreIds = useMemo(
    () => Array.from(new Set(followedStoreIds)),
    [followedStoreIds]
  );
  const uniqueFavoriteCollectionIds = useMemo(
    () => Array.from(new Set(favoriteCollectionIds)),
    [favoriteCollectionIds]
  );

  // Live published product lookup (reflects real-time price & stock changes)
  const publishedProductMap = useMemo(() => {
    const map = new Map<string, Product>();
    allProducts.forEach((p) => {
      if (p.listingStatus !== 'Taslak') {
        map.set(p.id, p);
      }
    });
    return map;
  }, [allProducts]);

  // Resolved live favorite products vs unavailable/removed favorite IDs
  const favoriteProducts = useMemo(
    () =>
      uniqueFavoriteIds
        .map((id) => publishedProductMap.get(id))
        .filter((p): p is Product => Boolean(p)),
    [uniqueFavoriteIds, publishedProductMap]
  );

  const unavailableFavoriteIds = useMemo(
    () => uniqueFavoriteIds.filter((id) => !publishedProductMap.has(id)),
    [uniqueFavoriteIds, publishedProductMap]
  );

  const followedStores = useMemo(
    () =>
      uniqueFollowedStoreIds
        .map((id) => allStores.find((s) => s.id === id))
        .filter((s): s is ArtisanStore => Boolean(s)),
    [uniqueFollowedStoreIds, allStores]
  );

  const favoriteCollections = useMemo(
    () =>
      uniqueFavoriteCollectionIds
        .map((id) => allCollections.find((c) => c.id === id))
        .filter((c): c is Collection => Boolean(c)),
    [uniqueFavoriteCollectionIds, allCollections]
  );

  // Categories present within user's saved favorite products
  const savedProductCategories = useMemo(() => {
    const counts = new Map<string, number>();
    favoriteProducts.forEach((p) => {
      counts.set(p.categoryLabel, (counts.get(p.categoryLabel) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([label, count]) => ({ label, count }));
  }, [favoriteProducts]);

  // Filtered & sorted favorite products (useful as saved list grows)
  const visibleFavoriteProducts = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    const filtered = favoriteProducts.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryLabel !== categoryFilter) {
        return false;
      }
      if (stockFilter === 'ready' && !isProductReadyInStock(p)) return false;
      if (stockFilter === 'made-to-order' && p.isReadyToShip) return false;
      if (q) {
        const hay = `${p.title} ${p.storeName} ${p.artisanName} ${p.categoryLabel} ${p.subCraft}`.toLocaleLowerCase(
          'tr-TR'
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...filtered];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'newest') {
      sorted.sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)));
    }
    return sorted;
  }, [favoriteProducts, searchQuery, categoryFilter, stockFilter, sortBy]);

  const handleQuickAddToCart = (product: Product) => {
    if (isProductOutOfStock(product)) return;
    onAddToCart(product);
    setAddedProductId(product.id);
    window.setTimeout(() => {
      setAddedProductId((curr) => (curr === product.id ? null : curr));
    }, 1300);
  };

  // Discovery suggestions for empty tabs
  const suggestedProducts = useMemo(
    () =>
      allProducts
        .filter(
          (p) => p.listingStatus !== 'Taslak' && !uniqueFavoriteIds.includes(p.id)
        )
        .slice(0, 4),
    [allProducts, uniqueFavoriteIds]
  );

  const suggestedStores = useMemo(
    () =>
      allStores
        .filter((s) => !uniqueFollowedStoreIds.includes(s.id))
        .slice(0, 4),
    [allStores, uniqueFollowedStoreIds]
  );

  const suggestedCollections = useMemo(
    () =>
      allCollections.filter((c) => !uniqueFavoriteCollectionIds.includes(c.id)),
    [allCollections, uniqueFavoriteCollectionIds]
  );

  const totalProductsTabCount = favoriteProducts.length + unavailableFavoriteIds.length;
  const totalSavedCount =
    totalProductsTabCount + followedStores.length + favoriteCollections.length;

  const hasProductFiltersActive =
    searchQuery.trim().length > 0 ||
    categoryFilter !== 'all' ||
    stockFilter !== 'all' ||
    sortBy !== 'saved';

  const resetProductFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setStockFilter('all');
    setSortBy('saved');
  };

  return (
    <div className="min-h-screen bg-[var(--theme-background)] text-[var(--theme-text)] pb-16">
      {/* HEADER AREA */}
      <header className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 pt-5 pb-0">
          {/* Breadcrumb */}
          <nav
            aria-label="Sayfa konumu"
            className="flex items-center gap-1.5 text-xs text-[var(--theme-text-muted)] mb-3"
          >
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              Ana Sayfa
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[var(--theme-text)]">Favorilerim</span>
          </nav>

          {/* Title, Subtitle & Summary */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] tracking-tight">
                  Favorilerim
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs font-semibold text-[var(--theme-text)] tabular-nums">
                  {totalSavedCount} kayıt
                </span>
              </div>
              <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 leading-relaxed">
                Beğendiğin ürünleri, üreticileri ve koleksiyonları bir arada keşfet.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] hover:border-[var(--theme-primary)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] transition-colors self-start md:self-auto"
            >
              <span>ARASTA Çarşıyı Keşfet</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* 3 MAIN TABS WITH LIVE COUNTS */}
          <nav
            aria-label="Favori kategorileri"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto -mb-px"
          >
            {(
              [
                {
                  id: 'urunler' as FavoritesTab,
                  label: 'Ürünlerim',
                  count: totalProductsTabCount,
                  icon: Heart,
                },
                {
                  id: 'ureticiler' as FavoritesTab,
                  label: 'Takip Ettiğim Üreticiler',
                  count: followedStores.length,
                  icon: Store,
                },
                {
                  id: 'koleksiyonlar' as FavoritesTab,
                  label: 'Koleksiyonlarım',
                  count: favoriteCollections.length,
                  icon: Layers,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`px-3.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-colors inline-flex items-center gap-2 shrink-0 ${
                    active
                      ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
                      : 'border-transparent text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:border-[var(--theme-border)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-[6px] ${
                      active
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 pt-6 lg:pt-8 space-y-8">
        {/* INLINE UNDO BANNER WHEN AN ITEM WAS JUST REMOVED */}
        {lastRemovedItem && onUndoLastRemoved && (
          <div
            role="status"
            className="rounded-[8px] border border-[var(--theme-primary)] bg-[var(--theme-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-xs sm:text-sm text-[var(--theme-text)]">
              <strong>“{lastRemovedItem.label}”</strong>{' '}
              {lastRemovedItem.type === 'store'
                ? 'takip listenizden çıkarıldı.'
                : 'favorilerinizden çıkarıldı.'}
            </p>
            <button
              type="button"
              onClick={onUndoLastRemoved}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Geri Al</span>
            </button>
          </div>
        )}

        {/* TAB 1: ÜRÜNLERİM */}
        {activeTab === 'urunler' && (
          <section aria-label="Favori ürünlerim" className="space-y-6">
            {totalProductsTabCount === 0 ? (
              <div className="space-y-8">
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] py-14 px-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] mx-auto flex items-center justify-center text-[var(--theme-accent)]">
                    <Heart className="w-5 h-5" />
                  </div>
                  <h2 className="text-xl font-bold text-[var(--theme-text)]">
                    Henüz favori ürün eklemedin
                  </h2>
                  <p className="text-sm text-[var(--theme-text-muted)] max-w-md mx-auto leading-relaxed">
                    Beğendiğin el emeği eserleri kalp simgesine dokunarak burada biriktirebilir, fiyat ve stok durumlarını takip edip dilediğinde sepete ekleyebilirsin.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => onSelectCategory('all')}
                      className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                    >
                      El Emeği Ürünleri Keşfet
                    </button>
                  </div>
                </div>

                {suggestedProducts.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-[var(--theme-text)]">
                      İlham Alabileceğin El Emeği Ürünler
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                      {suggestedProducts.map((p) => (
                        <ProductCard
                          key={p.id}
                          product={p}
                          isFavorite={false}
                          onToggleFavorite={onToggleFavoriteProduct}
                          onAddToCart={onAddToCart}
                          onSelectProduct={onSelectProduct}
                          onOpenStore={onOpenStore}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Search, Filter & Sort Toolbar (scales cleanly as saved items grow) */}
                {favoriteProducts.length > 1 && (
                  <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-[var(--theme-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Favori ürün veya atölye ara..."
                        aria-label="Favori ürünlerde ara"
                        className="w-full pl-9 pr-8 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Aramayı temizle"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {savedProductCategories.length > 1 && (
                        <select
                          aria-label="Kategori filtresi"
                          value={categoryFilter}
                          onChange={(e) => setCategoryFilter(e.target.value)}
                          className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-medium text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                        >
                          <option value="all">
                            Tüm kategoriler ({favoriteProducts.length})
                          </option>
                          {savedProductCategories.map((c) => (
                            <option key={c.label} value={c.label}>
                              {c.label} ({c.count})
                            </option>
                          ))}
                        </select>
                      )}

                      <select
                        aria-label="Stok durumu filtresi"
                        value={stockFilter}
                        onChange={(e) => setStockFilter(e.target.value as FavStockFilter)}
                        className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-medium text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                      >
                        <option value="all">Tüm stok durumları</option>
                        <option value="ready">Stokta / Hemen Gönderim</option>
                        <option value="made-to-order">Sipariş Üzerine Üretim</option>
                      </select>

                      <select
                        aria-label="Favori ürünleri sırala"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as FavSortOption)}
                        className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                      >
                        <option value="saved">Sırala: Kayıt sırası</option>
                        <option value="price-asc">Sırala: Fiyat artan</option>
                        <option value="price-desc">Sırala: Fiyat azalan</option>
                        <option value="newest">Sırala: En yeni</option>
                      </select>

                      {hasProductFiltersActive && (
                        <button
                          type="button"
                          onClick={resetProductFilters}
                          className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4"
                        >
                          Temizle
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Live Favorite Product Cards Grid */}
                {visibleFavoriteProducts.length === 0 && unavailableFavoriteIds.length === 0 ? (
                  <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] py-12 px-6 text-center space-y-3">
                    <p className="text-base font-bold text-[var(--theme-text)]">
                      Filtrelerinle eşleşen favori ürün bulunamadı
                    </p>
                    <button
                      type="button"
                      onClick={resetProductFilters}
                      className="px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold"
                    >
                      Filtreleri Temizle
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {visibleFavoriteProducts.map((product) => {
                      const outOfStock = isProductOutOfStock(product);
                      const isJustAdded = addedProductId === product.id;

                      return (
                        <article
                          key={product.id}
                          className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between transition-colors hover:border-[var(--theme-primary)]"
                        >
                          <div>
                            <div className="relative aspect-[4/3] overflow-hidden bg-[var(--theme-surface-muted)]">
                              <button
                                type="button"
                                onClick={() => onSelectProduct(product)}
                                className="w-full h-full block text-left"
                                aria-label={`${product.title} detayına git`}
                              >
                                <MediaFrame
                                  src={product.image}
                                  alt={product.title}
                                  className="w-full h-full"
                                  imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() => onToggleFavoriteProduct(product)}
                                aria-label={`${product.title} ürününü favorilerden çıkar`}
                                title="Favorilerden çıkar"
                                className="absolute top-2.5 right-2.5 w-9 h-9 rounded-[8px] bg-[var(--theme-surface)]/95 border border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-danger)] hover:text-[var(--theme-danger)] flex items-center justify-center transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="p-4 space-y-2">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span
                                  className={`font-semibold truncate ${
                                    outOfStock
                                      ? 'text-[var(--theme-danger)]'
                                      : product.isReadyToShip
                                        ? 'text-[var(--theme-primary)]'
                                        : 'text-[var(--theme-accent)]'
                                  }`}
                                >
                                  {outOfStock
                                    ? 'Stokta Yok'
                                    : product.isReadyToShip
                                      ? typeof product.stock === 'number'
                                        ? `Stokta (${product.stock} adet)`
                                        : 'Stokta · Hemen Gönderim'
                                      : product.productionType}
                                </span>
                                <span className="text-[var(--theme-text-muted)] shrink-0">
                                  {product.subCraft}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => onSelectProduct(product)}
                                className="text-left block w-full"
                              >
                                <h2 className="text-base font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors leading-snug line-clamp-2 min-h-[2.75rem]">
                                  {product.title}
                                </h2>
                              </button>

                              <button
                                type="button"
                                onClick={() => onOpenStore(product.storeId)}
                                className="inline-flex items-center gap-1.5 text-xs text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] transition-colors max-w-full"
                              >
                                <Store className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                                <span className="underline underline-offset-4 truncate">
                                  {product.storeName}
                                </span>
                              </button>
                            </div>
                          </div>

                          <div className="px-4 pb-4 pt-3 border-t border-[var(--theme-border)] space-y-3">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="tabular-nums text-lg font-bold text-[var(--theme-text)]">
                                {product.price.toLocaleString('tr-TR')} ₺
                              </span>
                              <button
                                type="button"
                                onClick={() => onSelectProduct(product)}
                                className="text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-primary)] underline underline-offset-4"
                              >
                                Ürün Detayı
                              </button>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={outOfStock}
                                onClick={() => handleQuickAddToCart(product)}
                                className={`flex-1 h-9 px-3 rounded-[8px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                                  outOfStock
                                    ? 'bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] cursor-not-allowed'
                                    : 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] hover:bg-[var(--theme-primary-hover)]'
                                }`}
                              >
                                {isJustAdded ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Sepete Eklendi</span>
                                  </>
                                ) : (
                                  <>
                                    <ShoppingBag className="w-3.5 h-3.5" />
                                    <span>{outOfStock ? 'Stokta Yok' : 'Sepete Ekle'}</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => onToggleFavoriteProduct(product)}
                                className="h-9 px-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text-muted)] hover:border-[var(--theme-danger)] hover:text-[var(--theme-danger)] transition-colors"
                              >
                                Çıkar
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}

                    {/* Unavailable / Removed Products Cards */}
                    {unavailableFavoriteIds.map((missingId) => (
                      <article
                        key={missingId}
                        className="rounded-[8px] border border-dashed border-[var(--theme-border)] bg-[var(--theme-surface-muted)] p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2.5">
                          <div className="w-10 h-10 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center justify-center text-[var(--theme-accent)]">
                            <AlertCircle className="w-5 h-5" />
                          </div>
                          <h2 className="text-sm font-bold text-[var(--theme-text)]">
                            Ürün şu anda satışta değil
                          </h2>
                          <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
                            Daha önce favorilerine eklediğin bu ürün satıştan kaldırılmış veya yayından alınmış olabilir.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveUnavailableFavoriteId(missingId)}
                          className="h-9 w-full rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-danger)] hover:text-[var(--theme-danger)] transition-colors"
                        >
                          Favorilerden Çıkar
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* TAB 2: TAKİP ETTİĞİM ÜRETİCİLER */}
        {activeTab === 'ureticiler' && (
          <section aria-label="Takip ettiğim üreticiler" className="space-y-6">
            {followedStores.length === 0 ? (
              <div className="space-y-8">
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] py-14 px-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] mx-auto flex items-center justify-center text-[var(--theme-accent)]">
                    <Store className="w-5 h-5" />
                  </div>
                  <h2 className="text-xl font-bold text-[var(--theme-text)]">
                    Henüz takip ettiğin bir üretici yok
                  </h2>
                  <p className="text-sm text-[var(--theme-text-muted)] max-w-md mx-auto leading-relaxed">
                    Beğendiğin atölyeleri takip ederek yeni çıkan el emeği ürünlerine ve koleksiyonlarına buradan kolayca ulaşabilirsin.
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => onSelectCategory('all')}
                      className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                    >
                      Atölyeleri ve Ürünleri Keşfet
                    </button>
                  </div>
                </div>

                {suggestedStores.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-lg font-bold text-[var(--theme-text)]">
                      Keşfedebileceğin Üretici Atölyeleri
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                      {suggestedStores.map((st) => (
                        <div
                          key={st.id}
                          className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 flex flex-col justify-between gap-4"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-14 h-14 rounded-[8px] overflow-hidden border border-[var(--theme-border)] shrink-0">
                              <MediaFrame
                                src={st.profileImage}
                                alt={st.storeName}
                                className="w-full h-full"
                                imgClassName="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                                {st.storeName}
                              </p>
                              <p className="text-xs text-[var(--theme-text-muted)] truncate">
                                {st.artisanName}
                              </p>
                              {st.city && (
                                <p className="text-[11px] text-[var(--theme-accent)] mt-0.5 truncate">
                                  {st.city}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onToggleFollowStore(st.id)}
                              className="flex-1 h-9 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                            >
                              Takip Et
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenStore(st.id)}
                              className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)]"
                            >
                              Mağaza
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {followedStores.map((store) => {
                  const storeActiveProducts = allProducts.filter(
                    (p) => p.storeId === store.id && p.listingStatus !== 'Taslak'
                  );
                  const storeNewProducts = storeActiveProducts
                    .filter((p) => p.isNew)
                    .slice(0, 3);

                  return (
                    <article
                      key={store.id}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-4">
                        {/* Producer Identity */}
                        <div className="flex items-start gap-4">
                          <button
                            type="button"
                            onClick={() => onOpenStore(store.id)}
                            className="w-16 h-16 sm:w-20 sm:h-20 rounded-[8px] overflow-hidden border border-[var(--theme-border)] shrink-0 bg-[var(--theme-surface-muted)]"
                          >
                            <MediaFrame
                              src={store.profileImage}
                              alt={store.storeName}
                              className="w-full h-full"
                              imgClassName="w-full h-full object-cover"
                            />
                          </button>

                          <div className="min-w-0 flex-1 space-y-1">
                            <button
                              type="button"
                              onClick={() => onOpenStore(store.id)}
                              className="text-left block max-w-full"
                            >
                              <h2 className="text-lg font-bold text-[var(--theme-text)] hover:text-[var(--theme-primary)] transition-colors truncate">
                                {store.storeName}
                              </h2>
                            </button>
                            <p className="text-xs font-medium text-[var(--theme-accent)] truncate">
                              {store.artisanName} · {store.title}
                            </p>
                            {store.city && (
                              <p className="text-xs text-[var(--theme-text-muted)] inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                                <span>{store.city}</span>
                              </p>
                            )}
                            <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2 pt-0.5 leading-relaxed">
                              {store.specialty}
                            </p>
                          </div>
                        </div>

                        {/* Latest / New Products from Followed Artisan (only if available) */}
                        {storeNewProducts.length > 0 && (
                          <div className="pt-3 border-t border-[var(--theme-border)] space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-[var(--theme-text)]">
                                Yeni Çıkan Ürünler ({storeNewProducts.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => onOpenStore(store.id)}
                                className="text-[11px] font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4"
                              >
                                Tümünü Gör ({storeActiveProducts.length})
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              {storeNewProducts.map((np) => (
                                <button
                                  key={np.id}
                                  type="button"
                                  onClick={() => onSelectProduct(np)}
                                  className="group flex sm:flex-col items-center sm:items-stretch gap-2.5 sm:gap-1.5 p-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] hover:border-[var(--theme-primary)] transition-colors text-left"
                                >
                                  <div className="w-14 h-12 sm:w-full sm:aspect-[4/3] rounded-[6px] overflow-hidden shrink-0 bg-[var(--theme-surface-muted)]">
                                    <MediaFrame
                                      src={np.image}
                                      alt={np.title}
                                      className="w-full h-full"
                                      imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] line-clamp-1">
                                      {np.title}
                                    </p>
                                    <p className="text-[11px] font-bold text-[var(--theme-text-muted)] tabular-nums">
                                      {np.price.toLocaleString('tr-TR')} ₺
                                    </p>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Actions Row */}
                      <div className="pt-3 border-t border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenStore(store.id)}
                          className="h-9 px-4 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Mağazayı Ziyaret Et</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleFollowStore(store.id)}
                          className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text-muted)] hover:border-[var(--theme-danger)] hover:text-[var(--theme-danger)] inline-flex items-center gap-1.5 transition-colors"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>Takipten Çık</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: KOLEKSİYONLARIM */}
        {activeTab === 'koleksiyonlar' && (
          <section aria-label="Favori koleksiyonlarım" className="space-y-8">
            {favoriteCollections.length === 0 ? (
              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] py-14 px-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] mx-auto flex items-center justify-center text-[var(--theme-accent)]">
                  <Layers className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-[var(--theme-text)]">
                  Henüz favori koleksiyonun yok
                </h2>
                <p className="text-sm text-[var(--theme-text-muted)] max-w-md mx-auto leading-relaxed">
                  İlgini çeken tematik el emeği koleksiyonlarını kaydederek daha sonra tek tıkla geri dönebilirsin.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {favoriteCollections.map((col) => {
                  const liveCount = allProducts.filter(
                    (p) =>
                      p.categorySlug === col.categorySlug &&
                      p.listingStatus !== 'Taslak'
                  ).length;

                  return (
                    <article
                      key={col.id}
                      className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between transition-colors hover:border-[var(--theme-primary)]"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => onSelectCategory(col.categorySlug)}
                          className="block w-full aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]"
                        >
                          <MediaFrame
                            src={col.image}
                            alt={col.title}
                            className="w-full h-full"
                            imgClassName="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        </button>

                        <div className="p-5 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[var(--theme-accent)] truncate">
                              {col.season}
                            </span>
                            <span className="text-[var(--theme-text-muted)] tabular-nums shrink-0 font-medium">
                              {liveCount || col.itemCount} ürün
                            </span>
                          </div>
                          <h2 className="text-base sm:text-lg font-bold text-[var(--theme-text)] leading-snug">
                            {col.title}
                          </h2>
                          <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] leading-relaxed line-clamp-2">
                            {col.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="px-5 pb-5 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectCategory(col.categorySlug)}
                          className="h-9 px-4 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Koleksiyonu Görüntüle</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleFavoriteCollection(col.id)}
                          className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] text-xs font-medium text-[var(--theme-text-muted)] hover:border-[var(--theme-danger)] hover:text-[var(--theme-danger)] transition-colors"
                        >
                          Favorilerden Çıkar
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Discoverable Collections to Save */}
            {suggestedCollections.length > 0 && (
              <div className="pt-6 border-t border-[var(--theme-border)] space-y-4">
                <h3 className="text-lg font-bold text-[var(--theme-text)]">
                  Keşfedebileceğin Diğer Koleksiyonlar
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {suggestedCollections.map((col) => {
                    const liveCount = allProducts.filter(
                      (p) =>
                        p.categorySlug === col.categorySlug &&
                        p.listingStatus !== 'Taslak'
                    ).length;

                    return (
                      <div
                        key={col.id}
                        className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 flex gap-4 items-center"
                      >
                        <div className="w-20 h-20 rounded-[8px] overflow-hidden shrink-0 bg-[var(--theme-surface-muted)]">
                          <MediaFrame
                            src={col.image}
                            alt={col.title}
                            className="w-full h-full"
                            imgClassName="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p className="text-sm font-bold text-[var(--theme-text)] line-clamp-1">
                            {col.title}
                          </p>
                          <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                            {liveCount || col.itemCount} ürün · {col.season}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onToggleFavoriteCollection(col.id)}
                              className="px-3 py-1.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors inline-flex items-center gap-1"
                            >
                              <Heart className="w-3.5 h-3.5" />
                              <span>Favorilere Ekle</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectCategory(col.categorySlug)}
                              className="text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-primary)]"
                            >
                              İncele
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* HONEST LOCAL PERSISTENCE NOTE */}
        <p className="pt-4 border-t border-[var(--theme-border)] text-xs text-[var(--theme-text-muted)]">
          Favori ürünleriniz, takip ettiğiniz üreticiler ve koleksiyon kayıtlarınız bu tarayıcıdaki yerel oturumunuzda saklanır.
        </p>
      </div>
    </div>
  );
};

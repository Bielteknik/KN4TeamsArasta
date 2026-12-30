import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Clock,
  Compass,
  FolderOpen,
  Heart,
  History,
  Layers,
  MapPin,
  Search,
  Sparkles,
  Store,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  ArtisanStore,
  CategoryItem,
  CategorySlug,
  CraftLearningItem,
  EditorialStory,
  Product,
} from '../types/mall';
import { CATEGORIES } from '../data/mallData';
import { USE_BACKEND_CATALOG } from '../services/catalogApi';
import {
  getSearchSuggestionsApi,
  mapUnifiedResponseToMarketplaceResults,
  searchMarketplaceApi,
  USE_BACKEND_SEARCH,
} from '../services/searchApi';
import { SearchScopeTab } from '../utils/router';
import {
  EDITORIAL_POPULAR_SEARCH_TERMS,
  getQuerySuggestions,
  MarketplaceSearchResults,
  runMarketplaceSearch,
  SearchSortOption,
  sortSearchProducts,
} from '../utils/marketplaceSearch';
import { MediaFrame } from './MediaFrame';
import { ProductCard } from './ProductCard';

interface SearchResultsPageProps {
  query: string;
  activeScope: SearchScopeTab;
  categories?: CategoryItem[];
  products: Product[];
  stores: ArtisanStore[];
  stories: EditorialStory[];
  workshops: CraftLearningItem[];
  favoriteIds: string[];
  followedStoreIds: string[];
  favoriteCollectionIds: string[];
  searchHistory: string[];
  onSearchSubmit: (nextQuery: string, nextScope?: SearchScopeTab) => void;
  onScopeChange: (nextScope: SearchScopeTab) => void;
  onRemoveSearchTerm: (term: string) => void;
  onClearSearchHistory: () => void;
  onToggleFavorite: (product: Product) => void;
  onToggleFollowStore: (storeId: string) => void;
  onToggleFavoriteCollection: (collectionId: string) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onSelectCategory: (slug: CategorySlug) => void;
  onOpenStore: (storeId: string) => void;
  onOpenStory: (slug: string) => void;
  onOpenWorkshop: (slug: string) => void;
  onBackHome: () => void;
}

export const SearchResultsPage: React.FC<SearchResultsPageProps> = ({
  query,
  activeScope,
  categories,
  products,
  stores,
  stories,
  workshops,
  favoriteIds,
  followedStoreIds,
  favoriteCollectionIds,
  searchHistory,
  onSearchSubmit,
  onScopeChange,
  onRemoveSearchTerm,
  onClearSearchHistory,
  onToggleFavorite,
  onToggleFollowStore,
  onToggleFavoriteCollection,
  onAddToCart,
  onSelectProduct,
  onSelectCategory,
  onOpenStore,
  onOpenStory,
  onOpenWorkshop,
  onBackHome,
}) => {
  const [inputValue, setInputValue] = useState(query);
  const [sortBy, setSortBy] = useState<SearchSortOption>('relevance');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [minPriceTl, setMinPriceTl] = useState('');
  const [maxPriceTl, setMaxPriceTl] = useState('');
  const [page, setPage] = useState(1);
  const [backendResults, setBackendResults] = useState<MarketplaceSearchResults | null>(null);
  const [backendCounts, setBackendCounts] = useState<Record<string, number>>({});
  const [backendTotalPages, setBackendTotalPages] = useState(0);
  const [backendSuggestions, setBackendSuggestions] = useState<string[]>([]);
  const [backendPopularTerms, setBackendPopularTerms] = useState<string[]>([]);
  const [backendStatus, setBackendStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [backendError, setBackendError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const requestSeqRef = useRef(0);

  // Keep input synchronized with URL query changes (e.g. browser back/forward)
  useEffect(() => {
    setInputValue(query);
    setPage(1);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [activeScope, categoryFilter, minPriceTl, maxPriceTl, sortBy]);

  useEffect(() => {
    if (!USE_BACKEND_SEARCH) return;
    const trimmed = query.trim();
    const hasFilter = Boolean(categoryFilter || minPriceTl || maxPriceTl || activeScope !== 'all');
    if (trimmed.length === 1 && !hasFilter) {
      setBackendResults(null);
      setBackendStatus('idle');
      setBackendError(null);
      return;
    }

    const controller = new AbortController();
    const seq = ++requestSeqRef.current;

    const timer = window.setTimeout(async () => {
      if (trimmed.length === 0 && !hasFilter) {
        try {
          const sug = await getSearchSuggestionsApi('', 6, controller.signal);
          if (seq !== requestSeqRef.current) return;
          setBackendPopularTerms(sug.popularSearches);
        } catch {
          // Ignore silent popular suggestion error on initial /arama load
        }
        return;
      }

      const contentTypeParam =
        activeScope === 'products'
          ? 'product'
          : activeScope === 'stores' || activeScope === 'artisans'
          ? 'store'
          : activeScope === 'collections'
          ? 'collection'
          : activeScope === 'stories'
          ? 'story'
          : activeScope === 'workshops'
          ? 'workshop'
          : 'all';

      const minKurus = minPriceTl.trim() ? Math.max(0, Math.round(Number(minPriceTl) * 100)) : undefined;
      const maxKurus = maxPriceTl.trim() ? Math.max(0, Math.round(Number(maxPriceTl) * 100)) : undefined;

      setBackendStatus('loading');
      setBackendError(null);
      try {
        const [searchRes, sugRes] = await Promise.all([
          searchMarketplaceApi(
            {
              query: trimmed || undefined,
              contentType: contentTypeParam,
              category: categoryFilter || undefined,
              minPriceKurus: Number.isFinite(minKurus) ? minKurus : undefined,
              maxPriceKurus: Number.isFinite(maxKurus) ? maxKurus : undefined,
              sort: sortBy,
              page,
              pageSize: 12,
            },
            controller.signal
          ),
          trimmed
            ? getSearchSuggestionsApi(trimmed, 6, controller.signal)
            : Promise.resolve(null),
        ]);
        if (seq !== requestSeqRef.current) return;
        setBackendResults(
          mapUnifiedResponseToMarketplaceResults(searchRes, {
            products,
            stores,
            categories,
            stories,
            workshops,
          })
        );
        setBackendCounts(searchRes.countsByType ?? {});
        setBackendTotalPages(searchRes.totalPages ?? 0);
        if (sugRes) {
          setBackendSuggestions(sugRes.suggestions.map((s) => s.text));
          if (sugRes.popularSearches.length > 0) {
            setBackendPopularTerms(sugRes.popularSearches);
          }
        }
        setBackendStatus('success');
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        setBackendStatus('error');
        setBackendError(
          err instanceof Error ? err.message : 'Arama sonuçları şu anda yüklenemedi.'
        );
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    query,
    activeScope,
    categoryFilter,
    minPriceTl,
    maxPriceTl,
    sortBy,
    page,
    retryToken,
    products,
    stores,
    categories,
    stories,
    workshops,
  ]);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.listingStatus !== 'Taslak'),
    [products]
  );

  const results = useMemo(() => {
    if (USE_BACKEND_SEARCH) {
      return (
        backendResults ?? {
          products: [],
          categories: [],
          artisans: [],
          stores: [],
          collections: [],
          stories: [],
          workshops: [],
          totalCount: 0,
        }
      );
    }
    return runMarketplaceSearch(query, { products, stores, stories, workshops });
  }, [backendResults, query, products, stores, stories, workshops]);

  const sortedProducts = useMemo(() => {
    if (USE_BACKEND_SEARCH) {
      return results.products;
    }
    return sortSearchProducts(results.products, sortBy);
  }, [results.products, sortBy]);

  const querySuggestions = useMemo(() => {
    if (USE_BACKEND_SEARCH) {
      return backendSuggestions;
    }
    return getQuerySuggestions(query);
  }, [backendSuggestions, query]);

  const popularProducts = useMemo(
    () => publishedProducts.filter((p) => p.isNew || p.isReadyToShip).slice(0, 4),
    [publishedProducts]
  );

  const featuredStores = useMemo(() => stores.slice(0, 4), [stores]);

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;

  const totalFromBackendCounts = Object.values(backendCounts).reduce((a, b) => a + b, 0);
  const scopeTabs: { key: SearchScopeTab; label: string; count: number }[] = USE_BACKEND_SEARCH
    ? [
        { key: 'all', label: 'Tümü', count: totalFromBackendCounts || results.totalCount },
        { key: 'products', label: 'Ürünler', count: backendCounts.product ?? results.products.length },
        { key: 'stores', label: 'Mağazalar', count: backendCounts.store ?? results.stores.length },
        { key: 'collections', label: 'Koleksiyonlar', count: backendCounts.collection ?? results.collections.length },
        { key: 'stories', label: 'Hikâyeler', count: (backendCounts.story ?? 0) + (backendCounts.editorial ?? 0) + (backendCounts.campaign ?? 0) || results.stories.length },
        { key: 'workshops', label: 'Atölyeler', count: backendCounts.workshop ?? results.workshops.length },
      ]
    : [
        { key: 'all', label: 'Tümü', count: results.totalCount },
        { key: 'products', label: 'Ürünler', count: results.products.length },
        { key: 'categories', label: 'Kategoriler', count: results.categories.length },
        { key: 'artisans', label: 'Üreticiler', count: results.artisans.length },
        { key: 'stores', label: 'Mağazalar', count: results.stores.length },
        { key: 'collections', label: 'Koleksiyonlar', count: results.collections.length },
        { key: 'stories', label: 'Hikâyeler', count: results.stories.length },
        { key: 'workshops', label: 'Atölyeler', count: results.workshops.length },
      ];

  const activeScopeCount =
    scopeTabs.find((t) => t.key === activeScope)?.count ?? results.totalCount;

  const showSection = (key: Exclude<SearchScopeTab, 'all'>) =>
    activeScope === 'all' || activeScope === key;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(inputValue.trim(), activeScope);
  };

  const handleApplySuggestion = (term: string) => {
    setInputValue(term);
    onSearchSubmit(term, 'all');
  };

  const handleClearSearch = () => {
    setInputValue('');
    setSortBy('relevance');
    onSearchSubmit('', 'all');
  };

  const showProductSort =
    hasQuery &&
    results.products.length > 1 &&
    (activeScope === 'all' || activeScope === 'products');

  return (
    <div className="min-h-screen bg-[var(--theme-background)] text-[var(--theme-text)] pb-20">
      {/* Top Search Header Band */}
      <section className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 py-7 sm:py-9 space-y-5">
          {/* Breadcrumb */}
          <nav aria-label="Sayfa yolu" className="flex items-center gap-2 text-xs text-[var(--theme-text-muted)]">
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              Ana Sayfa
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[var(--theme-text)]">Arama</span>
          </nav>

          {/* Heading & Result Count */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[var(--theme-accent)]">
                ARASTA Keşif ve Arama
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--theme-text)] text-balance">
                {hasQuery
                  ? `“${trimmedQuery}” için arama sonuçları`
                  : 'El emeği ürünleri, üreticileri ve hikâyeleri keşfet'}
              </h1>
              {hasQuery && (
                <p className="text-sm text-[var(--theme-text-muted)] tabular-nums">
                  Toplam <strong className="text-[var(--theme-text)]">{results.totalCount}</strong> sonuç bulundu
                  {activeScope !== 'all' && (
                    <>
                      {' · '}
                      <span>
                        Seçili filtre: {scopeTabs.find((t) => t.key === activeScope)?.label} ({activeScopeCount})
                      </span>
                    </>
                  )}
                </p>
              )}
            </div>

            {/* Search Input Box */}
            <form
              onSubmit={handleFormSubmit}
              className="w-full lg:max-w-xl flex items-center gap-2"
            >
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--theme-accent)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ürün, zanaat, malzeme, üretici, koleksiyon veya hikâye..."
                  aria-label="Arama terimi"
                  className="w-full h-11 pl-10 pr-9 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-sm text-[var(--theme-text)] placeholder-[var(--theme-text-muted)] focus:outline-none focus:border-[var(--theme-primary)]"
                />
                {inputValue && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Aramayı temizle"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[6px] flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="h-11 px-5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap shrink-0"
              >
                Ara
              </button>
            </form>
          </div>

          {/* Content Type Filter Bar & Sort Control */}
          {hasQuery && (
            <div className="pt-2 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="İçerik türü filtreleri"
                className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 -mx-1 px-1"
              >
                {scopeTabs.map((tab) => {
                  const isActive = activeScope === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onScopeChange(tab.key)}
                      className={`px-3.5 py-2 min-h-[38px] rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                        isActive
                          ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                          : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-text)]'
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  );
                })}
              </div>

              {showProductSort && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {USE_BACKEND_SEARCH && (categories ?? []).length > 0 && (
                    <select
                      aria-label="Kategori filtresi"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                    >
                      <option value="">Tüm Kategoriler</option>
                      {(categories ?? []).map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  )}
                  {USE_BACKEND_SEARCH && (
                    <>
                      <input
                        type="number"
                        min={0}
                        value={minPriceTl}
                        onChange={(e) => setMinPriceTl(e.target.value)}
                        placeholder="Min ₺"
                        aria-label="Minimum fiyat"
                        className="w-20 h-9 px-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)]"
                      />
                      <input
                        type="number"
                        min={0}
                        value={maxPriceTl}
                        onChange={(e) => setMaxPriceTl(e.target.value)}
                        placeholder="Max ₺"
                        aria-label="Maksimum fiyat"
                        className="w-20 h-9 px-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)]"
                      />
                    </>
                  )}
                  <label
                    htmlFor="search-sort-select"
                    className="text-xs font-medium text-[var(--theme-text-muted)] whitespace-nowrap"
                  >
                    Sırala:
                  </label>
                  <select
                    id="search-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SearchSortOption)}
                    className="h-9 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
                  >
                    <option value="relevance">En İlgili</option>
                    <option value="newest">En Yeni</option>
                    <option value="price-asc">Fiyat: Düşükten Yükseğe</option>
                    <option value="price-desc">Fiyat: Yüksekten Düşüğe</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Main Content Container */}
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 pt-8 space-y-10">
        {USE_BACKEND_SEARCH && hasQuery && backendStatus === 'loading' && (
          <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-4 text-sm text-[var(--theme-text-muted)]">
            Arama sonuçları yükleniyor...
          </div>
        )}
        {USE_BACKEND_SEARCH && hasQuery && backendStatus === 'error' && backendError && (
          <div className="rounded-[8px] border border-[var(--theme-danger)]/40 bg-[var(--theme-surface)] px-4 py-3 flex items-center justify-between gap-3 text-sm text-[var(--theme-danger)]">
            <span>{backendError}</span>
            <button
              type="button"
              onClick={() => setRetryToken((t) => t + 1)}
              className="px-3.5 py-1.5 rounded-[8px] border border-[var(--theme-border)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)]"
            >
              Tekrar Dene
            </button>
          </div>
        )}
        {USE_BACKEND_SEARCH && hasQuery && backendTotalPages > 1 && (
          <div className="flex items-center justify-between gap-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-2.5 text-xs">
            <span className="text-[var(--theme-text-muted)] tabular-nums">
              Sayfa {page} / {backendTotalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] font-semibold disabled:opacity-40"
              >
                Önceki
              </button>
              <button
                type="button"
                disabled={page >= backendTotalPages}
                onClick={() => setPage((p) => Math.min(backendTotalPages, p + 1))}
                className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] font-semibold disabled:opacity-40"
              >
                Sonraki
              </button>
            </div>
          </div>
        )}
        {!hasQuery ? (
          /* Initial Discovery View when visiting /arama with no query */
          <div className="space-y-10">
            {/* Recent Searches */}
            {searchHistory.length > 0 && (
              <section aria-label="Son aramalarım" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[var(--theme-accent)]" />
                    <h2 className="text-sm font-bold text-[var(--theme-text)]">
                      Son Aramalarım
                    </h2>
                    <span className="text-xs text-[var(--theme-text-muted)]">
                      · Bu tarayıcıda saklanır
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onClearSearchHistory}
                    className="text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Geçmişi Temizle</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {searchHistory.map((term) => (
                    <div
                      key={term}
                      className="inline-flex items-center rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => handleApplySuggestion(term)}
                        className="px-3.5 py-2 min-h-[40px] text-xs font-medium text-[var(--theme-text)] hover:text-[var(--theme-primary)]"
                      >
                        {term}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveSearchTerm(term)}
                        aria-label={`${term} aramasını geçmişten sil`}
                        className="px-2.5 py-2 min-h-[40px] text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] border-l border-[var(--theme-border)]"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Editorial Popular Searches */}
            <section aria-label="Popüler aramalar" className="space-y-3">
              <div className="flex items-baseline gap-2">
                <Sparkles className="w-4 h-4 text-[var(--theme-accent)] self-center" />
                <h2 className="text-sm font-bold text-[var(--theme-text)]">
                  Popüler Aramalar
                </h2>
                <span className="text-xs text-[var(--theme-text-muted)]">
                  · Editoryal seçki
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(USE_BACKEND_SEARCH && backendPopularTerms.length > 0
                  ? backendPopularTerms
                  : EDITORIAL_POPULAR_SEARCH_TERMS
                ).map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handleApplySuggestion(term)}
                    className="px-4 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)] transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>

            {/* Featured Categories */}
            <section aria-label="Öne çıkan kategoriler" className="space-y-4">
              <h2 className="text-lg font-bold text-[var(--theme-text)]">
                Öne Çıkan Kategoriler
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(categories ?? (USE_BACKEND_CATALOG ? [] : CATEGORIES)).map((cat) => {
                  const liveCount = publishedProducts.filter(
                    (p) => p.categorySlug === cat.slug
                  ).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onSelectCategory(cat.slug)}
                      className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 text-left hover:border-[var(--theme-primary)] transition-colors flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors">
                          {cat.name}
                        </span>
                        <span className="text-xs font-semibold text-[var(--theme-accent)] tabular-nums shrink-0">
                          {liveCount} ürün
                        </span>
                      </div>
                      <p className="text-xs text-[var(--theme-text-muted)] line-clamp-1">
                        {cat.featuredCrafts.join(' · ')}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Recommended Products */}
            <section aria-label="Önerilen ürünler" className="space-y-4">
              <h2 className="text-lg font-bold text-[var(--theme-text)]">
                Önerilen Ürünler
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {popularProducts.map((prod) => (
                  <ProductCard
                    key={prod.id}
                    product={prod}
                    isFavorite={favoriteIds.includes(prod.id)}
                    onToggleFavorite={onToggleFavorite}
                    onAddToCart={onAddToCart}
                    onSelectProduct={onSelectProduct}
                    onOpenStore={onOpenStore}
                  />
                ))}
              </div>
            </section>

            {/* Discoverable Producers */}
            <section aria-label="Keşfedilecek üreticiler" className="space-y-4">
              <h2 className="text-lg font-bold text-[var(--theme-text)]">
                Keşfedilecek Üreticiler
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {featuredStores.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onOpenStore(st.id)}
                    className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 text-left hover:border-[var(--theme-primary)] transition-colors flex items-center gap-3.5"
                  >
                    <MediaFrame
                      src={st.profileImage}
                      alt={st.storeName}
                      className="w-14 h-14 rounded-[8px] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] truncate">
                        {st.storeName}
                      </p>
                      <p className="text-xs text-[var(--theme-text-muted)] line-clamp-1 mt-0.5">
                        {st.specialty}
                      </p>
                      <p className="text-[11px] font-semibold text-[var(--theme-accent)] mt-0.5">
                        {st.city}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : results.totalCount === 0 ? (
          /* Zero Results Discovery State */
          <div className="space-y-10">
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-7 sm:p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] mx-auto flex items-center justify-center text-[var(--theme-accent)]">
                <Search className="w-5 h-5" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                Aradığın içerik henüz bulunamadı
              </h2>
              <p className="text-sm text-[var(--theme-text-muted)] max-w-xl mx-auto leading-relaxed">
                “{trimmedQuery}” için eşleşen ürün, üretici, koleksiyon, hikâye veya atölye bulunamadı. Yazımını kontrol edebilir, daha genel bir zanaat terimi deneyebilir ya da aşağıdaki önerilerden devam edebilirsin.
              </p>

              {/* Suggestions */}
              <div className="pt-1 flex flex-wrap justify-center gap-2">
                {querySuggestions.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handleApplySuggestion(term)}
                    className="px-4 py-2 min-h-[40px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)] transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="px-5 py-2.5 min-h-[42px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                >
                  Aramayı Temizle
                </button>
              </div>
            </div>

            {/* Related Categories */}
            <section className="space-y-4">
              <h3 className="text-lg font-bold text-[var(--theme-text)]">
                İlgili Kategoriler
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(categories ?? (USE_BACKEND_CATALOG ? [] : CATEGORIES)).slice(0, 4).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(cat.slug)}
                    className="flex items-center justify-between gap-2 p-4 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                        {cat.name}
                      </p>
                      <p className="text-xs text-[var(--theme-text-muted)] truncate mt-0.5">
                        {cat.featuredCrafts.slice(0, 2).join(' · ')}
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                  </button>
                ))}
              </div>
            </section>

            {/* Popular Products */}
            <section className="space-y-4">
              <h3 className="text-lg font-bold text-[var(--theme-text)]">
                Popüler Ürünler
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {popularProducts.map((prod) => (
                  <ProductCard
                    key={prod.id}
                    product={prod}
                    isFavorite={favoriteIds.includes(prod.id)}
                    onToggleFavorite={onToggleFavorite}
                    onAddToCart={onAddToCart}
                    onSelectProduct={onSelectProduct}
                    onOpenStore={onOpenStore}
                  />
                ))}
              </div>
            </section>

            {/* Featured Producers */}
            <section className="space-y-4">
              <h3 className="text-lg font-bold text-[var(--theme-text)]">
                Öne Çıkan Üreticiler
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {featuredStores.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onOpenStore(st.id)}
                    className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 text-left hover:border-[var(--theme-primary)] transition-colors flex items-center gap-3.5"
                  >
                    <MediaFrame
                      src={st.profileImage}
                      alt={st.storeName}
                      className="w-14 h-14 rounded-[8px] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] truncate">
                        {st.storeName}
                      </p>
                      <p className="text-xs text-[var(--theme-text-muted)] line-clamp-1 mt-0.5">
                        {st.specialty}
                      </p>
                      <p className="text-[11px] font-semibold text-[var(--theme-accent)] mt-0.5">
                        {st.city}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : activeScope !== 'all' && activeScopeCount === 0 ? (
          /* Selected Content Type Tab Has 0 Matches, But Other Types Do */
          <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-8 text-center space-y-4">
            <h2 className="text-lg font-bold text-[var(--theme-text)]">
              Bu içerik türünde “{trimmedQuery}” için eşleşme bulunamadı
            </h2>
            <p className="text-sm text-[var(--theme-text-muted)]">
              Diğer içerik türlerinde toplam <strong className="text-[var(--theme-text)]">{results.totalCount}</strong> sonuç var.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onScopeChange('all')}
                className="px-4 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
              >
                Tüm Sonuçları Gör ({results.totalCount})
              </button>
              {scopeTabs
                .filter((t) => t.key !== 'all' && t.count > 0)
                .map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => onScopeChange(t.key)}
                    className="px-3.5 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] tabular-nums"
                  >
                    {t.label} ({t.count})
                  </button>
                ))}
            </div>
          </div>
        ) : (
          /* Active Grouped / Filtered Results */
          <div className="space-y-11">
            {/* 1. ÜRÜNLER */}
            {showSection('products') && sortedProducts.length > 0 && (
              <section aria-label="Ürün sonuçları" className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[var(--theme-text)] inline-flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-[var(--theme-accent)]" />
                    <span>Ürünler</span>
                    <span className="text-sm font-semibold text-[var(--theme-text-muted)] tabular-nums">
                      ({sortedProducts.length})
                    </span>
                  </h2>
                  {activeScope === 'all' && sortedProducts.length > 8 && (
                    <button
                      type="button"
                      onClick={() => onScopeChange('products')}
                      className="text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tüm ürünleri gör</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {(activeScope === 'products'
                    ? sortedProducts
                    : sortedProducts.slice(0, 8)
                  ).map((prod) => (
                    <ProductCard
                      key={prod.id}
                      product={prod}
                      isFavorite={favoriteIds.includes(prod.id)}
                      onToggleFavorite={onToggleFavorite}
                      onAddToCart={onAddToCart}
                      onSelectProduct={onSelectProduct}
                      onOpenStore={onOpenStore}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* 2. KATEGORİLER VE ALT KATEGORİLER */}
            {showSection('categories') && results.categories.length > 0 && (
              <section aria-label="Kategori sonuçları" className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[var(--theme-text)] inline-flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[var(--theme-accent)]" />
                    <span>Kategoriler ve Alt Kategoriler</span>
                    <span className="text-sm font-semibold text-[var(--theme-text-muted)] tabular-nums">
                      ({results.categories.length})
                    </span>
                  </h2>
                  {activeScope === 'all' && results.categories.length > 4 && (
                    <button
                      type="button"
                      onClick={() => onScopeChange('categories')}
                      className="text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü gör</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {(activeScope === 'categories'
                    ? results.categories
                    : results.categories.slice(0, 4)
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onSelectCategory(cat.slug)}
                      className="group rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 text-left hover:border-[var(--theme-primary)] transition-colors flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-sm font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors">
                            {cat.name}
                          </h3>
                          <span className="text-xs font-semibold text-[var(--theme-accent)] tabular-nums shrink-0">
                            {cat.productCount} ürün
                          </span>
                        </div>
                        <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2">
                          {cat.subtitle}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[var(--theme-primary)] inline-flex items-center gap-1">
                        <span>Kategoriyi incele</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* 3. ÜRETİCİLER */}
            {showSection('artisans') && results.artisans.length > 0 && (
              <section aria-label="Üretici sonuçları" className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[var(--theme-text)] inline-flex items-center gap-2">
                    <User className="w-4 h-4 text-[var(--theme-accent)]" />
                    <span>Üreticiler</span>
                    <span className="text-sm font-semibold text-[var(--theme-text-muted)] tabular-nums">
                      ({results.artisans.length})
                    </span>
                  </h2>
                  {activeScope === 'all' && results.artisans.length > 4 && (
                    <button
                      type="button"
                      onClick={() => onScopeChange('artisans')}
                      className="text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü gör</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(activeScope === 'artisans'
                    ? results.artisans
                    : results.artisans.slice(0, 4)
                  ).map((artisan) => {
                    const isFollowing = followedStoreIds.includes(artisan.id);
                    return (
                      <article
                        key={`artisan-${artisan.id}`}
                        className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start gap-3.5">
                          <button
                            type="button"
                            onClick={() => onOpenStore(artisan.id)}
                            className="w-16 h-16 rounded-[8px] overflow-hidden border border-[var(--theme-border)] shrink-0"
                          >
                            <MediaFrame
                              src={artisan.profileImage}
                              alt={artisan.artisanName}
                              className="w-full h-full"
                            />
                          </button>
                          <div className="min-w-0 flex-1 space-y-1">
                            <button
                              type="button"
                              onClick={() => onOpenStore(artisan.id)}
                              className="text-left text-base font-bold text-[var(--theme-text)] hover:text-[var(--theme-primary)] truncate block max-w-full"
                            >
                              {artisan.artisanName}
                            </button>
                            <p className="text-xs font-semibold text-[var(--theme-accent)] truncate">
                              {artisan.storeName} · {artisan.title}
                            </p>
                            <p className="text-xs text-[var(--theme-text-muted)] inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span>{artisan.city}</span>
                            </p>
                            <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2">
                              {artisan.specialty}
                            </p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenStore(artisan.id)}
                            className="h-9 px-3.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] inline-flex items-center gap-1.5"
                          >
                            <span>Mağazaya Git</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFollowStore(artisan.id)}
                            className={`h-9 px-3 rounded-[8px] border text-xs font-semibold transition-colors ${
                              isFollowing
                                ? 'border-[var(--theme-primary)] bg-[var(--theme-surface-muted)] text-[var(--theme-primary)]'
                                : 'border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                            }`}
                          >
                            {isFollowing ? 'Takip Ediliyor' : 'Takip Et'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 4. MAĞAZALAR */}
            {showSection('stores') && results.stores.length > 0 && (
              <section aria-label="Mağaza sonuçları" className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[var(--theme-text)] inline-flex items-center gap-2">
                    <Store className="w-4 h-4 text-[var(--theme-accent)]" />
                    <span>Mağazalar</span>
                    <span className="text-sm font-semibold text-[var(--theme-text-muted)] tabular-nums">
                      ({results.stores.length})
                    </span>
                  </h2>
                  {activeScope === 'all' && results.stores.length > 4 && (
                    <button
                      type="button"
                      onClick={() => onScopeChange('stores')}
                      className="text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü gör</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {(activeScope === 'stores'
                    ? results.stores
                    : results.stores.slice(0, 3)
                  ).map((store) => {
                    const storeProdCount = publishedProducts.filter(
                      (p) => p.storeId === store.id
                    ).length;
                    return (
                      <article
                        key={`store-${store.id}`}
                        className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => onOpenStore(store.id)}
                            className="block w-full aspect-[16/9] overflow-hidden bg-[var(--theme-surface-muted)]"
                          >
                            <MediaFrame
                              src={store.coverImage}
                              alt={store.storeName}
                              className="w-full h-full"
                            />
                          </button>
                          <div className="p-4 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-[var(--theme-accent)]">
                                {store.city}
                              </span>
                              <span className="text-[var(--theme-text-muted)] tabular-nums">
                                {storeProdCount} ürün
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenStore(store.id)}
                              className="text-left text-base font-bold text-[var(--theme-text)] hover:text-[var(--theme-primary)] line-clamp-1 block"
                            >
                              {store.storeName}
                            </button>
                            <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2">
                              {store.shortDescription}
                            </p>
                          </div>
                        </div>
                        <div className="px-4 pb-4 pt-2 border-t border-[var(--theme-border)] flex items-center justify-between">
                          <span className="text-xs text-[var(--theme-text-muted)] truncate">
                            {store.artisanName}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenStore(store.id)}
                            className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1 shrink-0"
                          >
                            <span>Mağazayı Ziyaret Et</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 5. KOLEKSİYONLAR */}
            {showSection('collections') && results.collections.length > 0 && (
              <section aria-label="Koleksiyon sonuçları" className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[var(--theme-text)] inline-flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[var(--theme-accent)]" />
                    <span>Koleksiyonlar</span>
                    <span className="text-sm font-semibold text-[var(--theme-text-muted)] tabular-nums">
                      ({results.collections.length})
                    </span>
                  </h2>
                  {activeScope === 'all' && results.collections.length > 3 && (
                    <button
                      type="button"
                      onClick={() => onScopeChange('collections')}
                      className="text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü gör</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {(activeScope === 'collections'
                    ? results.collections
                    : results.collections.slice(0, 3)
                  ).map((col) => {
                    const isSaved =
                      col.isFeatured && favoriteCollectionIds.includes(col.id);
                    return (
                      <article
                        key={col.id}
                        className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() =>
                              col.isFeatured
                                ? onSelectCategory(col.categorySlug)
                                : onOpenStore(col.storeId)
                            }
                            className="block w-full aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]"
                          >
                            <MediaFrame
                              src={col.image}
                              alt={col.title}
                              className="w-full h-full"
                            />
                          </button>
                          <div className="p-4 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-[var(--theme-accent)] truncate">
                                {col.storeName}
                              </span>
                              <span className="text-[var(--theme-text-muted)] tabular-nums shrink-0">
                                {col.productCount} ürün
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-[var(--theme-text)] line-clamp-2">
                              {col.title}
                            </h3>
                            <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2">
                              {col.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              col.isFeatured
                                ? onSelectCategory(col.categorySlug)
                                : onOpenStore(col.storeId)
                            }
                            className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                          >
                            <span>Koleksiyonu Görüntüle</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>

                          {col.isFeatured && (
                            <button
                              type="button"
                              onClick={() => onToggleFavoriteCollection(col.id)}
                              aria-label={
                                isSaved
                                  ? `${col.title} koleksiyonunu favorilerden çıkar`
                                  : `${col.title} koleksiyonunu favorilere ekle`
                              }
                              className={`h-8 px-2.5 rounded-[8px] border text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                                isSaved
                                  ? 'border-[var(--theme-primary)] text-[var(--theme-primary)] bg-[var(--theme-surface-muted)]'
                                  : 'border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                              }`}
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`}
                              />
                              <span>{isSaved ? 'Kayıtlı' : 'Kaydet'}</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 6. HİKÂYELER */}
            {showSection('stories') && results.stories.length > 0 && (
              <section aria-label="Hikâye sonuçları" className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[var(--theme-text)] inline-flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[var(--theme-accent)]" />
                    <span>ARASTA Dergi Hikâyeleri</span>
                    <span className="text-sm font-semibold text-[var(--theme-text-muted)] tabular-nums">
                      ({results.stories.length})
                    </span>
                  </h2>
                  {activeScope === 'all' && results.stories.length > 3 && (
                    <button
                      type="button"
                      onClick={() => onScopeChange('stories')}
                      className="text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü gör</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {(activeScope === 'stories'
                    ? results.stories
                    : results.stories.slice(0, 3)
                  ).map((st) => (
                    <article
                      key={st.id}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => onOpenStory(st.slug)}
                          className="block w-full aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]"
                        >
                          <MediaFrame
                            src={st.image}
                            alt={st.title}
                            className="w-full h-full"
                          />
                        </button>
                        <div className="p-4 space-y-1.5">
                          <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--theme-accent)]">
                            <span>{st.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[var(--theme-text-muted)] font-normal">
                              <Clock className="w-3 h-3" />
                              {st.readTime}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenStory(st.slug)}
                            className="text-left text-base font-bold text-[var(--theme-text)] hover:text-[var(--theme-primary)] line-clamp-2 block"
                          >
                            {st.title}
                          </button>
                          <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2 leading-relaxed">
                            {st.spot}
                          </p>
                        </div>
                      </div>
                      <div className="px-4 pb-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between text-xs">
                        <span className="text-[var(--theme-text-muted)] truncate">
                          {st.location}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenStory(st.slug)}
                          className="font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1 shrink-0"
                        >
                          <span>Hikâyeyi Oku</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* 7. ATÖLYELER VE EĞİTİM İÇERİKLERİ */}
            {showSection('workshops') && results.workshops.length > 0 && (
              <section aria-label="Atölye ve eğitim sonuçları" className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[var(--theme-text)] inline-flex items-center gap-2">
                    <Compass className="w-4 h-4 text-[var(--theme-accent)]" />
                    <span>Atölyeler ve Eğitim İçerikleri</span>
                    <span className="text-sm font-semibold text-[var(--theme-text-muted)] tabular-nums">
                      ({results.workshops.length})
                    </span>
                  </h2>
                  {activeScope === 'all' && results.workshops.length > 3 && (
                    <button
                      type="button"
                      onClick={() => onScopeChange('workshops')}
                      className="text-xs sm:text-sm font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü gör</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {(activeScope === 'workshops'
                    ? results.workshops
                    : results.workshops.slice(0, 3)
                  ).map((ws) => (
                    <article
                      key={ws.id}
                      className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => onOpenWorkshop(ws.slug)}
                          className="block w-full aspect-[16/10] overflow-hidden bg-[var(--theme-surface-muted)]"
                        >
                          <MediaFrame
                            src={ws.coverImage}
                            alt={ws.title}
                            className="w-full h-full"
                          />
                        </button>
                        <div className="p-4 space-y-1.5">
                          <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--theme-accent)]">
                            <span>{ws.format}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--theme-text-muted)] font-normal">
                              {ws.level}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenWorkshop(ws.slug)}
                            className="text-left text-base font-bold text-[var(--theme-text)] hover:text-[var(--theme-primary)] line-clamp-2 block"
                          >
                            {ws.title}
                          </button>
                          <p className="text-xs text-[var(--theme-text-muted)] line-clamp-2 leading-relaxed">
                            {ws.summary}
                          </p>
                        </div>
                      </div>
                      <div className="px-4 pb-4 pt-3 border-t border-[var(--theme-border)] flex items-center justify-between text-xs">
                        <span className="text-[var(--theme-text-muted)] truncate">
                          {ws.masterName} · {ws.duration}
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenWorkshop(ws.slug)}
                          className="font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1 shrink-0"
                        >
                          <span>Rehberi Aç</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

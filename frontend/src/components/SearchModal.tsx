import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Clock,
  Compass,
  FolderOpen,
  History,
  Layers,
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
import { CRAFT_LEARNING_ITEMS, EDITORIAL_STORIES } from '../data/editorialData';
import { SearchScopeTab } from '../utils/router';
import {
  EDITORIAL_POPULAR_SEARCH_TERMS,
  getQuerySuggestions,
  MarketplaceSearchResults,
  runMarketplaceSearch,
  SearchCollectionResult,
} from '../utils/marketplaceSearch';
import { MediaFrame } from './MediaFrame';

export type {
  MarketplaceSearchResults,
  SearchCollectionResult,
  SearchScopeTab,
};
export { runMarketplaceSearch };

interface SearchModalProps {
  open: boolean;
  categories?: CategoryItem[];
  products: Product[];
  stores: ArtisanStore[];
  stories?: EditorialStory[];
  workshops?: CraftLearningItem[];
  searchHistory: string[];
  onSaveSearchTerm: (term: string) => void;
  onRemoveSearchTerm: (term: string) => void;
  onClearSearchHistory: () => void;
  onSubmitFullSearch: (query: string, scope?: SearchScopeTab) => void;
  onClose: () => void;
  onSelectProduct: (product: Product) => void;
  onSelectCategory: (slug: CategorySlug) => void;
  onOpenStore: (storeId: string) => void;
  onOpenStory: (slug: string) => void;
  onOpenWorkshop: (slug: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  categories,
  products,
  stores,
  stories = EDITORIAL_STORIES,
  workshops = CRAFT_LEARNING_ITEMS,
  searchHistory,
  onSaveSearchTerm,
  onRemoveSearchTerm,
  onClearSearchHistory,
  onSubmitFullSearch,
  onClose,
  onSelectProduct,
  onSelectCategory,
  onOpenStore,
  onOpenStory,
  onOpenWorkshop,
}) => {
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchScopeTab>('all');
  const [backendResults, setBackendResults] = useState<MarketplaceSearchResults | null>(null);
  const [backendSuggestions, setBackendSuggestions] = useState<string[]>([]);
  const [backendPopularTerms, setBackendPopularTerms] = useState<string[]>([]);
  const [backendStatus, setBackendStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [backendError, setBackendError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const requestSeqRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || !USE_BACKEND_SEARCH) return;
    const trimmed = query.trim();
    if (trimmed.length === 1) {
      setBackendResults(null);
      setBackendSuggestions([]);
      setBackendStatus('idle');
      setBackendError(null);
      return;
    }

    const controller = new AbortController();
    const seq = ++requestSeqRef.current;

    const timer = window.setTimeout(async () => {
      if (trimmed.length === 0) {
        try {
          const sug = await getSearchSuggestionsApi('', 6, controller.signal);
          if (seq !== requestSeqRef.current) return;
          setBackendPopularTerms(sug.popularSearches);
        } catch {
          // Ignore silent popular suggestion error when modal opens without query
        }
        return;
      }

      setBackendStatus('loading');
      setBackendError(null);
      try {
        const [searchRes, sugRes] = await Promise.all([
          searchMarketplaceApi({ query: trimmed, page: 1, pageSize: 24 }, controller.signal),
          getSearchSuggestionsApi(trimmed, 6, controller.signal),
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
        setBackendSuggestions(sugRes.suggestions.map((s) => s.text));
        if (sugRes.popularSearches.length > 0) {
          setBackendPopularTerms(sugRes.popularSearches);
        }
        setBackendStatus('success');
      } catch (err) {
        if (controller.signal.aborted || seq !== requestSeqRef.current) return;
        setBackendStatus('error');
        setBackendError(
          err instanceof Error ? err.message : 'Arama sonuçları şu anda yüklenemedi.'
        );
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, retryToken, products, stores, categories, stories, workshops]);

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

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

  const suggestedProducts = useMemo(
    () => publishedProducts.filter((p) => p.isNew || p.isReadyToShip).slice(0, 4),
    [publishedProducts]
  );

  const featuredStores = useMemo(
    () => stores.slice(0, 3),
    [stores]
  );

  const querySuggestions = useMemo(() => {
    if (USE_BACKEND_SEARCH) {
      return backendSuggestions;
    }
    return getQuerySuggestions(query);
  }, [backendSuggestions, query]);

  const popularTermsToShow = USE_BACKEND_SEARCH
    ? backendPopularTerms.length > 0
      ? backendPopularTerms
      : EDITORIAL_POPULAR_SEARCH_TERMS
    : EDITORIAL_POPULAR_SEARCH_TERMS;

  if (!open) return null;

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;

  const tabs: { key: SearchScopeTab; label: string; count: number }[] = [
    { key: 'all', label: 'Tümü', count: results.totalCount },
    { key: 'products', label: 'Ürünler', count: results.products.length },
    { key: 'categories', label: 'Kategoriler', count: results.categories.length },
    { key: 'artisans', label: 'Üreticiler', count: results.artisans.length },
    { key: 'stores', label: 'Mağazalar', count: results.stores.length },
    { key: 'collections', label: 'Koleksiyonlar', count: results.collections.length },
    { key: 'stories', label: 'Hikâyeler', count: results.stories.length },
    { key: 'workshops', label: 'Atölyeler', count: results.workshops.length },
  ];

  const showSection = (key: Exclude<SearchScopeTab, 'all'>) =>
    activeTab === 'all' || activeTab === key;

  const handleOpenFullResults = (scope: SearchScopeTab = activeTab) => {
    if (!trimmedQuery) return;
    onSaveSearchTerm(trimmedQuery);
    onClose();
    onSubmitFullSearch(trimmedQuery, scope);
  };

  const handleApplyTerm = (term: string) => {
    setQuery(term);
    setActiveTab('all');
    onSaveSearchTerm(term);
    inputRef.current?.focus();
  };

  const handleClearQuery = () => {
    setQuery('');
    setActiveTab('all');
    inputRef.current?.focus();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-start justify-center p-0 sm:p-5 sm:pt-10 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="ARASTA Arama ve Keşif"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-4xl bg-[var(--theme-background)] border-0 sm:border border-[var(--theme-border)] rounded-none sm:rounded-[8px] shadow-2xl overflow-hidden flex flex-col h-[100dvh] sm:h-auto sm:max-h-[86vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Search Input Header */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmedQuery) {
              handleOpenFullResults(activeTab);
            }
          }}
          className="sticky top-0 z-10 flex items-center gap-2.5 sm:gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--theme-border)] bg-[var(--theme-surface)] shrink-0"
        >
          <Search className="w-5 h-5 text-[var(--theme-accent)] shrink-0" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveTab('all');
            }}
            placeholder="Ürün, zanaat, malzeme, üretici, koleksiyon veya hikâye ara..."
            aria-label="ARASTA içinde ara"
            autoComplete="off"
            className="flex-1 min-w-0 bg-transparent text-base sm:text-lg text-[var(--theme-text)] placeholder-[var(--theme-text-muted)] focus:outline-none min-h-[44px]"
          />
          {hasQuery && (
            <button
              type="button"
              onClick={handleClearQuery}
              className="px-2.5 py-1.5 min-h-[36px] rounded-[8px] text-xs font-semibold text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] shrink-0"
            >
              Temizle
            </button>
          )}
          {hasQuery && (
            <button
              type="submit"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors shrink-0"
            >
              <span>Ara</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Aramayı kapat"
            className="w-10 h-10 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </form>

        {/* Horizontally Scrollable Content Type Tabs when Querying */}
        {hasQuery && (
          <div className="px-4 sm:px-6 py-2.5 border-b border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center gap-1.5 overflow-x-auto shrink-0">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-1.5 min-h-[36px] rounded-[8px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  activeTab === tab.key
                    ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                    : 'bg-[var(--theme-background)] text-[var(--theme-text-muted)] border border-[var(--theme-border)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-text)]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        )}

        {/* Scrollable Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-7">
          {USE_BACKEND_SEARCH && hasQuery && trimmedQuery.length < 2 && (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-3 text-xs text-[var(--theme-text-muted)]">
              Arama başlatmak için en az 2 karakter girin.
            </div>
          )}
          {USE_BACKEND_SEARCH && hasQuery && backendStatus === 'loading' && (
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-4 text-xs text-[var(--theme-text-muted)]">
              Arama sonuçları yükleniyor...
            </div>
          )}
          {USE_BACKEND_SEARCH && hasQuery && backendStatus === 'error' && backendError && (
            <div className="rounded-[8px] border border-[var(--theme-danger)]/40 bg-[var(--theme-surface)] px-4 py-3 flex items-center justify-between gap-3 text-xs text-[var(--theme-danger)]">
              <span>{backendError}</span>
              <button
                type="button"
                onClick={() => setRetryToken((t) => t + 1)}
                className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] text-[var(--theme-text)] font-semibold hover:border-[var(--theme-primary)]"
              >
                Tekrar Dene
              </button>
            </div>
          )}
          {!hasQuery ? (
            <>
              {/* 1. Son Aramalarım */}
              {searchHistory.length > 0 && (
                <section aria-label="Son aramalarım">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <History className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                      <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                        Son Aramalarım
                      </h3>
                      <span className="text-[11px] text-[var(--theme-text-muted)]">
                        · Bu tarayıcıda saklanır
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onClearSearchHistory}
                      className="text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] inline-flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Temizle</span>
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
                          onClick={() => handleApplyTerm(term)}
                          className="px-3 py-2 min-h-[38px] text-xs font-medium text-[var(--theme-text)] hover:text-[var(--theme-primary)] transition-colors"
                        >
                          {term}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveSearchTerm(term)}
                          aria-label={`${term} aramasını geçmişten sil`}
                          className="px-2 py-2 min-h-[38px] text-[var(--theme-text-muted)] hover:text-[var(--theme-danger)] border-l border-[var(--theme-border)] transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 2. Popüler Aramalar (Editoryal Seçki) */}
              <section aria-label="Popüler aramalar">
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                      Popüler Aramalar
                    </h3>
                  </div>
                  <span className="text-[11px] text-[var(--theme-text-muted)]">
                    Editoryal seçki
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {popularTermsToShow.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => handleApplyTerm(term)}
                      className="px-3.5 py-2 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-primary)] transition-colors"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </section>

              {/* 3. Öne Çıkan Kategoriler */}
              <section aria-label="Öne çıkan kategoriler" className="pt-5 border-t border-[var(--theme-border)]">
                <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold mb-3">
                  Öne Çıkan Kategoriler
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(categories ?? (USE_BACKEND_CATALOG ? [] : CATEGORIES)).slice(0, 6).map((cat) => {
                    const liveCount = publishedProducts.filter(
                      (p) => p.categorySlug === cat.slug
                    ).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat.slug);
                          onClose();
                        }}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                      >
                        <span className="text-xs sm:text-sm font-semibold text-[var(--theme-text)] truncate">
                          {cat.name}
                        </span>
                        <span className="text-xs font-semibold text-[var(--theme-accent)] tabular-nums shrink-0">
                          {liveCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Önerilen Ürünler & 5. Keşfedilecek Üreticiler */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 border-t border-[var(--theme-border)]">
                <section aria-label="Önerilen ürünler" className="lg:col-span-7 space-y-3">
                  <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                    Önerilen Ürünler
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {suggestedProducts.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          onSelectProduct(prod);
                          onClose();
                        }}
                        className="flex items-center gap-3 p-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                      >
                        <MediaFrame
                          src={prod.image}
                          alt={prod.title}
                          className="w-16 h-16 rounded-[6px] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                            {prod.storeName}
                          </p>
                          <p className="text-xs sm:text-sm font-bold text-[var(--theme-text)] line-clamp-1 mt-0.5">
                            {prod.title}
                          </p>
                          <p className="text-xs font-bold text-[var(--theme-text)] tabular-nums mt-1">
                            {prod.price.toLocaleString('tr-TR')} ₺
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                <section aria-label="Keşfedilecek üreticiler" className="lg:col-span-5 space-y-3">
                  <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                    Keşfedilecek Üreticiler
                  </h3>
                  <div className="space-y-2.5">
                    {featuredStores.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          onOpenStore(st.id);
                          onClose();
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                      >
                        <MediaFrame
                          src={st.profileImage}
                          alt={st.storeName}
                          className="w-12 h-12 rounded-[6px] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-bold text-[var(--theme-text)] truncate">
                            {st.storeName}
                          </p>
                          <p className="text-[11px] text-[var(--theme-text-muted)] line-clamp-1 mt-0.5">
                            {st.specialty}
                          </p>
                          <p className="text-[11px] font-medium text-[var(--theme-accent)] truncate">
                            {st.city}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            </>
          ) : results.totalCount === 0 ? (
            /* Empty Result State — Helpful Discovery Without Fake Results */
            <div className="space-y-6">
              <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 text-center space-y-3">
                <p className="text-lg font-bold text-[var(--theme-text)]">
                  Aradığın içerik henüz bulunamadı
                </p>
                <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] max-w-lg mx-auto leading-relaxed">
                  “{trimmedQuery}” için eşleşen ürün, üretici veya içerik bulunamadı. Yazımı kontrol edebilir ya da aşağıdaki önerilerden devam edebilirsin.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {querySuggestions.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => handleApplyTerm(term)}
                      className="px-3.5 py-2 min-h-[38px] rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] transition-colors"
                    >
                      {term}
                    </button>
                  ))}
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleClearQuery}
                    className="px-4 py-2 min-h-[40px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                  >
                    Aramayı Temizle
                  </button>
                </div>
              </div>

              {/* Related Categories & Featured Producers */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 space-y-2.5">
                  <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                    İlgili Kategoriler
                  </p>
                  <div className="space-y-1.5">
                    {(categories ?? (USE_BACKEND_CATALOG ? [] : CATEGORIES)).slice(0, 4).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat.slug);
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] hover:bg-[var(--theme-surface-muted)] text-left transition-colors"
                      >
                        <span className="text-sm font-semibold text-[var(--theme-text)]">
                          {cat.name}
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 space-y-2.5">
                  <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                    Öne Çıkan Üreticiler
                  </p>
                  <div className="space-y-1.5">
                    {featuredStores.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          onOpenStore(st.id);
                          onClose();
                        }}
                        className="w-full flex items-center gap-3 px-2.5 py-2 rounded-[8px] hover:bg-[var(--theme-surface-muted)] text-left transition-colors"
                      >
                        <MediaFrame
                          src={st.profileImage}
                          alt={st.storeName}
                          className="w-10 h-10 rounded-[6px] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[var(--theme-text)] truncate">
                            {st.storeName}
                          </p>
                          <p className="text-xs text-[var(--theme-text-muted)] truncate">
                            {st.city}
                          </p>
                        </div>
                        <ArrowUpRight className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Popular Products */}
              <div className="space-y-3">
                <p className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold">
                  Popüler Ürünler
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {suggestedProducts.map((prod) => (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        onSelectProduct(prod);
                        onClose();
                      }}
                      className="flex items-center gap-3 p-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                    >
                      <MediaFrame
                        src={prod.image}
                        alt={prod.title}
                        className="w-14 h-14 rounded-[6px] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                          {prod.storeName}
                        </p>
                        <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                          {prod.title}
                        </p>
                        <p className="text-xs font-bold text-[var(--theme-text)] tabular-nums mt-0.5">
                          {prod.price.toLocaleString('tr-TR')} ₺
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Live Grouped Results */
            <div className="space-y-7">
              {/* 1. ÜRÜNLER */}
              {showSection('products') && results.products.length > 0 && (
                <section>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Ürünler ({results.products.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleOpenFullResults('products')}
                      className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü Gör</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {results.products
                      .slice(0, activeTab === 'products' ? 12 : 4)
                      .map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => {
                            onSaveSearchTerm(trimmedQuery);
                            onSelectProduct(prod);
                            onClose();
                          }}
                          className="flex items-center gap-3.5 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                        >
                          <MediaFrame
                            src={prod.image}
                            alt={prod.title}
                            className="w-16 h-16 rounded-[6px] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                              {prod.storeName} · {prod.artisanName}
                            </p>
                            <p className="text-sm font-bold text-[var(--theme-text)] line-clamp-1 mt-0.5">
                              {prod.title}
                            </p>
                            <p className="text-xs font-bold text-[var(--theme-text)] tabular-nums mt-1">
                              {prod.price.toLocaleString('tr-TR')} ₺
                            </p>
                          </div>
                        </button>
                      ))}
                  </div>
                </section>
              )}

              {/* 2. KATEGORİLER VE ALT KATEGORİLER */}
              {showSection('categories') && results.categories.length > 0 && (
                <section>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" />
                      <span>Kategoriler ({results.categories.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleOpenFullResults('categories')}
                      className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü Gör</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {results.categories
                      .slice(0, activeTab === 'categories' ? 12 : 4)
                      .map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            onSaveSearchTerm(trimmedQuery);
                            onSelectCategory(cat.slug);
                            onClose();
                          }}
                          className="flex items-center justify-between gap-3 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                              {cat.name}
                            </p>
                            <p className="text-xs text-[var(--theme-text-muted)] line-clamp-1 mt-0.5">
                              {cat.isSubcategory && cat.parentCategoryName
                                ? cat.parentCategoryName
                                : cat.featuredCrafts.join(' · ')}
                            </p>
                          </div>
                          <span className="text-xs font-semibold text-[var(--theme-accent)] shrink-0 tabular-nums">
                            {cat.productCount} ürün
                          </span>
                        </button>
                      ))}
                  </div>
                </section>
              )}

              {/* 3. ÜRETİCİLER */}
              {showSection('artisans') && results.artisans.length > 0 && (
                <section>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5" />
                      <span>Üreticiler ({results.artisans.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleOpenFullResults('artisans')}
                      className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü Gör</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {results.artisans
                      .slice(0, activeTab === 'artisans' ? 10 : 4)
                      .map((artisan) => (
                        <button
                          key={`artisan-${artisan.id}`}
                          type="button"
                          onClick={() => {
                            onSaveSearchTerm(trimmedQuery);
                            onOpenStore(artisan.id);
                            onClose();
                          }}
                          className="flex items-center gap-3 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                        >
                          <MediaFrame
                            src={artisan.profileImage}
                            alt={artisan.storeName}
                            className="w-14 h-14 rounded-[8px] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                              {artisan.storeName}
                            </p>
                            <p className="text-xs font-semibold text-[var(--theme-accent)] truncate">
                              {artisan.artisanName} · {artisan.city}
                            </p>
                            <p className="text-xs text-[var(--theme-text-muted)] line-clamp-1 mt-0.5">
                              {artisan.specialty}
                            </p>
                          </div>
                        </button>
                      ))}
                  </div>
                </section>
              )}

              {/* 4. MAĞAZALAR */}
              {showSection('stores') && results.stores.length > 0 && (
                <section>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5" />
                      <span>Mağazalar ({results.stores.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleOpenFullResults('stores')}
                      className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü Gör</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {results.stores
                      .slice(0, activeTab === 'stores' ? 10 : 4)
                      .map((store) => (
                        <button
                          key={`store-${store.id}`}
                          type="button"
                          onClick={() => {
                            onSaveSearchTerm(trimmedQuery);
                            onOpenStore(store.id);
                            onClose();
                          }}
                          className="flex items-center gap-3 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                        >
                          <MediaFrame
                            src={store.coverImage}
                            alt={store.storeName}
                            className="w-16 h-14 rounded-[6px] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-[var(--theme-text)] truncate">
                              {store.storeName}
                            </p>
                            <p className="text-xs text-[var(--theme-text-muted)] line-clamp-1 mt-0.5">
                              {store.specialty}
                            </p>
                            <p className="text-[11px] font-semibold text-[var(--theme-accent)] mt-0.5">
                              {store.city}
                            </p>
                          </div>
                        </button>
                      ))}
                  </div>
                </section>
              )}

              {/* 5. KOLEKSİYONLAR */}
              {showSection('collections') && results.collections.length > 0 && (
                <section>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Koleksiyonlar ({results.collections.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleOpenFullResults('collections')}
                      className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü Gör</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {results.collections
                      .slice(0, activeTab === 'collections' ? 10 : 4)
                      .map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => {
                            onSaveSearchTerm(trimmedQuery);
                            if (col.isFeatured) {
                              onSelectCategory(col.categorySlug);
                            } else {
                              onOpenStore(col.storeId);
                            }
                            onClose();
                          }}
                          className="flex items-center gap-3 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                        >
                          <MediaFrame
                            src={col.image}
                            alt={col.title}
                            className="w-16 h-14 rounded-[6px] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                              {col.storeName}
                            </p>
                            <p className="text-sm font-bold text-[var(--theme-text)] line-clamp-1">
                              {col.title}
                            </p>
                            <p className="text-xs text-[var(--theme-text-muted)] tabular-nums mt-0.5">
                              {col.productCount} ürün · {col.seasonLabel}
                            </p>
                          </div>
                        </button>
                      ))}
                  </div>
                </section>
              )}

              {/* 6. HİKÂYELER */}
              {showSection('stories') && results.stories.length > 0 && (
                <section>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Hikâyeler ({results.stories.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleOpenFullResults('stories')}
                      className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü Gör</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {results.stories
                      .slice(0, activeTab === 'stories' ? 8 : 4)
                      .map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            onSaveSearchTerm(trimmedQuery);
                            onOpenStory(st.slug);
                            onClose();
                          }}
                          className="flex items-center gap-3 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                        >
                          <MediaFrame
                            src={st.image}
                            alt={st.title}
                            className="w-16 h-14 rounded-[6px] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                              {st.category}
                            </p>
                            <p className="text-sm font-bold text-[var(--theme-text)] line-clamp-1">
                              {st.title}
                            </p>
                            <p className="text-xs text-[var(--theme-text-muted)] inline-flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              <span>{st.readTime} · {st.location}</span>
                            </p>
                          </div>
                        </button>
                      ))}
                  </div>
                </section>
              )}

              {/* 7. ATÖLYELER VE EĞİTİM İÇERİKLERİ */}
              {showSection('workshops') && results.workshops.length > 0 && (
                <section>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs uppercase tracking-[0.14em] text-[var(--theme-accent)] font-semibold inline-flex items-center gap-1.5">
                      <Compass className="w-3.5 h-3.5" />
                      <span>Atölyeler ve Eğitim ({results.workshops.length})</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => handleOpenFullResults('workshops')}
                      className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 inline-flex items-center gap-1"
                    >
                      <span>Tümünü Gör</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {results.workshops
                      .slice(0, activeTab === 'workshops' ? 8 : 4)
                      .map((ws) => (
                        <button
                          key={ws.id}
                          type="button"
                          onClick={() => {
                            onSaveSearchTerm(trimmedQuery);
                            onOpenWorkshop(ws.slug);
                            onClose();
                          }}
                          className="flex items-center gap-3 p-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-primary)] text-left transition-colors"
                        >
                          <MediaFrame
                            src={ws.coverImage}
                            alt={ws.title}
                            className="w-16 h-14 rounded-[6px] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                              {ws.format} · {ws.level}
                            </p>
                            <p className="text-sm font-bold text-[var(--theme-text)] line-clamp-1">
                              {ws.title}
                            </p>
                            <p className="text-xs text-[var(--theme-text-muted)] truncate mt-0.5">
                              {ws.masterName} · {ws.duration}
                            </p>
                          </div>
                        </button>
                      ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Bottom Action Footer when Live Results Exist */}
        {hasQuery && results.totalCount > 0 && (
          <div className="px-4 sm:px-6 py-3 border-t border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center justify-between gap-3 shrink-0">
            <p className="text-xs text-[var(--theme-text-muted)] tabular-nums truncate">
              Toplam <strong className="text-[var(--theme-text)]">{results.totalCount}</strong> sonuç bulundu
            </p>
            <button
              type="button"
              onClick={() => handleOpenFullResults(activeTab)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Tüm Sonuçları Gör</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

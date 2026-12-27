import React, { useEffect, useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  X,
  Search,
  Check,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Star,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  PackageCheck,
} from 'lucide-react';
import { CATEGORIES, FEATURED_COLLECTIONS } from '../data/mallData';
import { USE_BACKEND_CATALOG } from '../services/catalogApi';
import {
  ArtisanStore,
  CategoryItem,
  CategorySlug,
  Collection,
  DeliverySpeed,
  Product,
  ProductionType,
} from '../types/mall';
import {
  CatalogFilterState,
  CatalogSortBy,
  countActiveCatalogFilters,
  extractColorFacetOptions,
  extractMaterialKey,
  extractStockStatusCounts,
  extractSubcategoryTagOptions,
  extractTechniqueKey,
  filterAndSortCatalogProducts,
  PriceRangeKey,
  StockStatusFilter,
} from '../utils/catalogFilter';
import { ProductCard, ProductCardSkeleton } from './ProductCard';
import { MediaFrame } from './MediaFrame';

interface ProductListingPageProps {
  categories?: CategoryItem[];
  collections?: Collection[];
  products: Product[];
  stores: ArtisanStore[];
  selectedCategory: CategorySlug | 'all';
  onSelectCategory: (cat: CategorySlug | 'all') => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  favoriteIds: string[];
  onToggleFavorite: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onOpenStore: (storeId: string) => void;
  onBackHome: () => void;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const PRICE_OPTIONS: { key: PriceRangeKey; label: string }[] = [
  { key: 'all', label: 'Tüm fiyatlar' },
  { key: 'under-2000', label: '2.000 ₺ altı' },
  { key: '2000-4500', label: '2.000 – 4.500 ₺' },
  { key: 'over-4500', label: '4.500 ₺ üzeri' },
];

const SORT_OPTIONS: { key: CatalogSortBy; label: string }[] = [
  { key: 'featured', label: 'Önerilen' },
  { key: 'newest', label: 'En yeni' },
  { key: 'bestsellers', label: 'Çok satanlar' },
  { key: 'price-asc', label: 'Fiyat artan' },
  { key: 'price-desc', label: 'Fiyat azalan' },
  { key: 'rating-desc', label: 'En yüksek puan' },
];

const DELIVERY_OPTIONS: { key: DeliverySpeed; label: string }[] = [
  { key: 'fast', label: 'Hızlı Kargo (1–3 Gün)' },
  { key: 'week', label: 'Standart (4–7 Gün)' },
  { key: 'custom', label: 'Özel Üretim (1–3 Hafta)' },
];

const AGE_GROUP_OPTIONS = ['0-12 Ay', '1-3 Yaş', '3+ Yaş'];

interface FilterAccordionProps {
  title: string;
  badgeCount?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const FilterAccordion: React.FC<FilterAccordionProps> = ({
  title,
  badgeCount = 0,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="border-b border-[var(--theme-border)] py-3.5 first:pt-0 last:border-b-0 last:pb-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 text-left group"
      >
        <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] transition-colors">
          <span>{title}</span>
          {badgeCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[4px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[10px] font-bold tabular-nums">
              {badgeCount}
            </span>
          )}
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-[var(--theme-text-muted)] shrink-0" />
        )}
      </button>
      {open && <div className="mt-3 space-y-2">{children}</div>}
    </div>
  );
};

export const ProductListingPage: React.FC<ProductListingPageProps> = ({
  categories,
  collections,
  products,
  stores,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchQueryChange,
  favoriteIds,
  onToggleFavorite,
  onAddToCart,
  onSelectProduct,
  onOpenStore,
  onBackHome,
  isLoading = false,
  error = null,
  onRetry,
}) => {
  const [selectedCity, setSelectedCity] = useState<string>('all');
  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([]);
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedTechniques, setSelectedTechniques] = useState<string[]>([]);
  const [selectedProductionType, setSelectedProductionType] = useState<ProductionType | 'all'>(
    'all'
  );
  const [selectedCraftTags, setSelectedCraftTags] = useState<string[]>([]);
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<string>('all');
  const [deliverySpeed, setDeliverySpeed] = useState<DeliverySpeed | 'all'>('all');
  const [stockStatus, setStockStatus] = useState<StockStatusFilter>('all');
  const [priceRange, setPriceRange] = useState<PriceRangeKey>('all');
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [minRating, setMinRating] = useState<number>(0);
  const [onlyWithReviews, setOnlyWithReviews] = useState<boolean>(false);
  const [onlyCustomizable, setOnlyCustomizable] = useState<boolean>(false);
  const [onlyBulkOrder, setOnlyBulkOrder] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<CatalogSortBy>('featured');

  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);
  const [mobileSortOpen, setMobileSortOpen] = useState<boolean>(false);

  // Reset category-specific sub-tags & age filter when switching category
  useEffect(() => {
    setSelectedCraftTags([]);
    setSelectedAgeGroup('all');
  }, [selectedCategory]);

  // Lock body scroll & handle Escape when mobile drawer/sheet is open
  useEffect(() => {
    if (!mobileFilterOpen && !mobileSortOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileFilterOpen(false);
        setMobileSortOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileFilterOpen, mobileSortOpen]);

  const parsedMinPrice = useMemo(() => {
    const val = Number(minPriceInput);
    return minPriceInput.trim() !== '' && Number.isFinite(val) && val >= 0 ? val : null;
  }, [minPriceInput]);

  const parsedMaxPrice = useMemo(() => {
    const val = Number(maxPriceInput);
    return maxPriceInput.trim() !== '' && Number.isFinite(val) && val >= 0 ? val : null;
  }, [maxPriceInput]);

  // Published products (excluding unpublished drafts)
  const publishedProducts = useMemo(
    () => products.filter((p) => p.listingStatus !== 'Taslak'),
    [products]
  );

  // Products scoped to active category (used to derive truthful facet options & counts)
  const categoryScopedProducts = useMemo(
    () =>
      selectedCategory === 'all'
        ? publishedProducts
        : publishedProducts.filter((p) => p.categorySlug === selectedCategory),
    [publishedProducts, selectedCategory]
  );

  const activeCategories = useMemo(
    () => categories ?? (USE_BACKEND_CATALOG ? [] : CATEGORIES),
    [categories]
  );
  const activeCollections = useMemo(
    () => collections ?? (USE_BACKEND_CATALOG ? [] : FEATURED_COLLECTIONS),
    [collections]
  );

  const activeCategoryObj = useMemo(
    () => activeCategories.find((c) => c.slug === selectedCategory) || null,
    [activeCategories, selectedCategory]
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    publishedProducts.forEach((p) => {
      map.set(p.categorySlug, (map.get(p.categorySlug) || 0) + 1);
    });
    return map;
  }, [publishedProducts]);

  const priceBounds = useMemo(() => {
    if (categoryScopedProducts.length === 0) return { min: 0, max: 0 };
    const prices = categoryScopedProducts.map((p) => p.price);
    return {
      min: Math.min(...prices),
      max: Math.max(...prices),
    };
  }, [categoryScopedProducts]);

  const subcategoryOptions = useMemo(() => {
    const preferred = activeCategoryObj?.featuredCrafts || [];
    return extractSubcategoryTagOptions(categoryScopedProducts, preferred);
  }, [categoryScopedProducts, activeCategoryObj]);

  const materialOptions = useMemo(() => {
    const counts = new Map<string, number>();
    categoryScopedProducts.forEach((p) => {
      const key = extractMaterialKey(p);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'))
      .map(([name, count]) => ({ name, count }));
  }, [categoryScopedProducts]);

  const colorOptions = useMemo(
    () => extractColorFacetOptions(categoryScopedProducts),
    [categoryScopedProducts]
  );

  const techniqueOptions = useMemo(() => {
    const counts = new Map<string, number>();
    categoryScopedProducts.forEach((p) => {
      const key = extractTechniqueKey(p);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'))
      .map(([name, count]) => ({ name, count }));
  }, [categoryScopedProducts]);

  const productionTypeOptions = useMemo(() => {
    const counts = new Map<ProductionType, number>();
    categoryScopedProducts.forEach((p) => {
      counts.set(p.productionType, (counts.get(p.productionType) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([type, count]) => ({ type, count }));
  }, [categoryScopedProducts]);

  const stockCounts = useMemo(
    () => extractStockStatusCounts(categoryScopedProducts),
    [categoryScopedProducts]
  );

  const deliveryCounts = useMemo(() => {
    const map: Record<DeliverySpeed, number> = { fast: 0, week: 0, custom: 0 };
    categoryScopedProducts.forEach((p) => {
      map[p.deliverySpeed] = (map[p.deliverySpeed] || 0) + 1;
    });
    return map;
  }, [categoryScopedProducts]);

  const storeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    categoryScopedProducts.forEach((p) => {
      counts.set(p.storeId, (counts.get(p.storeId) || 0) + 1);
    });
    return stores
      .map((s) => ({ store: s, count: counts.get(s.id) || 0 }))
      .filter((entry) => entry.count > 0)
      .sort((a, b) => b.count - a.count || a.store.storeName.localeCompare(b.store.storeName, 'tr'));
  }, [stores, categoryScopedProducts]);

  const cityOptions = useMemo(() => {
    const counts = new Map<string, number>();
    categoryScopedProducts.forEach((p) => {
      counts.set(p.artisanCity, (counts.get(p.artisanCity) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'))
      .map(([city, count]) => ({ city, count }));
  }, [categoryScopedProducts]);

  const filterState: CatalogFilterState = useMemo(
    () => ({
      selectedCategory,
      searchQuery,
      selectedCity,
      selectedStoreIds,
      selectedMaterials,
      selectedColors,
      selectedTechniques,
      selectedProductionType,
      selectedCraftTags,
      selectedAgeGroup,
      deliverySpeed,
      stockStatus,
      priceRange,
      minPrice: parsedMinPrice,
      maxPrice: parsedMaxPrice,
      minRating,
      onlyWithReviews,
      onlyCustomizable,
      onlyBulkOrder,
      sortBy,
    }),
    [
      selectedCategory,
      searchQuery,
      selectedCity,
      selectedStoreIds,
      selectedMaterials,
      selectedColors,
      selectedTechniques,
      selectedProductionType,
      selectedCraftTags,
      selectedAgeGroup,
      deliverySpeed,
      stockStatus,
      priceRange,
      parsedMinPrice,
      parsedMaxPrice,
      minRating,
      onlyWithReviews,
      onlyCustomizable,
      onlyBulkOrder,
      sortBy,
    ]
  );

  const filteredProducts = useMemo(
    () => filterAndSortCatalogProducts(publishedProducts, filterState, stores),
    [publishedProducts, filterState, stores]
  );

  const activeFilterCount = useMemo(() => countActiveCatalogFilters(filterState), [filterState]);

  const toggleInArray = (setter: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
    setter((prev) => (prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]));
  };

  const resetScopedFiltersOnly = () => {
    onSearchQueryChange('');
    setSelectedCity('all');
    setSelectedStoreIds([]);
    setSelectedMaterials([]);
    setSelectedColors([]);
    setSelectedTechniques([]);
    setSelectedProductionType('all');
    setSelectedCraftTags([]);
    setSelectedAgeGroup('all');
    setDeliverySpeed('all');
    setStockStatus('all');
    setPriceRange('all');
    setMinPriceInput('');
    setMaxPriceInput('');
    setMinRating(0);
    setOnlyWithReviews(false);
    setOnlyCustomizable(false);
    setOnlyBulkOrder(false);
  };

  const resetAllFilters = () => {
    onSelectCategory('all');
    resetScopedFiltersOnly();
    setSortBy('featured');
  };

  // Curated fallback products for empty search/filter results
  const suggestedProducts = useMemo(() => {
    const pool =
      selectedCategory !== 'all' && categoryScopedProducts.length > 0
        ? categoryScopedProducts
        : publishedProducts;
    return pool.slice(0, 4);
  }, [selectedCategory, categoryScopedProducts, publishedProducts]);

  // Alternative categories for empty state
  const alternativeCategories = useMemo(
    () =>
      activeCategories
        .filter(
          (c) => c.slug !== selectedCategory && (categoryCounts.get(c.slug) || 0) > 0
        )
        .slice(0, 5),
    [activeCategories, selectedCategory, categoryCounts]
  );

  const currentSortLabel =
    SORT_OPTIONS.find((s) => s.key === sortBy)?.label ?? 'Önerilen';

  // Active removable filter chips
  const activeChips: { id: string; label: string; onRemove: () => void }[] = [];
  if (searchQuery.trim()) {
    activeChips.push({
      id: 'search',
      label: `Arama: “${searchQuery.trim()}”`,
      onRemove: () => onSearchQueryChange(''),
    });
  }
  selectedCraftTags.forEach((tag) =>
    activeChips.push({
      id: `tag-${tag}`,
      label: tag,
      onRemove: () => toggleInArray(setSelectedCraftTags, tag),
    })
  );
  if (stockStatus !== 'all') {
    activeChips.push({
      id: 'stock',
      label:
        stockStatus === 'ready-stock'
          ? 'Stokta / Hemen Gönderim'
          : stockStatus === 'made-to-order'
            ? 'Sipariş Üzerine Üretim'
            : 'Stokta Yok',
      onRemove: () => setStockStatus('all'),
    });
  }
  if (priceRange !== 'all') {
    activeChips.push({
      id: 'price-range',
      label: PRICE_OPTIONS.find((p) => p.key === priceRange)?.label ?? priceRange,
      onRemove: () => setPriceRange('all'),
    });
  }
  if (parsedMinPrice !== null || parsedMaxPrice !== null) {
    activeChips.push({
      id: 'price-custom',
      label: `Fiyat: ${parsedMinPrice !== null ? `${parsedMinPrice.toLocaleString('tr-TR')} ₺` : '0 ₺'} – ${
        parsedMaxPrice !== null ? `${parsedMaxPrice.toLocaleString('tr-TR')} ₺` : '∞'
      }`,
      onRemove: () => {
        setMinPriceInput('');
        setMaxPriceInput('');
      },
    });
  }
  selectedStoreIds.forEach((sid) => {
    const st = stores.find((s) => s.id === sid);
    activeChips.push({
      id: `store-${sid}`,
      label: `Mağaza: ${st?.storeName ?? sid}`,
      onRemove: () => toggleInArray(setSelectedStoreIds, sid),
    });
  });
  if (selectedCity !== 'all') {
    activeChips.push({
      id: 'city',
      label: `Bölge: ${selectedCity}`,
      onRemove: () => setSelectedCity('all'),
    });
  }
  selectedColors.forEach((col) =>
    activeChips.push({
      id: `color-${col}`,
      label: `Renk: ${col}`,
      onRemove: () => toggleInArray(setSelectedColors, col),
    })
  );
  selectedMaterials.forEach((mat) =>
    activeChips.push({
      id: `mat-${mat}`,
      label: `Malzeme: ${mat}`,
      onRemove: () => toggleInArray(setSelectedMaterials, mat),
    })
  );
  selectedTechniques.forEach((tech) =>
    activeChips.push({
      id: `tech-${tech}`,
      label: `Teknik: ${tech}`,
      onRemove: () => toggleInArray(setSelectedTechniques, tech),
    })
  );
  if (selectedProductionType !== 'all') {
    activeChips.push({
      id: 'prod-type',
      label: selectedProductionType,
      onRemove: () => setSelectedProductionType('all'),
    });
  }
  if (deliverySpeed !== 'all') {
    activeChips.push({
      id: 'delivery',
      label: DELIVERY_OPTIONS.find((d) => d.key === deliverySpeed)?.label ?? deliverySpeed,
      onRemove: () => setDeliverySpeed('all'),
    });
  }
  if (selectedAgeGroup !== 'all') {
    activeChips.push({
      id: 'age',
      label: `Yaş: ${selectedAgeGroup}`,
      onRemove: () => setSelectedAgeGroup('all'),
    });
  }
  if (onlyCustomizable) {
    activeChips.push({
      id: 'customizable',
      label: 'Kişiselleştirilebilir',
      onRemove: () => setOnlyCustomizable(false),
    });
  }
  if (onlyBulkOrder) {
    activeChips.push({
      id: 'bulk',
      label: 'Toplu Siparişe Uygun',
      onRemove: () => setOnlyBulkOrder(false),
    });
  }
  if (minRating > 0) {
    activeChips.push({
      id: 'rating',
      label: `${minRating}+ Puan`,
      onRemove: () => setMinRating(0),
    });
  }
  if (onlyWithReviews) {
    activeChips.push({
      id: 'reviews',
      label: 'Yorumlu Ürünler',
      onRemove: () => setOnlyWithReviews(false),
    });
  }

  // Reusable Filter Facets Panel (shared by desktop sticky sidebar & mobile drawer)
  const filterPanelBody = (
    <div className="divide-y divide-[var(--theme-border)]">
      {/* 1. Kategori & Alt Kategori */}
      <FilterAccordion
        title="Kategoriler"
        badgeCount={selectedCategory !== 'all' ? 1 + selectedCraftTags.length : selectedCraftTags.length}
        defaultOpen
      >
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] text-xs font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold'
                : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            <span>Tüm Çarşı</span>
            <span className="tabular-nums text-[11px] opacity-80">{publishedProducts.length}</span>
          </button>
          {activeCategories.map((cat) => {
            const count = categoryCounts.get(cat.slug) || 0;
            const active = selectedCategory === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => onSelectCategory(cat.slug)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] text-xs font-medium transition-colors text-left ${
                  active
                    ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold'
                    : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)] hover:text-[var(--theme-text)]'
                }`}
              >
                <span className="truncate">{cat.name}</span>
                <span className="tabular-nums text-[11px] opacity-80 shrink-0">{count}</span>
              </button>
            );
          })}
        </div>

        {subcategoryOptions.length > 0 && (
          <div className="pt-2.5 mt-2.5 border-t border-[var(--theme-border)]">
            <p className="text-[11px] font-semibold text-[var(--theme-text-muted)] mb-2">
              Alt Kategori / Zanaat
            </p>
            <div className="flex flex-wrap gap-1.5">
              {subcategoryOptions.map(({ tag, count }) => {
                const active = selectedCraftTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInArray(setSelectedCraftTags, tag)}
                    className={`px-2.5 py-1 rounded-[8px] text-[11px] font-medium border transition-colors ${
                      active
                        ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'bg-[var(--theme-background)] border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-text)]'
                    }`}
                  >
                    {tag} <span className="opacity-70 tabular-nums">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </FilterAccordion>

      {/* 2. Fiyat Aralığı */}
      <FilterAccordion
        title="Fiyat Aralığı"
        badgeCount={
          (priceRange !== 'all' ? 1 : 0) +
          (parsedMinPrice !== null || parsedMaxPrice !== null ? 1 : 0)
        }
        defaultOpen
      >
        <div className="space-y-1.5">
          {PRICE_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex items-center gap-2.5 text-xs text-[var(--theme-text)] cursor-pointer py-0.5"
            >
              <input
                type="radio"
                name="catalog-price-range"
                checked={priceRange === opt.key}
                onChange={() => setPriceRange(opt.key)}
                className="w-3.5 h-3.5 accent-[var(--theme-primary)]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <div>
            <label htmlFor="filter-min-price" className="sr-only">
              Minimum fiyat
            </label>
            <input
              id="filter-min-price"
              type="number"
              min={0}
              inputMode="numeric"
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder={`Min (${priceBounds.min} ₺)`}
              className="w-full px-2.5 py-1.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)] tabular-nums focus:outline-none focus:border-[var(--theme-primary)]"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="sr-only">
              Maksimum fiyat
            </label>
            <input
              id="filter-max-price"
              type="number"
              min={0}
              inputMode="numeric"
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder={`Max (${priceBounds.max} ₺)`}
              className="w-full px-2.5 py-1.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)] tabular-nums focus:outline-none focus:border-[var(--theme-primary)]"
            />
          </div>
        </div>
      </FilterAccordion>

      {/* 3. Stok Durumu */}
      <FilterAccordion
        title="Stok Durumu"
        badgeCount={stockStatus !== 'all' ? 1 : 0}
        defaultOpen
      >
        <div className="space-y-1.5">
          {[
            { key: 'all' as StockStatusFilter, label: 'Tümü', count: categoryScopedProducts.length },
            {
              key: 'ready-stock' as StockStatusFilter,
              label: 'Stokta / Hemen Gönderim',
              count: stockCounts.readyStock,
            },
            {
              key: 'made-to-order' as StockStatusFilter,
              label: 'Sipariş Üzerine Üretim',
              count: stockCounts.madeToOrder,
            },
            ...(stockCounts.outOfStock > 0
              ? [
                  {
                    key: 'out-of-stock' as StockStatusFilter,
                    label: 'Stokta Yok',
                    count: stockCounts.outOfStock,
                  },
                ]
              : []),
          ].map((opt) => (
            <label
              key={opt.key}
              className="flex items-center justify-between gap-2 text-xs text-[var(--theme-text)] cursor-pointer py-0.5"
            >
              <span className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="catalog-stock-status"
                  checked={stockStatus === opt.key}
                  onChange={() => setStockStatus(opt.key)}
                  className="w-3.5 h-3.5 accent-[var(--theme-primary)]"
                />
                <span>{opt.label}</span>
              </span>
              <span className="text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                {opt.count}
              </span>
            </label>
          ))}
        </div>
      </FilterAccordion>

      {/* 4. Üretici / Mağaza & Bölge */}
      <FilterAccordion
        title="Üretici / Mağaza"
        badgeCount={selectedStoreIds.length + (selectedCity !== 'all' ? 1 : 0)}
        defaultOpen
      >
        <div className="space-y-1.5">
          {storeOptions.map(({ store, count }) => {
            const checked = selectedStoreIds.includes(store.id);
            return (
              <label
                key={store.id}
                className="flex items-center justify-between gap-2 text-xs text-[var(--theme-text)] cursor-pointer py-0.5"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleInArray(setSelectedStoreIds, store.id)}
                    className="w-3.5 h-3.5 accent-[var(--theme-primary)] rounded shrink-0"
                  />
                  <span className="truncate">{store.storeName}</span>
                </span>
                <span className="text-[11px] text-[var(--theme-text-muted)] tabular-nums shrink-0">
                  {count}
                </span>
              </label>
            );
          })}
        </div>

        {cityOptions.length > 1 && (
          <div className="pt-2.5 mt-2 border-t border-[var(--theme-border)]">
            <label
              htmlFor="filter-city-select"
              className="block text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1.5"
            >
              Üretim Bölgesi / Şehir
            </label>
            <select
              id="filter-city-select"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full px-2.5 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)]"
            >
              <option value="all">Tüm bölgeler ({categoryScopedProducts.length})</option>
              {cityOptions.map(({ city, count }) => (
                <option key={city} value={city}>
                  {city} ({count})
                </option>
              ))}
            </select>
          </div>
        )}
      </FilterAccordion>

      {/* 5. Renk (Dinamik Ürün Verisinden) */}
      {colorOptions.length > 0 && (
        <FilterAccordion
          title="Renk"
          badgeCount={selectedColors.length}
          defaultOpen
        >
          <div className="flex flex-wrap gap-1.5">
            {colorOptions.map(({ color, count, swatch }) => {
              const active = selectedColors.includes(color);
              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => toggleInArray(setSelectedColors, color)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[11px] font-medium border transition-colors ${
                    active
                      ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'bg-[var(--theme-background)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: swatch }}
                    aria-hidden="true"
                  />
                  <span>{color}</span>
                  <span className="opacity-70 tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>
        </FilterAccordion>
      )}

      {/* 6. Malzeme */}
      {materialOptions.length > 0 && (
        <FilterAccordion
          title="Malzeme"
          badgeCount={selectedMaterials.length}
        >
          <div className="space-y-1.5">
            {materialOptions.map(({ name, count }) => {
              const checked = selectedMaterials.includes(name);
              return (
                <label
                  key={name}
                  className="flex items-center justify-between gap-2 text-xs text-[var(--theme-text)] cursor-pointer py-0.5"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleInArray(setSelectedMaterials, name)}
                      className="w-3.5 h-3.5 accent-[var(--theme-primary)] rounded shrink-0"
                    />
                    <span className="truncate">{name}</span>
                  </span>
                  <span className="text-[11px] text-[var(--theme-text-muted)] tabular-nums shrink-0">
                    {count}
                  </span>
                </label>
              );
            })}
          </div>
        </FilterAccordion>
      )}

      {/* 7. Üretim Tekniği */}
      {techniqueOptions.length > 0 && (
        <FilterAccordion
          title="Üretim Tekniği"
          badgeCount={selectedTechniques.length}
        >
          <div className="space-y-1.5">
            {techniqueOptions.map(({ name, count }) => {
              const checked = selectedTechniques.includes(name);
              return (
                <label
                  key={name}
                  className="flex items-center justify-between gap-2 text-xs text-[var(--theme-text)] cursor-pointer py-0.5"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleInArray(setSelectedTechniques, name)}
                      className="w-3.5 h-3.5 accent-[var(--theme-primary)] rounded shrink-0"
                    />
                    <span className="truncate">{name}</span>
                  </span>
                  <span className="text-[11px] text-[var(--theme-text-muted)] tabular-nums shrink-0">
                    {count}
                  </span>
                </label>
              );
            })}
          </div>
        </FilterAccordion>
      )}

      {/* 8. Ürün Türü & Kişiselleştirme */}
      <FilterAccordion
        title="Ürün Türü ve Kişiselleştirme"
        badgeCount={
          (selectedProductionType !== 'all' ? 1 : 0) +
          (onlyCustomizable ? 1 : 0) +
          (onlyBulkOrder ? 1 : 0) +
          (selectedAgeGroup !== 'all' ? 1 : 0)
        }
      >
        <div className="space-y-1.5">
          <label className="flex items-center gap-2 text-xs text-[var(--theme-text)] cursor-pointer py-0.5">
            <input
              type="checkbox"
              checked={onlyCustomizable}
              onChange={(e) => setOnlyCustomizable(e.target.checked)}
              className="w-3.5 h-3.5 accent-[var(--theme-primary)] rounded"
            />
            <span>Kişiselleştirilebilir ürünler</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-[var(--theme-text)] cursor-pointer py-0.5">
            <input
              type="checkbox"
              checked={onlyBulkOrder}
              onChange={(e) => setOnlyBulkOrder(e.target.checked)}
              className="w-3.5 h-3.5 accent-[var(--theme-primary)] rounded"
            />
            <span>Toplu siparişe uygun</span>
          </label>
        </div>

        <div className="pt-2 mt-2 border-t border-[var(--theme-border)] space-y-1">
          <p className="text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1">
            Üretim Modeli
          </p>
          <button
            type="button"
            onClick={() => setSelectedProductionType('all')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] text-xs transition-colors ${
              selectedProductionType === 'all'
                ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold'
                : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)] hover:text-[var(--theme-text)]'
            }`}
          >
            <span>Tüm ürün türleri</span>
            <span className="tabular-nums text-[11px] opacity-80">
              {categoryScopedProducts.length}
            </span>
          </button>
          {productionTypeOptions.map(({ type, count }) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedProductionType(type)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[8px] text-xs transition-colors text-left ${
                selectedProductionType === type
                  ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold'
                  : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              <span className="truncate">{type}</span>
              <span className="tabular-nums text-[11px] opacity-80 shrink-0">{count}</span>
            </button>
          ))}
        </div>

        {selectedCategory === 'bebek-ve-cocuk' && (
          <div className="pt-2 mt-2 border-t border-[var(--theme-border)]">
            <p className="text-[11px] font-semibold text-[var(--theme-text-muted)] mb-1.5">
              Yaş Grubu
            </p>
            <div className="flex flex-wrap gap-1.5">
              {AGE_GROUP_OPTIONS.map((age) => (
                <button
                  key={age}
                  type="button"
                  onClick={() =>
                    setSelectedAgeGroup((prev) => (prev === age ? 'all' : age))
                  }
                  className={`px-2.5 py-1 rounded-[8px] text-[11px] font-medium border transition-colors ${
                    selectedAgeGroup === age
                      ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                      : 'bg-[var(--theme-background)] border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                  }`}
                >
                  {age}
                </button>
              ))}
            </div>
          </div>
        )}
      </FilterAccordion>

      {/* 9. Teslimat Süresi */}
      <FilterAccordion
        title="Teslimat Süresi"
        badgeCount={deliverySpeed !== 'all' ? 1 : 0}
      >
        <div className="space-y-1.5">
          <label className="flex items-center justify-between gap-2 text-xs text-[var(--theme-text)] cursor-pointer py-0.5">
            <span className="inline-flex items-center gap-2">
              <input
                type="radio"
                name="catalog-delivery-speed"
                checked={deliverySpeed === 'all'}
                onChange={() => setDeliverySpeed('all')}
                className="w-3.5 h-3.5 accent-[var(--theme-primary)]"
              />
              <span>Tüm teslimat süreleri</span>
            </span>
            <span className="text-[11px] text-[var(--theme-text-muted)] tabular-nums">
              {categoryScopedProducts.length}
            </span>
          </label>
          {DELIVERY_OPTIONS.filter((opt) => deliveryCounts[opt.key] > 0).map((opt) => (
            <label
              key={opt.key}
              className="flex items-center justify-between gap-2 text-xs text-[var(--theme-text)] cursor-pointer py-0.5"
            >
              <span className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="catalog-delivery-speed"
                  checked={deliverySpeed === opt.key}
                  onChange={() => setDeliverySpeed(opt.key)}
                  className="w-3.5 h-3.5 accent-[var(--theme-primary)]"
                />
                <span>{opt.label}</span>
              </span>
              <span className="text-[11px] text-[var(--theme-text-muted)] tabular-nums">
                {deliveryCounts[opt.key]}
              </span>
            </label>
          ))}
        </div>
      </FilterAccordion>

      {/* 10. Değerlendirme Puanı */}
      <FilterAccordion
        title="Değerlendirme Puanı"
        badgeCount={(minRating > 0 ? 1 : 0) + (onlyWithReviews ? 1 : 0)}
      >
        <div className="space-y-1.5">
          {[0, 4.9, 4.8, 4.5].map((ratingVal) => (
            <label
              key={ratingVal}
              className="flex items-center gap-2 text-xs text-[var(--theme-text)] cursor-pointer py-0.5"
            >
              <input
                type="radio"
                name="catalog-min-rating"
                checked={minRating === ratingVal}
                onChange={() => setMinRating(ratingVal)}
                className="w-3.5 h-3.5 accent-[var(--theme-primary)]"
              />
              {ratingVal === 0 ? (
                <span>Tüm puanlar</span>
              ) : (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Star className="w-3 h-3 text-[var(--theme-accent)] fill-current" />
                  <span>{ratingVal.toFixed(1)} ve üzeri</span>
                </span>
              )}
            </label>
          ))}
          <label className="flex items-center gap-2 text-xs text-[var(--theme-text)] cursor-pointer pt-2 mt-1.5 border-t border-[var(--theme-border)]">
            <input
              type="checkbox"
              checked={onlyWithReviews}
              onChange={(e) => setOnlyWithReviews(e.target.checked)}
              className="w-3.5 h-3.5 accent-[var(--theme-primary)] rounded"
            />
            <span>Değerlendirme yorumu olanlar</span>
          </label>
        </div>
      </FilterAccordion>
    </div>
  );

  return (
    <section
      aria-label={activeCategoryObj ? activeCategoryObj.name : 'ARASTA Çarşı'}
      className="min-h-screen bg-[var(--theme-background)] pb-16"
    >
      {/* TOP HEADER BAR — COMPACT, COMMERCE-FIRST (NO OVERSIZED HERO) */}
      <div className="border-b border-[var(--theme-border)] bg-[var(--theme-surface)]">
        <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 py-5 sm:py-6">
          {/* Breadcrumb */}
          <nav
            aria-label="Sayfa konumu"
            className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--theme-text-muted)] mb-3"
          >
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-[var(--theme-text)] transition-colors"
            >
              Ana Sayfa
            </button>
            <span aria-hidden="true">/</span>
            {activeCategoryObj ? (
              <>
                <button
                  type="button"
                  onClick={() => onSelectCategory('all')}
                  className="hover:text-[var(--theme-text)] transition-colors"
                >
                  ARASTA Çarşı
                </button>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-[var(--theme-text)]">
                  {activeCategoryObj.name}
                </span>
              </>
            ) : (
              <span className="font-semibold text-[var(--theme-text)]">ARASTA Çarşı</span>
            )}
          </nav>

          {/* BAZAAR MAIN HEADER vs CATEGORY DETAIL HEADER */}
          {!activeCategoryObj ? (
            <div className="space-y-5">
              {/* Row 1: Title, Short Description & Live Count */}
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="max-w-3xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] tracking-tight">
                      ARASTA Çarşı
                    </h1>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs font-semibold text-[var(--theme-text)] tabular-nums">
                      {publishedProducts.length} el emeği ürün · {stores.length} atölye
                    </span>
                  </div>
                  <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 leading-relaxed">
                    Türkiye&apos;nin dört bir yanındaki kadın kooperatifleri, bağımsız atölyeler ve zanaatkârlardan doğrudan alışveriş yapabileceğiniz el emeği pazaryeri.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs text-[var(--theme-text-muted)] shrink-0">
                  <PackageCheck className="w-4 h-4 text-[var(--theme-primary)]" />
                  <span>
                    <strong className="text-[var(--theme-text)] tabular-nums">
                      {stockCounts.readyStock}
                    </strong>{' '}
                    hemen kargoya hazır ürün
                  </span>
                </div>
              </div>

              {/* Row 2: Direct Category Links */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                <button
                  type="button"
                  onClick={() => onSelectCategory('all')}
                  className="px-3.5 py-2 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  Tüm Ürünler ({publishedProducts.length})
                </button>
                {activeCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => onSelectCategory(cat.slug)}
                    className="px-3.5 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] hover:border-[var(--theme-primary)] text-xs font-medium text-[var(--theme-text)] whitespace-nowrap shrink-0 transition-colors"
                  >
                    {cat.name}{' '}
                    <span className="text-[var(--theme-text-muted)] tabular-nums">
                      ({categoryCounts.get(cat.slug) || 0})
                    </span>
                  </button>
                ))}
              </div>

              {/* Row 3: Compact Curated Collections Strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {activeCollections.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => onSelectCategory(col.categorySlug)}
                    className="group flex items-center gap-3.5 p-2.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] hover:border-[var(--theme-primary)] transition-colors text-left"
                  >
                    <div className="w-20 h-16 rounded-[8px] overflow-hidden shrink-0 bg-[var(--theme-surface-muted)]">
                      <MediaFrame
                        src={col.image}
                        alt={col.title}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-[var(--theme-accent)] truncate">
                        {col.season} · {categoryCounts.get(col.categorySlug) || col.itemCount} ürün
                      </p>
                      <h2 className="text-xs sm:text-sm font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-primary)] line-clamp-1 mt-0.5">
                        {col.title}
                      </h2>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--theme-text-muted)] group-hover:text-[var(--theme-primary)] mt-1">
                        <span>Seçkiyi Gör</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Compact Category Detail Header with Authentic Product Visual */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl sm:text-3xl font-bold text-[var(--theme-text)] tracking-tight">
                      {activeCategoryObj.name}
                    </h1>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-xs font-semibold text-[var(--theme-text)] tabular-nums">
                      {categoryScopedProducts.length} ürün
                    </span>
                  </div>
                  <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 max-w-2xl leading-relaxed">
                    {activeCategoryObj.subtitle}
                  </p>

                  {/* Subcategories Strip (Data-Derived) */}
                  {subcategoryOptions.length > 0 && (
                    <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[var(--theme-text-muted)] mr-1">
                        Alt kategoriler:
                      </span>
                      {subcategoryOptions.map(({ tag, count }) => {
                        const active = selectedCraftTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleInArray(setSelectedCraftTags, tag)}
                            className={`px-3 py-1 rounded-[8px] text-xs font-medium border transition-colors ${
                              active
                                ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                                : 'bg-[var(--theme-background)] border-[var(--theme-border)] text-[var(--theme-text)] hover:border-[var(--theme-primary)]'
                            }`}
                          >
                            {tag}{' '}
                            <span className="opacity-70 tabular-nums">({count})</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Authentic Category Product Thumbnail */}
                <div className="w-full md:w-56 lg:w-64 aspect-[16/10] rounded-[8px] overflow-hidden border border-[var(--theme-border)] shrink-0 bg-[var(--theme-surface-muted)]">
                  <MediaFrame
                    src={activeCategoryObj.image}
                    alt={`${activeCategoryObj.name} el emeği ürünleri`}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Compact Sibling Category Switcher */}
              <div className="pt-3 border-t border-[var(--theme-border)] flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => onSelectCategory('all')}
                  className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] hover:border-[var(--theme-primary)] text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] whitespace-nowrap shrink-0 transition-colors"
                >
                  Tüm Çarşı ({publishedProducts.length})
                </button>
                {activeCategories.map((cat) => {
                  const active = cat.slug === selectedCategory;
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => onSelectCategory(cat.slug)}
                      className={`px-3 py-1.5 rounded-[8px] text-xs whitespace-nowrap shrink-0 transition-colors border ${
                        active
                          ? 'bg-[var(--theme-primary)] border-[var(--theme-primary)] text-[var(--theme-on-primary)] font-semibold'
                          : 'bg-[var(--theme-background)] border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:border-[var(--theme-primary)] hover:text-[var(--theme-text)] font-medium'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* MAIN CONTENT AREA — UNIFIED DESKTOP WIDTH + STICKY LEFT FILTERS */}
      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 pt-6">
        <div className="lg:flex lg:items-start lg:gap-6 xl:gap-8">
          {/* DESKTOP LEFT STICKY FILTER SIDEBAR */}
          <aside
            aria-label="Ürün filtreleri"
            className="hidden lg:block lg:w-[272px] xl:w-[288px] shrink-0 sticky top-[76px]"
          >
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--theme-border)]">
                <div className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-[var(--theme-primary)]" />
                  <h2 className="text-sm font-bold text-[var(--theme-text)]">Filtreler</h2>
                  {activeFilterCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-[6px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[11px] font-bold tabular-nums">
                      {activeFilterCount}
                    </span>
                  )}
                </div>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={
                      selectedCategory !== 'all' ? resetScopedFiltersOnly : resetAllFilters
                    }
                    className="text-xs font-semibold text-[var(--theme-accent)] hover:underline underline-offset-4"
                  >
                    Temizle
                  </button>
                )}
              </div>

              {filterPanelBody}
            </div>
          </aside>

          {/* RIGHT MAIN CATALOG AREA */}
          <div className="flex-1 min-w-0 space-y-4">
            {/* TOOLBAR: SEARCH + RESULT COUNT + SORT + MOBILE CONTROLS */}
            <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] p-3 sm:p-4 flex flex-col gap-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                {/* Inline Catalog Search */}
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[var(--theme-text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchQueryChange(e.target.value)}
                    placeholder="Ürün, zanaat, malzeme veya atölye ara..."
                    aria-label="Çarşı içinde ara"
                    className="w-full pl-9 pr-8 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs sm:text-sm text-[var(--theme-text)] placeholder:text-[var(--theme-text-muted)] focus:outline-none focus:border-[var(--theme-primary)]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => onSearchQueryChange('')}
                      aria-label="Aramayı temizle"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Desktop Count & Sort Select */}
                <div className="hidden lg:flex items-center gap-4 shrink-0">
                  <span className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                    <strong className="text-[var(--theme-text)] font-bold">
                      {filteredProducts.length}
                    </strong>{' '}
                    ürün listeleniyor
                  </span>

                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="catalog-sort-select"
                      className="text-xs font-semibold text-[var(--theme-text-muted)] whitespace-nowrap"
                    >
                      Sırala:
                    </label>
                    <select
                      id="catalog-sort-select"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as CatalogSortBy)}
                      className="px-3 py-2 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] text-xs font-semibold text-[var(--theme-text)] focus:outline-none focus:border-[var(--theme-primary)] cursor-pointer"
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Mobile Filter & Sort Action Buttons */}
                <div className="grid grid-cols-2 gap-2 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileFilterOpen(true)}
                    className="h-10 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] flex items-center justify-center gap-2 text-xs font-semibold text-[var(--theme-text)]"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--theme-primary)]" />
                    <span>Filtrele</span>
                    {activeFilterCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-[4px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-[10px] font-bold tabular-nums">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileSortOpen(true)}
                    className="h-10 px-3 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--theme-text)]"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-[var(--theme-primary)]" />
                    <span className="truncate">{currentSortLabel}</span>
                  </button>
                </div>
              </div>

              {/* Mobile result count + Active Filter Chips */}
              {(activeChips.length > 0 || true) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--theme-border)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-[var(--theme-text-muted)] tabular-nums lg:hidden mr-1">
                      <strong className="text-[var(--theme-text)]">
                        {filteredProducts.length}
                      </strong>{' '}
                      ürün
                    </span>
                    {activeChips.length === 0 ? (
                      <span className="hidden lg:inline text-xs text-[var(--theme-text-muted)]">
                        {activeCategoryObj
                          ? `${activeCategoryObj.name} kategorisindeki tüm el emeği ürünler gösteriliyor.`
                          : 'Tüm kategorilerdeki el emeği ürünler listeleniyor. Sol panelden daraltabilirsiniz.'}
                      </span>
                    ) : (
                      activeChips.map((chip) => (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={chip.onRemove}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[var(--theme-surface-muted)] border border-[var(--theme-border)] hover:border-[var(--theme-primary)] text-[11px] font-semibold text-[var(--theme-text)] transition-colors"
                        >
                          <span>{chip.label}</span>
                          <X className="w-3 h-3 text-[var(--theme-text-muted)]" />
                        </button>
                      ))
                    )}
                  </div>

                  {activeChips.length > 0 && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4 whitespace-nowrap"
                    >
                      Tüm Filtreleri Temizle
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* CONTENT STATES: ERROR / LOADING / EMPTY / PRODUCT GRID */}
            {error ? (
              <div
                role="alert"
                className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] px-6 py-14 text-center max-w-2xl mx-auto"
              >
                <div className="w-11 h-11 rounded-[8px] bg-[var(--theme-surface-muted)] border border-[var(--theme-border)] mx-auto flex items-center justify-center text-[var(--theme-accent)]">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[var(--theme-text)] mt-4">
                  Ürün listesi şu anda yüklenemedi
                </h2>
                <p className="text-sm text-[var(--theme-text-muted)] mt-1.5 leading-relaxed">
                  {error}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (onRetry) {
                        onRetry();
                      } else {
                        resetAllFilters();
                      }
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Tekrar Dene</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBackHome}
                    className="px-5 py-2.5 rounded-[8px] border border-[var(--theme-border)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:border-[var(--theme-primary)] transition-colors"
                  >
                    Ana Sayfaya Dön
                  </button>
                </div>
              </div>
            ) : isLoading ? (
              <div
                aria-busy="true"
                aria-label="Ürünler yükleniyor"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5"
              >
                {Array.from({ length: 8 }).map((_, idx) => (
                  <ProductCardSkeleton key={idx} />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="space-y-8">
                {/* Empty Results Explanation & Clear CTAs */}
                <div className="rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] py-12 px-6 text-center">
                  <h2 className="text-xl sm:text-2xl font-bold text-[var(--theme-text)]">
                    Seçtiğiniz kriterlere uygun ürün bulunamadı
                  </h2>
                  <p className="text-sm text-[var(--theme-text-muted)] mt-2 max-w-lg mx-auto leading-relaxed">
                    {searchQuery.trim()
                      ? `“${searchQuery.trim()}” araması ve seçili filtrelerle eşleşen bir el emeği ürün bulunamadı.`
                      : 'Aktif filtre kombinasyonu ile eşleşen ürün bulunamadı. Filtreleri azaltarak veya alternatif kategorilere göz atarak devam edebilirsiniz.'}
                  </p>

                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    {selectedCategory !== 'all' && (
                      <button
                        type="button"
                        onClick={resetScopedFiltersOnly}
                        className="px-4 py-2.5 rounded-[8px] border border-[var(--theme-primary)] text-xs sm:text-sm font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)] transition-colors"
                      >
                        Bu Kategorideki Filtreleri Sıfırla
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="px-5 py-2.5 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs sm:text-sm font-semibold hover:bg-[var(--theme-primary-hover)] transition-colors"
                    >
                      Tüm Filtreleri Temizle
                    </button>
                  </div>

                  {/* Alternative Category Suggestions */}
                  {alternativeCategories.length > 0 && (
                    <div className="mt-7 pt-6 border-t border-[var(--theme-border)]">
                      <p className="text-xs font-semibold text-[var(--theme-text-muted)] mb-2.5">
                        Alternatif kategorilere göz atın
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        {alternativeCategories.map((cat) => (
                          <button
                            key={cat.slug}
                            type="button"
                            onClick={() => {
                              resetScopedFiltersOnly();
                              onSelectCategory(cat.slug);
                            }}
                            className="px-3 py-1.5 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-background)] hover:border-[var(--theme-primary)] text-xs font-medium text-[var(--theme-text)] transition-colors"
                          >
                            {cat.name}{' '}
                            <span className="text-[var(--theme-text-muted)] tabular-nums">
                              ({categoryCounts.get(cat.slug) || 0})
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Suggested Curated Products */}
                {suggestedProducts.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-[var(--theme-text)]">
                        Önerilen El Emeği Ürünler
                      </h3>
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="text-xs font-semibold text-[var(--theme-primary)] hover:underline underline-offset-4"
                      >
                        Tüm Çarşıyı Gör
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                      {suggestedProducts.map((product) => (
                        <ProductCard
                          key={product.id}
                          product={product}
                          isFavorite={favoriteIds.includes(product.id)}
                          onToggleFavorite={onToggleFavorite}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    isFavorite={favoriteIds.includes(product.id)}
                    onToggleFavorite={onToggleFavorite}
                    onAddToCart={onAddToCart}
                    onSelectProduct={onSelectProduct}
                    onOpenStore={onOpenStore}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MOBILE SORT BOTTOM SHEET */}
      {mobileSortOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Sıralama Seçenekleri"
          onClick={() => setMobileSortOpen(false)}
        >
          <div
            className="w-full bg-[var(--theme-surface)] border-t border-[var(--theme-border)] rounded-t-[8px] p-5 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--theme-border)]">
              <h3 className="text-base font-bold text-[var(--theme-text)]">Sıralama</h3>
              <button
                type="button"
                onClick={() => setMobileSortOpen(false)}
                aria-label="Sıralamayı kapat"
                className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1">
              {SORT_OPTIONS.map((opt) => {
                const active = sortBy === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setSortBy(opt.key);
                      setMobileSortOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-3 rounded-[8px] text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--theme-primary)] text-[var(--theme-on-primary)]'
                        : 'text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Check className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE FILTER BOTTOM SHEET / DRAWER */}
      {mobileFilterOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Ürün Filtreleri"
          onClick={() => setMobileFilterOpen(false)}
        >
          <div
            className="w-full max-h-[88vh] bg-[var(--theme-surface)] border-t border-[var(--theme-border)] rounded-t-[8px] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--theme-border)] flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold text-[var(--theme-text)]">
                  Filtreler {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)] tabular-nums">
                  {filteredProducts.length} eşleşen el emeği ürün
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                aria-label="Filtreleri kapat"
                className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-muted)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">{filterPanelBody}</div>

            <div className="p-4 border-t border-[var(--theme-border)] bg-[var(--theme-background)] grid grid-cols-2 gap-2.5 shrink-0">
              <button
                type="button"
                onClick={resetAllFilters}
                className="h-11 rounded-[8px] border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold text-[var(--theme-text)]"
              >
                Temizle {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="h-11 rounded-[8px] bg-[var(--theme-primary)] text-[var(--theme-on-primary)] text-xs font-semibold tabular-nums"
              >
                Uygula ({filteredProducts.length} ürün)
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

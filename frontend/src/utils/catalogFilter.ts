import {
  ArtisanStore,
  CategorySlug,
  DeliverySpeed,
  Product,
  ProductionType,
} from '../types/mall';

export type PriceRangeKey = 'all' | 'under-2000' | '2000-4500' | 'over-4500';
export type CatalogSortBy =
  | 'featured'
  | 'newest'
  | 'bestsellers'
  | 'price-asc'
  | 'price-desc'
  | 'rating-desc'
  | 'fastest';
export type StockStatusFilter = 'all' | 'ready-stock' | 'made-to-order' | 'out-of-stock';

export interface CatalogFilterState {
  selectedCategory: CategorySlug | 'all';
  searchQuery: string;
  selectedCity: string;
  selectedStoreIds: string[];
  selectedMaterials: string[];
  selectedColors: string[];
  selectedTechniques: string[];
  selectedProductionType: ProductionType | 'all';
  selectedCraftTags: string[];
  selectedAgeGroup: string;
  deliverySpeed: DeliverySpeed | 'all';
  stockStatus: StockStatusFilter;
  priceRange: PriceRangeKey;
  minPrice: number | null;
  maxPrice: number | null;
  minRating: number;
  onlyWithReviews: boolean;
  onlyCustomizable: boolean;
  onlyBulkOrder: boolean;
  sortBy: CatalogSortBy;
}

export const INITIAL_CATALOG_FILTERS: CatalogFilterState = {
  selectedCategory: 'all',
  searchQuery: '',
  selectedCity: 'all',
  selectedStoreIds: [],
  selectedMaterials: [],
  selectedColors: [],
  selectedTechniques: [],
  selectedProductionType: 'all',
  selectedCraftTags: [],
  selectedAgeGroup: 'all',
  deliverySpeed: 'all',
  stockStatus: 'all',
  priceRange: 'all',
  minPrice: null,
  maxPrice: null,
  minRating: 0,
  onlyWithReviews: false,
  onlyCustomizable: false,
  onlyBulkOrder: false,
  sortBy: 'featured',
};

export const COLOR_SWATCH_MAP: Record<string, string> = {
  'Doğal Keten': '#DFD3C3',
  'Krem İpek': '#F4EFE6',
  'Adaçayı Yeşili': '#8B9A8B',
  'Toz Gül': '#D8B4B4',
  'Altın Kurdele': '#C5A059',
  'Ceviz Kahve': '#6F4E37',
  'Ham Pamuk': '#EFE9DC',
  'Zeytin Yeşili': '#556B2F',
  'Toprak Kırmızı': '#9E4735',
  'Bordo': '#6E2231',
};

export function normalizeTurkish(value: string): string {
  return value.toLocaleLowerCase('tr-TR').trim();
}

export function getProductRatingSummary(product: Product): {
  rating: number;
  reviewCount: number;
  isExampleScore: boolean;
} {
  if (product.reviews && product.reviews.length > 0) {
    const sum = product.reviews.reduce((acc, r) => acc + r.rating, 0);
    return {
      rating: Number((sum / product.reviews.length).toFixed(1)),
      reviewCount: product.reviews.length,
      isExampleScore: true,
    };
  }
  // Deterministic preview score for items without sample review records yet (4.7 – 5.0)
  const hash = product.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const derived = 4.7 + (hash % 4) * 0.1;
  return {
    rating: Number(Math.min(5.0, derived).toFixed(1)),
    reviewCount: 0,
    isExampleScore: true,
  };
}

export function isProductOutOfStock(product: Product): boolean {
  return product.listingStatus === 'Tükendi' || product.stock === 0;
}

export function isProductReadyInStock(product: Product): boolean {
  return (
    product.isReadyToShip &&
    product.listingStatus !== 'Tükendi' &&
    (product.stock === undefined || product.stock > 0)
  );
}

export function extractMaterialKey(product: Product): string {
  const src = normalizeTurkish(`${product.materialTag || ''} ${product.material}`);
  if (src.includes('ipek')) return 'İpek';
  if (src.includes('keten')) return 'Ham Keten';
  if (src.includes('organik pamuk') || src.includes('pamuk')) return 'Organik Pamuk';
  if (src.includes('ceviz') || src.includes('zeytin') || src.includes('kayın') || src.includes('ahşap')) {
    return 'Doğal Ahşap';
  }
  if (src.includes('seramik') || src.includes('kil') || src.includes('cam')) return 'Seramik & Cam';
  if (src.includes('gümüş') || src.includes('pirinç') || src.includes('altın')) return 'Pirinç & Gümüş';
  if (src.includes('yün')) return 'Doğal Yün';
  return product.materialTag || 'Doğal Malzeme';
}

export function extractTechniqueKey(product: Product): string {
  const src = normalizeTurkish(
    `${product.subCraft} ${product.technique || ''} ${(product.craftTags || []).join(' ')}`
  );
  if (src.includes('iğne oyası')) return 'İğne Oyası';
  if (src.includes('amigurumi')) return 'Amigurumi';
  if (src.includes('kanaviçe')) return 'Kanaviçe';
  if (src.includes('makrome')) return 'Makrome';
  if (src.includes('dantel') || src.includes('tığ')) return 'Dantel & Tığ İşi';
  if (src.includes('örgü')) return 'El Örgüsü';
  if (src.includes('nakış')) return 'El Nakışı';
  if (src.includes('oyma') || src.includes('torna') || src.includes('ahşap')) {
    return 'Ahşap Oymacılığı & Torna';
  }
  if (src.includes('dokuma')) return 'El Tezgâhı Dokuma';
  if (src.includes('seramik') || src.includes('cam') || src.includes('çömlek')) {
    return 'Seramik & Cam İşçiliği';
  }
  if (src.includes('bez bebek')) return 'El Dikimi Bez Bebek';
  return product.subCraft;
}

export interface ColorFacetOption {
  color: string;
  count: number;
  swatch: string;
}

export function extractColorFacetOptions(products: Product[]): ColorFacetOption[] {
  const counts = new Map<string, number>();
  products.forEach((p) => {
    (p.availableColors || []).forEach((col) => {
      counts.set(col, (counts.get(col) || 0) + 1);
    });
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'))
    .map(([color, count]) => ({
      color,
      count,
      swatch: COLOR_SWATCH_MAP[color] || '#D5C6AE',
    }));
}

export interface SubcategoryTagOption {
  tag: string;
  count: number;
}

export function extractSubcategoryTagOptions(
  products: Product[],
  preferredOrder: string[] = []
): SubcategoryTagOption[] {
  const counts = new Map<string, number>();
  products.forEach((p) => {
    const seenForProduct = new Set<string>();
    (p.craftTags || []).forEach((t) => {
      const cleaned = t.trim();
      if (!cleaned) return;
      const norm = normalizeTurkish(cleaned);
      if (!seenForProduct.has(norm)) {
        seenForProduct.add(norm);
        counts.set(cleaned, (counts.get(cleaned) || 0) + 1);
      }
    });
  });

  // Deduplicate singular/plural variants if preferredOrder contains canonical labels
  const result: SubcategoryTagOption[] = [];
  const usedNorms = new Set<string>();

  for (const pref of preferredOrder) {
    const prefNorm = normalizeTurkish(pref);
    const matchingCount = products.filter((p) =>
      `${p.title} ${p.subCraft} ${(p.craftTags || []).join(' ')}`
        .toLocaleLowerCase('tr-TR')
        .includes(prefNorm)
    ).length;
    if (matchingCount > 0 && !usedNorms.has(prefNorm)) {
      usedNorms.add(prefNorm);
      result.push({ tag: pref, count: matchingCount });
    }
  }

  for (const [tag, count] of Array.from(counts.entries()).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr')
  )) {
    const norm = normalizeTurkish(tag);
    if (usedNorms.has(norm)) continue;
    // Skip near-duplicate plural if singular already included
    const isNearDuplicate = Array.from(usedNorms).some(
      (existing) =>
        (norm.startsWith(existing) && norm.length - existing.length <= 4) ||
        (existing.startsWith(norm) && existing.length - norm.length <= 4)
    );
    if (isNearDuplicate) continue;
    usedNorms.add(norm);
    result.push({ tag, count });
  }

  return result.slice(0, 10);
}

export function extractStockStatusCounts(products: Product[]): {
  readyStock: number;
  madeToOrder: number;
  outOfStock: number;
} {
  let readyStock = 0;
  let madeToOrder = 0;
  let outOfStock = 0;
  products.forEach((p) => {
    if (isProductOutOfStock(p)) {
      outOfStock += 1;
    } else if (isProductReadyInStock(p)) {
      readyStock += 1;
    } else {
      madeToOrder += 1;
    }
  });
  return { readyStock, madeToOrder, outOfStock };
}

export function matchesAgeGroup(product: Product, ageGroup: string): boolean {
  if (ageGroup === 'all') return true;
  const text = normalizeTurkish(
    `${product.title} ${product.description} ${product.dimensions} ${product.subCraft} ${(product.craftTags || []).join(' ')}`
  );
  if (ageGroup === '0-12 Ay') {
    return (
      text.includes('yenidoğan') ||
      text.includes('0–12') ||
      text.includes('0-12') ||
      text.includes('çıngırak') ||
      text.includes('battaniye') ||
      text.includes('bebek')
    );
  }
  if (ageGroup === '1-3 Yaş') {
    return (
      text.includes('1–3') ||
      text.includes('1-3') ||
      text.includes('amigurumi') ||
      text.includes('oyuncak') ||
      text.includes('hırka') ||
      text.includes('bere')
    );
  }
  if (ageGroup === '3+ Yaş') {
    return (
      text.includes('bez bebek') ||
      text.includes('ahşap') ||
      text.includes('araba') ||
      text.includes('denge') ||
      text.includes('3+')
    );
  }
  return true;
}

export function matchesPriceRange(product: Product, priceRange: PriceRangeKey): boolean {
  if (priceRange === 'all') return true;
  if (priceRange === 'under-2000') return product.price < 2000;
  if (priceRange === '2000-4500') return product.price >= 2000 && product.price <= 4500;
  if (priceRange === 'over-4500') return product.price > 4500;
  return true;
}

export function matchesSearchQuery(product: Product, query: string): boolean {
  const q = normalizeTurkish(query);
  if (!q) return true;
  const haystack = normalizeTurkish(
    [
      product.title,
      product.description,
      product.categoryLabel,
      product.subCraft,
      product.artisanName,
      product.storeName,
      product.artisanCity,
      product.material,
      product.materialTag || '',
      product.technique || '',
      product.productionType,
      ...(product.craftTags || []),
      ...(product.availableColors || []),
    ].join(' ')
  );
  // Multi-word AND matching so searches like "keten nallıhan" work naturally
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.every((token) => haystack.includes(token));
}

export function filterAndSortCatalogProducts(
  products: Product[],
  filters: CatalogFilterState,
  stores?: ArtisanStore[]
): Product[] {
  const storeOrdersMap = new Map<string, number>();
  if (stores) {
    stores.forEach((s) => storeOrdersMap.set(s.id, s.completedOrders || 0));
  }

  const indexMap = new Map<string, number>();
  products.forEach((p, idx) => indexMap.set(p.id, idx));

  const filtered = products.filter((p) => {
    // Hide unpublished drafts if any exist
    if (p.listingStatus === 'Taslak') {
      return false;
    }

    if (filters.selectedCategory !== 'all' && p.categorySlug !== filters.selectedCategory) {
      return false;
    }
    if (!matchesSearchQuery(p, filters.searchQuery)) {
      return false;
    }
    if (filters.selectedCity !== 'all' && p.artisanCity !== filters.selectedCity) {
      return false;
    }
    if (filters.selectedStoreIds.length > 0 && !filters.selectedStoreIds.includes(p.storeId)) {
      return false;
    }
    if (filters.selectedMaterials.length > 0) {
      const matKey = extractMaterialKey(p);
      if (!filters.selectedMaterials.includes(matKey)) return false;
    }
    if (filters.selectedColors.length > 0) {
      const prodColors = (p.availableColors || []).map(normalizeTurkish);
      const anyColorMatch = filters.selectedColors.some((c) =>
        prodColors.includes(normalizeTurkish(c))
      );
      if (!anyColorMatch) return false;
    }
    if (filters.selectedTechniques.length > 0) {
      const techKey = extractTechniqueKey(p);
      if (!filters.selectedTechniques.includes(techKey)) return false;
    }
    if (
      filters.selectedProductionType !== 'all' &&
      p.productionType !== filters.selectedProductionType
    ) {
      return false;
    }
    if (filters.selectedCraftTags.length > 0) {
      const haystack = normalizeTurkish(
        `${p.title} ${p.subCraft} ${(p.craftTags || []).join(' ')}`
      );
      const matchesAny = filters.selectedCraftTags.some((tag) =>
        haystack.includes(normalizeTurkish(tag))
      );
      if (!matchesAny) return false;
    }
    if (!matchesAgeGroup(p, filters.selectedAgeGroup)) {
      return false;
    }
    if (filters.deliverySpeed !== 'all' && p.deliverySpeed !== filters.deliverySpeed) {
      return false;
    }
    if (filters.stockStatus === 'ready-stock' && !isProductReadyInStock(p)) {
      return false;
    }
    if (
      filters.stockStatus === 'made-to-order' &&
      (p.isReadyToShip || isProductOutOfStock(p))
    ) {
      return false;
    }
    if (filters.stockStatus === 'out-of-stock' && !isProductOutOfStock(p)) {
      return false;
    }
    if (!matchesPriceRange(p, filters.priceRange)) {
      return false;
    }
    if (filters.minPrice !== null && p.price < filters.minPrice) {
      return false;
    }
    if (filters.maxPrice !== null && p.price > filters.maxPrice) {
      return false;
    }
    if (filters.minRating > 0) {
      const summary = getProductRatingSummary(p);
      if (summary.rating < filters.minRating) return false;
    }
    if (filters.onlyWithReviews && (!p.reviews || p.reviews.length === 0)) {
      return false;
    }
    if (filters.onlyCustomizable && !p.isCustomizable) {
      return false;
    }
    if (filters.onlyBulkOrder && !p.supportsBulkOrder) {
      return false;
    }
    return true;
  });

  const sorted = [...filtered];

  if (filters.sortBy === 'price-asc') {
    sorted.sort((a, b) => a.price - b.price || a.title.localeCompare(b.title, 'tr'));
  } else if (filters.sortBy === 'price-desc') {
    sorted.sort((a, b) => b.price - a.price || a.title.localeCompare(b.title, 'tr'));
  } else if (filters.sortBy === 'fastest') {
    sorted.sort((a, b) => a.deliveryDays - b.deliveryDays || a.price - b.price);
  } else if (filters.sortBy === 'rating-desc') {
    sorted.sort((a, b) => {
      const ra = getProductRatingSummary(a);
      const rb = getProductRatingSummary(b);
      if (rb.rating !== ra.rating) return rb.rating - ra.rating;
      if (rb.reviewCount !== ra.reviewCount) return rb.reviewCount - ra.reviewCount;
      return a.price - b.price;
    });
  } else if (filters.sortBy === 'newest') {
    sorted.sort((a, b) => {
      const newDiff = Number(Boolean(b.isNew)) - Number(Boolean(a.isNew));
      if (newDiff !== 0) return newDiff;
      const vendorDiff =
        Number(b.id.startsWith('prod-vendor-')) - Number(a.id.startsWith('prod-vendor-'));
      if (vendorDiff !== 0) return vendorDiff;
      return (indexMap.get(b.id) ?? 0) - (indexMap.get(a.id) ?? 0);
    });
  } else if (filters.sortBy === 'bestsellers') {
    const scoreOf = (p: Product) => {
      const summary = getProductRatingSummary(p);
      const storeOrders = storeOrdersMap.get(p.storeId) ?? 300;
      return (
        storeOrders +
        summary.reviewCount * 85 +
        Math.round(summary.rating * 20) +
        (p.supportsBulkOrder ? 40 : 0) +
        (p.isReadyToShip ? 25 : 0)
      );
    };
    sorted.sort((a, b) => scoreOf(b) - scoreOf(a) || a.price - b.price);
  }
  // 'featured' keeps curated catalog order

  return sorted;
}

export function countActiveCatalogFilters(filters: CatalogFilterState): number {
  let count = 0;
  if (filters.searchQuery.trim()) count += 1;
  if (filters.selectedCity !== 'all') count += 1;
  count += filters.selectedStoreIds.length;
  count += filters.selectedMaterials.length;
  count += filters.selectedColors.length;
  count += filters.selectedTechniques.length;
  if (filters.selectedProductionType !== 'all') count += 1;
  count += filters.selectedCraftTags.length;
  if (filters.selectedAgeGroup !== 'all') count += 1;
  if (filters.deliverySpeed !== 'all') count += 1;
  if (filters.stockStatus !== 'all') count += 1;
  if (filters.priceRange !== 'all') count += 1;
  if (filters.minPrice !== null || filters.maxPrice !== null) count += 1;
  if (filters.minRating > 0) count += 1;
  if (filters.onlyWithReviews) count += 1;
  if (filters.onlyCustomizable) count += 1;
  if (filters.onlyBulkOrder) count += 1;
  return count;
}

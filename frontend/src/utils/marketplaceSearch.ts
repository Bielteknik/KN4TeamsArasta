import {
  ArtisanStore,
  CategorySlug,
  Collection,
  CraftLearningItem,
  EditorialStory,
  Product,
} from '../types/mall';
import { CATEGORIES, FEATURED_COLLECTIONS } from '../data/mallData';
import { CRAFT_LEARNING_ITEMS, EDITORIAL_STORIES } from '../data/editorialData';

export const SEARCH_HISTORY_STORAGE_KEY = 'arasta_v7_search_history';
export const MAX_SEARCH_HISTORY_ITEMS = 8;

/**
 * Editoryal olarak belirlenmiş örnek popüler aramalar.
 * Gerçek arama analitiği bulunmadığından kullanıcı davranışı gibi sunulmaz.
 */
export const EDITORIAL_POPULAR_SEARCH_TERMS: readonly string[] = [
  'İğne oyası',
  'El yapımı seramik',
  'Amigurumi',
  'Kişiye özel hediyeler',
  'Ahşap tasarım',
  'Kanaviçe',
  'El dokuması tekstil',
];

export interface SearchCategoryResult {
  id: string;
  slug: CategorySlug;
  name: string;
  subtitle: string;
  productCount: number;
  isSubcategory: boolean;
  parentCategoryName?: string;
  featuredCrafts: string[];
  image: string;
}

export interface SearchCollectionResult {
  id: string;
  title: string;
  subtitle: string;
  categorySlug: CategorySlug;
  storeId: string;
  storeName: string;
  seasonLabel: string;
  productCount: number;
  image: string;
  isFeatured: boolean;
}

export interface MarketplaceSearchResults {
  products: Product[];
  categories: SearchCategoryResult[];
  artisans: ArtisanStore[];
  stores: ArtisanStore[];
  collections: SearchCollectionResult[];
  stories: EditorialStory[];
  workshops: CraftLearningItem[];
  totalCount: number;
}

export type SearchSortOption = 'relevance' | 'newest' | 'price-asc' | 'price-desc';

const TR_STOP_WORDS = new Set(['ve', 'ile', 'icin', 'el', 'yapimi', 'tasarim']);

export function normalizeSearchTR(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Minimal, truthful Turkish suffix trimming strictly for common plural/possessive forms
 * (e.g. "hediyeler" -> "hediye", "oyuncaklar" -> "oyuncak", "dokumasi" -> "dokuma")
 * so genuine Turkish queries match real catalog copy naturally.
 */
function stemTokenTR(token: string): string {
  if (token.length <= 4) return token;
  if (token.endsWith('leri') || token.endsWith('lari')) return token.slice(0, -4);
  if (token.endsWith('ler') || token.endsWith('lar')) return token.slice(0, -3);
  if (token.endsWith('masi') || token.endsWith('mesi')) return token.slice(0, -2);
  if (token.endsWith('ligi') || token.endsWith('lugi')) return token.slice(0, -4);
  return token;
}

function scoreTextMatch(
  rawFields: { text: string; weight: number }[],
  normalizedQuery: string,
  tokens: string[]
): number {
  if (!normalizedQuery || tokens.length === 0) return 0;

  const combined = rawFields.map((f) => normalizeSearchTR(f.text)).join(' ');
  if (!combined) return 0;

  // Check exact phrase match first
  let score = 0;
  for (const field of rawFields) {
    const normField = normalizeSearchTR(field.text);
    if (!normField) continue;
    if (normField === normalizedQuery) {
      score += field.weight * 5;
    } else if (normField.startsWith(normalizedQuery)) {
      score += field.weight * 3.5;
    } else if (normField.includes(normalizedQuery)) {
      score += field.weight * 2.5;
    }
  }

  if (score > 0) return score;

  // Multi-token check: require all meaningful (non-stop) tokens to match real fields
  const meaningfulTokens = tokens.filter((t) => !TR_STOP_WORDS.has(t));
  const checkTokens = meaningfulTokens.length > 0 ? meaningfulTokens : tokens;

  const allMatched = checkTokens.every((token) => {
    const stemmed = stemTokenTR(token);
    return combined.includes(token) || (stemmed.length >= 4 && combined.includes(stemmed));
  });

  if (!allMatched) return 0;

  // Score matched tokens by field weights
  for (const token of checkTokens) {
    const stemmed = stemTokenTR(token);
    for (const field of rawFields) {
      const normField = normalizeSearchTR(field.text);
      if (
        normField.includes(token) ||
        (stemmed.length >= 4 && normField.includes(stemmed))
      ) {
        score += field.weight;
      }
    }
  }

  // Slight bonus if auxiliary tokens (like "el", "yapimi") also appear
  for (const token of tokens) {
    if (TR_STOP_WORDS.has(token) && combined.includes(token)) {
      score += 0.5;
    }
  }

  return score;
}

export function runMarketplaceSearch(
  rawQuery: string,
  data: {
    products: Product[];
    stores: ArtisanStore[];
    stories?: EditorialStory[];
    workshops?: CraftLearningItem[];
  }
): MarketplaceSearchResults {
  const q = normalizeSearchTR(rawQuery);
  const tokens = q ? q.split(' ').filter(Boolean) : [];
  const allStories = data.stories ?? EDITORIAL_STORIES;
  const allWorkshops = data.workshops ?? CRAFT_LEARNING_ITEMS;

  if (!q) {
    return {
      products: [],
      categories: [],
      artisans: [],
      stores: [],
      collections: [],
      stories: [],
      workshops: [],
      totalCount: 0,
    };
  }

  const publishedProducts = data.products.filter(
    (p) => p.listingStatus !== 'Taslak'
  );

  // 1. ÜRÜNLER (title, description, category, subCraft, material, technique, store/artisan)
  const matchedProducts = publishedProducts
    .map((p) => {
      const score = scoreTextMatch(
        [
          { text: p.title, weight: 6 },
          { text: p.subCraft, weight: 4 },
          { text: p.categoryLabel, weight: 3 },
          { text: p.material, weight: 3 },
          { text: p.materialTag ?? '', weight: 2.5 },
          { text: p.technique ?? '', weight: 3 },
          { text: p.storeName, weight: 2.5 },
          { text: p.artisanName, weight: 2.5 },
          { text: p.craftTags.join(' '), weight: 2.5 },
          { text: p.collectionName, weight: 2 },
          { text: p.productionType, weight: 2 },
          { text: p.description, weight: 1.5 },
        ],
        q,
        tokens
      );
      return { item: p, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);

  // 2. KATEGORİLER VE ALT KATEGORİLER (real categories + featuredCrafts subcategories)
  const categoryResults: { item: SearchCategoryResult; score: number }[] = [];
  const seenCatIds = new Set<string>();

  for (const cat of CATEGORIES) {
    const liveCatCount = publishedProducts.filter(
      (p) => p.categorySlug === cat.slug
    ).length;

    const catScore = scoreTextMatch(
      [
        { text: cat.name, weight: 6 },
        { text: cat.subtitle, weight: 2.5 },
        { text: cat.featuredCrafts.join(' '), weight: 3 },
      ],
      q,
      tokens
    );

    if (catScore > 0 && !seenCatIds.has(cat.id)) {
      seenCatIds.add(cat.id);
      categoryResults.push({
        score: catScore,
        item: {
          id: cat.id,
          slug: cat.slug,
          name: cat.name,
          subtitle: cat.subtitle,
          productCount: liveCatCount,
          isSubcategory: false,
          featuredCrafts: cat.featuredCrafts,
          image: cat.image,
        },
      });
    }

    // Also match sub-crafts under each category
    for (const subCraft of cat.featuredCrafts) {
      const subScore = scoreTextMatch(
        [
          { text: subCraft, weight: 5 },
          { text: cat.name, weight: 1 },
        ],
        q,
        tokens
      );
      const subId = `${cat.id}-sub-${normalizeSearchTR(subCraft)}`;
      if (subScore > 0 && !seenCatIds.has(subId)) {
        const subNorm = normalizeSearchTR(subCraft);
        const subCount = publishedProducts.filter(
          (p) =>
            p.categorySlug === cat.slug &&
            (normalizeSearchTR(p.subCraft).includes(subNorm) ||
              normalizeSearchTR(p.title).includes(subNorm) ||
              normalizeSearchTR(p.craftTags.join(' ')).includes(subNorm))
        ).length;
        seenCatIds.add(subId);
        categoryResults.push({
          score: subScore,
          item: {
            id: subId,
            slug: cat.slug,
            name: subCraft,
            subtitle: `${cat.name} alt kategorisi`,
            productCount: subCount > 0 ? subCount : liveCatCount,
            isSubcategory: true,
            parentCategoryName: cat.name,
            featuredCrafts: [subCraft],
            image: cat.image,
          },
        });
      }
    }
  }

  const matchedCategories = categoryResults
    .sort((a, b) => b.score - a.score)
    .map((e) => e.item);

  // 3. ÜRETİCİLER (artisan identity, title, specialty, expertiseAreas, city, manifesto)
  const matchedArtisans = data.stores
    .map((s) => {
      const score = scoreTextMatch(
        [
          { text: s.artisanName, weight: 6 },
          { text: s.title, weight: 4 },
          { text: s.specialty, weight: 4.5 },
          { text: (s.expertiseAreas ?? []).join(' '), weight: 4 },
          { text: s.storeName, weight: 3.5 },
          { text: s.city, weight: 3 },
          { text: s.shortDescription, weight: 2 },
          { text: s.manifesto, weight: 1.5 },
        ],
        q,
        tokens
      );
      return { item: s, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);

  // 4. MAĞAZALAR (storefront name, city, specialty, storeCollections, artisanName)
  const matchedStores = data.stores
    .map((s) => {
      const score = scoreTextMatch(
        [
          { text: s.storeName, weight: 6 },
          { text: s.specialty, weight: 4 },
          { text: (s.expertiseAreas ?? []).join(' '), weight: 3.5 },
          { text: s.city, weight: 3.5 },
          { text: s.artisanName, weight: 3 },
          { text: s.shortDescription, weight: 2.5 },
          { text: s.collections.join(' '), weight: 2.5 },
          {
            text: (s.storeCollections ?? []).map((c) => `${c.name} ${c.description}`).join(' '),
            weight: 2.5,
          },
        ],
        q,
        tokens
      );
      return { item: s, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);

  // 5. KOLEKSİYONLAR (Featured collections + Artisan store collections)
  const collectionPool: SearchCollectionResult[] = [
    ...FEATURED_COLLECTIONS.map((col: Collection) => {
      const st = data.stores.find((s) => s.id === col.storeId);
      const liveCount = publishedProducts.filter(
        (p) => p.categorySlug === col.categorySlug
      ).length;
      return {
        id: col.id,
        title: col.title,
        subtitle: col.subtitle,
        categorySlug: col.categorySlug,
        storeId: col.storeId,
        storeName: st?.storeName ?? col.curatorNote,
        seasonLabel: col.season,
        productCount: liveCount || col.itemCount,
        image: col.image,
        isFeatured: true,
      };
    }),
    ...data.stores.flatMap((store) =>
      (store.storeCollections ?? []).map((sc) => ({
        id: `${store.id}-${sc.id}`,
        title: sc.name,
        subtitle: sc.description,
        categorySlug: store.categorySlug,
        storeId: store.id,
        storeName: store.storeName,
        seasonLabel: sc.seasonLabel ?? 'Atölye Koleksiyonu',
        productCount: sc.productIds.length,
        image: sc.coverImage || store.coverImage,
        isFeatured: false,
      }))
    ),
  ];

  const matchedCollections = collectionPool
    .map((col) => {
      const score = scoreTextMatch(
        [
          { text: col.title, weight: 6 },
          { text: col.subtitle, weight: 3 },
          { text: col.storeName, weight: 2.5 },
          { text: col.seasonLabel, weight: 1.5 },
        ],
        q,
        tokens
      );
      return { item: col, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);

  // 6. HİKÂYELER (Editorial stories)
  const matchedStories = allStories
    .map((st) => {
      const score = scoreTextMatch(
        [
          { text: st.title, weight: 6 },
          { text: st.category, weight: 3.5 },
          { text: st.featuredArtisanName, weight: 3.5 },
          { text: st.location, weight: 3 },
          { text: st.kicker, weight: 2.5 },
          { text: st.spot, weight: 2.5 },
          { text: st.excerpt, weight: 2 },
          { text: st.author, weight: 1.5 },
        ],
        q,
        tokens
      );
      return { item: st, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);

  // 7. ATÖLYELER VE EĞİTİM İÇERİKLERİ (Craft learning guides)
  const matchedWorkshops = allWorkshops
    .map((ws) => {
      const score = scoreTextMatch(
        [
          { text: ws.title, weight: 6 },
          { text: ws.craftArea, weight: 4.5 },
          { text: ws.masterName, weight: 3.5 },
          { text: ws.format, weight: 3 },
          { text: ws.level, weight: 2.5 },
          { text: ws.city, weight: 2.5 },
          { text: ws.toolsAndMaterials.join(' '), weight: 3 },
          { text: ws.summary, weight: 2 },
        ],
        q,
        tokens
      );
      return { item: ws, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);

  return {
    products: matchedProducts,
    categories: matchedCategories,
    artisans: matchedArtisans,
    stores: matchedStores,
    collections: matchedCollections,
    stories: matchedStories,
    workshops: matchedWorkshops,
    totalCount:
      matchedProducts.length +
      matchedCategories.length +
      matchedArtisans.length +
      matchedStores.length +
      matchedCollections.length +
      matchedStories.length +
      matchedWorkshops.length,
  };
}

export function sortSearchProducts(
  products: Product[],
  sortBy: SearchSortOption
): Product[] {
  const list = [...products];
  if (sortBy === 'price-asc') {
    return list.sort((a, b) => a.price - b.price);
  }
  if (sortBy === 'price-desc') {
    return list.sort((a, b) => b.price - a.price);
  }
  if (sortBy === 'newest') {
    return list.sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)));
  }
  return list;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return dp[n];
}

/**
 * Generates spelling / close-term suggestions from real catalog & editorial terms
 * when a search returns 0 results.
 */
export function getQuerySuggestions(rawQuery: string): string[] {
  const q = normalizeSearchTR(rawQuery);
  if (!q) return [...EDITORIAL_POPULAR_SEARCH_TERMS.slice(0, 5)];

  const candidateTerms = Array.from(
    new Set([
      ...EDITORIAL_POPULAR_SEARCH_TERMS,
      ...CATEGORIES.flatMap((c) => [c.name, ...c.featuredCrafts]),
    ])
  );

  const scored = candidateTerms
    .map((term) => {
      const norm = normalizeSearchTR(term);
      const dist = levenshtein(q, norm);
      const words = norm.split(' ');
      const bestWordDist = Math.min(
        dist,
        ...words.map((w) => levenshtein(q, w))
      );
      const startsMatch = norm.startsWith(q.slice(0, 3)) ? -1 : 0;
      return { term, score: bestWordDist + startsMatch };
    })
    .filter((entry) => entry.score <= Math.max(3, Math.floor(q.length * 0.45)))
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map((entry) => entry.term);

  return scored.length > 0
    ? scored
    : [...EDITORIAL_POPULAR_SEARCH_TERMS.slice(0, 4)];
}

export function loadSearchHistory(): string[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(SEARCH_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const clean: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      const norm = normalizeSearchTR(trimmed);
      if (!trimmed || !norm || seen.has(norm)) continue;
      seen.add(norm);
      clean.push(trimmed);
      if (clean.length >= MAX_SEARCH_HISTORY_ITEMS) break;
    }
    return clean;
  } catch {
    return [];
  }
}

export function persistSearchHistory(items: string[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(SEARCH_HISTORY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function addTermToHistory(prev: string[], term: string): string[] {
  const trimmed = term.trim();
  const norm = normalizeSearchTR(trimmed);
  if (!trimmed || !norm) return prev;
  const next = [
    trimmed,
    ...prev.filter((item) => normalizeSearchTR(item) !== norm),
  ].slice(0, MAX_SEARCH_HISTORY_ITEMS);
  persistSearchHistory(next);
  return next;
}

export function removeTermFromHistory(prev: string[], term: string): string[] {
  const norm = normalizeSearchTR(term);
  const next = prev.filter((item) => normalizeSearchTR(item) !== norm);
  persistSearchHistory(next);
  return next;
}

export function clearAllSearchHistory(): string[] {
  persistSearchHistory([]);
  return [];
}

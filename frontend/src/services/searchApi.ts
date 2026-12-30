import { apiDelete, apiGet, apiPost } from './apiClient';
import { USE_BACKEND_CATALOG } from './catalogApi';
import type {
  ArtisanStore,
  CategoryItem,
  CategorySlug,
  CraftLearningItem,
  EditorialStory,
  Product,
} from '../types/mall';
import type {
  MarketplaceSearchResults,
  SearchCollectionResult,
  SearchSortOption,
} from '../utils/marketplaceSearch';

export const USE_BACKEND_SEARCH = USE_BACKEND_CATALOG;

export interface UnifiedSearchResultItemDto {
  id: string;
  contentType: string;
  title: string;
  subtitle: string;
  summary: string;
  slug: string;
  imageUrl: string;
  categorySlug?: string | null;
  categoryName?: string | null;
  storeId?: string | null;
  storeName?: string | null;
  priceKurus?: number | null;
  discountedPriceKurus?: number | null;
  currency?: string | null;
  badge?: string | null;
  publishedAtUtc?: string | null;
  relevanceScore: number;
}

export interface UnifiedSearchResponseDto {
  query: string;
  normalizedQuery: string;
  items: UnifiedSearchResultItemDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  countsByType: Record<string, number>;
}

export interface SearchSuggestionDto {
  text: string;
  type: string;
  slug?: string | null;
}

export interface SearchSuggestionsResponseDto {
  query: string;
  suggestions: SearchSuggestionDto[];
  popularSearches: string[];
}

export interface SearchHistoryItemDto {
  id: string;
  queryText: string;
  scope: string;
  resultCount: number;
  lastSearchedAtUtc: string;
}

export interface SearchMarketplaceParams {
  query?: string;
  contentType?: string;
  category?: string;
  store?: string;
  minPriceKurus?: number;
  maxPriceKurus?: number;
  sort?: SearchSortOption;
  page?: number;
  pageSize?: number;
}

export function searchMarketplaceApi(
  params: SearchMarketplaceParams,
  signal?: AbortSignal
): Promise<UnifiedSearchResponseDto> {
  const sp = new URLSearchParams();
  if (params.query?.trim()) sp.set('q', params.query.trim());
  if (params.contentType && params.contentType !== 'all') sp.set('contentType', params.contentType);
  if (params.category?.trim()) sp.set('category', params.category.trim());
  if (params.store?.trim()) sp.set('store', params.store.trim());
  if (typeof params.minPriceKurus === 'number') sp.set('minPriceKurus', String(params.minPriceKurus));
  if (typeof params.maxPriceKurus === 'number') sp.set('maxPriceKurus', String(params.maxPriceKurus));
  if (params.sort) sp.set('sort', params.sort);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));

  return apiGet<UnifiedSearchResponseDto>(`/public/search?${sp.toString()}`, { signal });
}

export function getSearchSuggestionsApi(
  query: string,
  limit = 8,
  signal?: AbortSignal
): Promise<SearchSuggestionsResponseDto> {
  const sp = new URLSearchParams();
  if (query.trim()) sp.set('q', query.trim());
  sp.set('limit', String(limit));
  return apiGet<SearchSuggestionsResponseDto>(`/public/search/suggestions?${sp.toString()}`, {
    signal,
  });
}

export function listSearchHistoryApi(): Promise<{ items: SearchHistoryItemDto[] }> {
  return apiGet<{ items: SearchHistoryItemDto[] }>('/account/search-history');
}

export function saveSearchHistoryApi(
  queryText: string,
  scope = 'all',
  resultCount = 0
): Promise<SearchHistoryItemDto> {
  return apiPost<SearchHistoryItemDto>('/account/search-history', {
    queryText,
    scope,
    resultCount,
  });
}

export function deleteSearchHistoryApi(id: string): Promise<void> {
  return apiDelete<void>(`/account/search-history/${encodeURIComponent(id)}`);
}

export function clearSearchHistoryApi(): Promise<void> {
  return apiDelete<void>('/account/search-history');
}

export function mapUnifiedResponseToMarketplaceResults(
  dto: UnifiedSearchResponseDto,
  context: {
    products: Product[];
    stores: ArtisanStore[];
    categories?: CategoryItem[];
    stories?: EditorialStory[];
    workshops?: CraftLearningItem[];
  }
): MarketplaceSearchResults {
  const productById = new Map(context.products.map((p) => [p.id, p]));
  const storeById = new Map(context.stores.map((s) => [s.id, s]));
  const storyBySlug = new Map((context.stories ?? []).map((s) => [s.slug, s]));
  const workshopBySlug = new Map((context.workshops ?? []).map((w) => [w.slug, w]));

  const products: Product[] = [];
  const stores: ArtisanStore[] = [];
  const collections: SearchCollectionResult[] = [];
  const stories: EditorialStory[] = [];
  const workshops: CraftLearningItem[] = [];

  for (const item of dto.items) {
    const type = item.contentType.toLowerCase();
    if (type === 'product') {
      const existing = productById.get(item.id);
      if (existing) {
        products.push(existing);
      } else {
        const priceTl = Math.round(((item.discountedPriceKurus ?? item.priceKurus) ?? 0) / 100);
        products.push({
          id: item.id,
          slug: item.slug,
          title: item.title,
          storeId: item.storeId ?? '',
          storeName: item.storeName ?? item.subtitle,
          artisanName: item.storeName ?? item.subtitle,
          artisanPortrait: '',
          artisanCity: '',
          categorySlug: (item.categorySlug || 'seramik-cam') as CategorySlug,
          categoryLabel: item.categoryName || 'El Sanatı',
          subCraft: item.badge || item.categoryName || 'El Sanatı',
          craftTags: [],
          collectionName: '',
          productionType: 'Hazır ürün',
          isReadyToShip: true,
          deliverySpeed: 'fast',
          deliveryDays: 3,
          craftPrepTime: '',
          shippingTime: '',
          productionTime: '',
          material: '',
          price: priceTl,
          dimensions: '',
          edition: '',
          personalizationInfo: '',
          careInfo: '',
          image: item.imageUrl || '/images/placeholder-product.jpg',
          gallery: item.imageUrl
            ? [{ src: item.imageUrl, caption: item.title, type: 'Ana Görünüm' }]
            : [],
          description: item.summary,
          productionNote: '',
          makerStory: '',
          listingStatus: 'Yayında',
        });
      }
    } else if (type === 'store') {
      const existing = storeById.get(item.id);
      if (existing) {
        stores.push(existing);
      } else {
        stores.push({
          id: item.id,
          slug: item.slug,
          monogram: item.title.slice(0, 2).toUpperCase(),
          storeName: item.title,
          artisanName: item.subtitle.split('·')[0]?.trim() || item.title,
          title: item.badge || 'Usta',
          city: item.subtitle.split('·')[1]?.trim() || '',
          yearsOfCraft: 5,
          specialty: item.badge || '',
          shortDescription: item.summary,
          categorySlug: (item.categorySlug || 'seramik-cam') as CategorySlug,
          coverImage: item.imageUrl || '',
          profileImage: item.imageUrl || '',
          workshopImages: [],
          story: item.summary,
          manifesto: '',
          collections: [],
          videoPreviewTitle: '',
          videoDuration: '',
          videoSteps: [],
          quote: '',
          followerCount: 0,
          completedOrders: 0,
          responseTime: '',
        });
      }
    } else if (type === 'collection') {
      collections.push({
        id: item.id,
        title: item.title,
        subtitle: item.summary,
        categorySlug: (item.categorySlug || 'seramik-cam') as CategorySlug,
        storeId: item.storeId ?? '',
        storeName: item.storeName ?? item.subtitle,
        seasonLabel: item.badge ?? '',
        productCount: 0,
        image: item.imageUrl || '',
        isFeatured: true,
      });
    } else if (type === 'story' || type === 'editorial' || type === 'campaign') {
      const existing = storyBySlug.get(item.slug);
      if (existing) {
        stories.push(existing);
      } else {
        stories.push({
          id: item.id,
          slug: item.slug,
          kicker: item.categoryName || (type === 'campaign' ? 'Kampanya' : 'Hikâye'),
          title: item.title,
          spot: item.summary,
          excerpt: item.summary,
          author: 'ARASTA Editoryal',
          authorRole: 'Kürasyon',
          readTime: '4 dk',
          date: item.publishedAtUtc ? item.publishedAtUtc.slice(0, 10) : '',
          location: '',
          image: item.imageUrl || '',
          coverCaption: item.title,
          category: 'Ustaların Hikâyesi',
          pullQuote: '',
          pullQuoteAuthor: '',
          bodyParagraphs: item.summary ? [item.summary] : [],
          sections: [],
          workshopGallery: [],
          featuredStoreId: '',
          featuredArtisanName: '',
          relatedProductIds: [],
          relatedStorySlugs: [],
        });
      }
    } else if (type === 'workshop') {
      const existing = workshopBySlug.get(item.slug);
      if (existing) {
        workshops.push(existing);
      } else {
        workshops.push({
          id: item.id,
          slug: item.slug,
          title: item.title,
          summary: item.summary,
          level: 'Meraklı ve Acemi',
          format: 'Usta Anlatımı',
          duration: '2 Saat',
          craftArea: item.categoryName || 'Zanaat',
          masterName: 'ARASTA Ustası',
          masterRole: 'Zanaatkar',
          storeId: '',
          city: '',
          coverImage: item.imageUrl || '',
          introParagraphs: item.summary ? [item.summary] : [],
          quote: '',
          toolsAndMaterials: [],
          steps: [],
          relatedProductIds: [],
        });
      }
    }
  }

  return {
    products,
    categories: [],
    artisans: stores,
    stores,
    collections,
    stories,
    workshops,
    totalCount: dto.totalCount,
  };
}

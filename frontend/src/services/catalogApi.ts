import { ArastaApiError, apiGet, apiPost, apiPut } from './apiClient';
import {
  ArtisanStore,
  CategoryItem,
  CategorySlug,
  Collection,
  Product,
  ProductGalleryItem,
} from '../types/mall';

export const USE_BACKEND_CATALOG =
  process.env.NEXT_PUBLIC_USE_BACKEND_CATALOG === 'true';

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface BackendCategoryDto {
  id: string;
  parentCategoryId?: string | null;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
  isArchived: boolean;
  productCount: number;
  createdAtUtc: string;
  updatedAtUtc: string;
  coverMediaAssetId?: string | null;
  cardImageUrl?: string;
  cardMediaAssetId?: string | null;
  coverAltText?: string;
}

export interface BackendCategoryTreeNodeDto {
  id: string;
  parentCategoryId?: string | null;
  slug: string;
  name: string;
  subtitle: string;
  displayOrder: number;
  isActive: boolean;
  productCount: number;
  children: BackendCategoryTreeNodeDto[];
}

export interface BackendStoreDto {
  id: string;
  vendorId: string;
  primaryCategoryId: string;
  slug: string;
  monogram: string;
  storeName: string;
  artisanName: string;
  title: string;
  city: string;
  yearsOfCraft: number;
  specialty: string;
  shortDescription: string;
  story: string;
  manifesto: string;
  quote: string;
  logoUrl: string;
  coverImageUrl: string;
  contactEmail: string;
  instagramHandle?: string | null;
  websiteUrl?: string | null;
  operatingStatus: string;
  moderationStatus: string;
  isPublished: boolean;
  rejectionReason?: string | null;
  followerCount: number;
  completedOrders: number;
  dailyProductionCapacity?: number | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  logoMediaAssetId?: string | null;
  coverMediaAssetId?: string | null;
  galleryImagesJson?: string;
  supportPhone?: string | null;
  supportEmail?: string | null;
  storeAddress?: string | null;
  shippingPolicy?: string | null;
  socialLinksJson?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

export interface BackendProductImageDto {
  id: string;
  objectKey: string;
  url: string;
  altText: string;
  imageType: string;
  displayOrder: number;
  isPrimary: boolean;
  mediaAssetId?: string | null;
}

export interface BackendProductVariantDto {
  id: string;
  productId: string;
  name: string;
  sku: string;
  priceDeltaKurus: number;
  optionsJson: string;
  isActive: boolean;
  quantityOnHand: number;
}

export interface BackendProductDto {
  id: string;
  storeId: string;
  storeName: string;
  vendorId: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  subCraft: string;
  material: string;
  dimensions: string;
  productionTime: string;
  productionType: string;
  deliverySpeed: string;
  deliveryDays: number;
  stockPolicy: string;
  priceKurus: number;
  discountedPriceKurus?: number | null;
  currency: string;
  moderationStatus: string;
  isPublished: boolean;
  rejectionReason?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  totalAvailableStock: number;
  images: BackendProductImageDto[];
  variants: BackendProductVariantDto[];
  createdAtUtc: string;
  updatedAtUtc: string;
  coverMediaAssetId?: string | null;
  cardImageUrl?: string;
  cardMediaAssetId?: string | null;
  coverAltText?: string;
}

export interface BackendCollectionDto {
  id: string;
  storeId?: string | null;
  slug: string;
  title: string;
  subtitle: string;
  curatorNote: string;
  coverImageUrl: string;
  season: string;
  isEditorPick: boolean;
  isFeaturedHome: boolean;
  displayOrder: number;
  isActive: boolean;
  isPublished: boolean;
  products: Array<{
    productId: string;
    title: string;
    slug: string;
    priceKurus: number;
    sortOrder: number;
  }>;
  createdAtUtc: string;
  updatedAtUtc: string;
  coverMediaAssetId?: string | null;
  cardImageUrl?: string;
  cardMediaAssetId?: string | null;
  coverAltText?: string;
}

export interface BackendModerationRecordDto {
  id: string;
  targetId: string;
  previousStatus: string;
  newStatus: string;
  reason: string;
  reviewerUserId: string;
  reviewerName: string;
  correlationId: string;
  occurredAtUtc: string;
}

export function fetchCatalogCategories(includeInactive = false): Promise<BackendCategoryDto[]> {
  return apiGet<BackendCategoryDto[]>(
    `/catalog/categories?includeInactive=${includeInactive ? 'true' : 'false'}`
  );
}

export function fetchCatalogCategoryTree(): Promise<BackendCategoryTreeNodeDto[]> {
  return apiGet<BackendCategoryTreeNodeDto[]>('/catalog/categories/tree');
}

export function fetchCatalogCollections(featuredHome?: boolean): Promise<BackendCollectionDto[]> {
  const qs = featuredHome ? '?featuredHome=true' : '';
  return apiGet<BackendCollectionDto[]>(`/catalog/collections${qs}`);
}

export interface ProductImageSyncItemPayload {
  mediaAssetId?: string | null;
  url?: string | null;
  altText?: string | null;
  imageType?: string | null;
  displayOrder: number;
  isPrimary: boolean;
}

export function syncBackendProductImages(
  productId: string,
  images: ProductImageSyncItemPayload[]
): Promise<BackendProductDto> {
  return apiPut<BackendProductDto>(`/products/${encodeURIComponent(productId)}/images`, {
    images,
  });
}

export interface SaveCollectionPayload {
  storeId?: string | null;
  title: string;
  slug?: string | null;
  subtitle?: string | null;
  curatorNote?: string | null;
  coverImageUrl?: string | null;
  season?: string | null;
  isEditorPick: boolean;
  isFeaturedHome: boolean;
  displayOrder: number;
  isActive: boolean;
  isPublished: boolean;
  coverMediaAssetId?: string | null;
  cardImageUrl?: string | null;
  cardMediaAssetId?: string | null;
  coverAltText?: string | null;
}

export function createBackendCollection(payload: SaveCollectionPayload): Promise<BackendCollectionDto> {
  return apiPost<BackendCollectionDto>('/catalog/collections', payload);
}

export function updateBackendCollection(
  id: string,
  payload: Omit<SaveCollectionPayload, 'storeId' | 'slug'>
): Promise<BackendCollectionDto> {
  return apiPut<BackendCollectionDto>(`/catalog/collections/${encodeURIComponent(id)}`, payload);
}

export function fetchPublicStores(params?: {
  page?: number;
  pageSize?: number;
  categorySlug?: string;
  search?: string;
}): Promise<PagedResponse<BackendStoreDto>> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.pageSize) searchParams.set('pageSize', String(params.pageSize));
  if (params?.categorySlug) searchParams.set('categorySlug', params.categorySlug);
  if (params?.search) searchParams.set('search', params.search);
  const qs = searchParams.toString();
  return apiGet<PagedResponse<BackendStoreDto>>(`/stores${qs ? `?${qs}` : ''}`);
}

export function fetchPublicProducts(params?: {
  page?: number;
  pageSize?: number;
  categorySlug?: string;
  storeId?: string;
  search?: string;
  sortBy?: 'newest' | 'price_asc' | 'price_desc';
}): Promise<PagedResponse<BackendProductDto>> {
  const searchParams = new URLSearchParams();
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.pageSize) searchParams.set('pageSize', String(params.pageSize));
  if (params?.categorySlug) searchParams.set('categorySlug', params.categorySlug);
  if (params?.storeId) searchParams.set('storeId', params.storeId);
  if (params?.search) searchParams.set('search', params.search);
  if (params?.sortBy) searchParams.set('sortBy', params.sortBy);
  const qs = searchParams.toString();
  return apiGet<PagedResponse<BackendProductDto>>(`/products${qs ? `?${qs}` : ''}`);
}

export function fetchProductBySlugOrId(slugOrId: string): Promise<BackendProductDto> {
  return apiGet<BackendProductDto>(`/products/${encodeURIComponent(slugOrId)}`);
}

export function moderateProduct(
  productId: string,
  action: 'approve' | 'reject' | 'suspend' | 'archive',
  reason: string
): Promise<BackendModerationRecordDto> {
  return apiPost<BackendModerationRecordDto>(
    `/admin/moderation/products/${encodeURIComponent(productId)}`,
    { action, reason }
  );
}

export function moderateStore(
  storeId: string,
  action: 'approve' | 'reject' | 'suspend' | 'archive',
  reason: string
): Promise<BackendModerationRecordDto> {
  return apiPost<BackendModerationRecordDto>(
    `/admin/moderation/stores/${encodeURIComponent(storeId)}`,
    { action, reason }
  );
}

export function getBackendCatalogErrorMessage(err: unknown): string {
  if (err instanceof ArastaApiError) {
    return err.problem.detail || err.problem.title || 'Katalog verileri alınırken sunucu hatası oluştu.';
  }
  if (err instanceof Error && err.message) {
    return 'Sunucuya bağlanılamadı. Lütfen bağlantınızı ve API sunucusunu kontrol edip tekrar deneyin.';
  }
  return 'Katalog verileri yüklenemedi.';
}

export function mapBackendCategoryToFrontend(
  dto: BackendCategoryDto,
  allDtos: BackendCategoryDto[] = []
): CategoryItem {
  const children = allDtos
    .filter((c) => c.parentCategoryId === dto.id)
    .map((c) => mapBackendCategoryToFrontend(c, allDtos));

  return {
    id: dto.id,
    parentCategoryId: dto.parentCategoryId ?? null,
    slug: dto.slug as CategorySlug,
    name: dto.name,
    subtitle: dto.subtitle,
    count: dto.productCount,
    featuredCrafts: children.map((c) => c.name),
    image: dto.imageUrl,
    children,
  };
}

export function mapBackendCollectionToFrontend(
  dto: BackendCollectionDto,
  fallbackCategorySlug: CategorySlug = 'kadin-emegi-ve-el-isleri'
): Collection {
  return {
    id: dto.id,
    title: dto.title,
    subtitle: dto.subtitle,
    curatorNote: dto.curatorNote,
    categorySlug: fallbackCategorySlug,
    image: dto.coverImageUrl,
    itemCount: dto.products.length,
    editorPick: dto.isEditorPick,
    storeId: dto.storeId ?? '',
    season: dto.season,
  };
}

export function mapBackendProductToFrontend(dto: BackendProductDto): Product {
  const sortedImages = [...dto.images].sort((a, b) => a.displayOrder - b.displayOrder);
  const primaryImage = sortedImages.find((i) => i.isPrimary)?.url ?? sortedImages[0]?.url ?? '';
  const gallery: ProductGalleryItem[] = sortedImages.map((img) => ({
    src: img.url,
    caption: img.altText || dto.title,
    type:
      img.imageType === 'Detay' ||
      img.imageType === 'Atölye' ||
      img.imageType === 'Ambalaj'
        ? img.imageType
        : 'Ana Görünüm',
    mediaAssetId: img.mediaAssetId ?? null,
  }));

  const deliverySpeed =
    dto.deliverySpeed.toLowerCase() === 'week'
      ? 'week'
      : dto.deliverySpeed.toLowerCase() === 'custom'
        ? 'custom'
        : 'fast';

  const activeVariants = dto.variants.filter((v) => v.isActive);

  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    storeId: dto.storeId,
    storeName: dto.storeName,
    artisanName: dto.storeName,
    artisanPortrait: '',
    artisanCity: '',
    categorySlug: dto.categorySlug as CategorySlug,
    categoryLabel: dto.categoryName,
    subCraft: dto.subCraft,
    craftTags: [],
    collectionName: '',
    productionType:
      dto.productionType === 'MadeToOrder'
        ? 'Sipariş üzerine üretim'
        : dto.productionType === 'CustomMade'
          ? 'Kişiye özel üretim'
          : dto.productionType === 'BulkOrder'
            ? 'Toplu sipariş'
            : dto.productionType === 'PreOrder'
              ? 'Ön sipariş'
              : dto.productionType === 'LimitedEdition'
                ? 'Sınırlı üretim'
                : 'Hazır ürün',
    isReadyToShip: dto.totalAvailableStock > 0,
    deliverySpeed,
    deliveryDays: dto.deliveryDays,
    craftPrepTime: dto.productionTime,
    shippingTime: `${dto.deliveryDays} gün`,
    productionTime: dto.productionTime,
    material: dto.material,
    price: dto.priceKurus / 100,
    dimensions: dto.dimensions,
    edition: 'Standart',
    personalizationInfo: '',
    careInfo: '',
    image: primaryImage,
    gallery: gallery.length > 0 ? gallery : undefined,
    description: dto.description,
    productionNote: dto.shortDescription,
    makerStory: '',
    stock: dto.totalAvailableStock,
    variants: activeVariants.map((v) => v.name),
    variantDetails: activeVariants.map((v) => ({
      id: v.id,
      name: v.name,
      sku: v.sku,
      priceDeltaKurus: v.priceDeltaKurus,
      quantityOnHand: v.quantityOnHand,
      isActive: v.isActive,
    })),
    listingStatus: dto.isPublished ? (dto.totalAvailableStock > 0 ? 'Yayında' : 'Tükendi') : 'Taslak',
  };
}

export function mapBackendStoreToFrontend(
  dto: BackendStoreDto,
  categorySlugById?: Map<string, CategorySlug>
): ArtisanStore {
  return {
    id: dto.id,
    slug: dto.slug,
    monogram: dto.monogram,
    storeName: dto.storeName,
    artisanName: dto.artisanName,
    title: dto.title,
    city: dto.city,
    yearsOfCraft: dto.yearsOfCraft,
    specialty: dto.specialty,
    shortDescription: dto.shortDescription,
    categorySlug:
      categorySlugById?.get(dto.primaryCategoryId) ?? 'kadin-emegi-ve-el-isleri',
    coverImage: dto.coverImageUrl,
    profileImage: dto.logoUrl,
    workshopImages: [],
    story: dto.story,
    manifesto: dto.manifesto,
    collections: [],
    videoPreviewTitle: '',
    videoDuration: '',
    videoSteps: [],
    quote: dto.quote,
    followerCount: dto.followerCount,
    completedOrders: dto.completedOrders,
    responseTime: '2 saat içinde',
    dailyProductionCapacity: dto.dailyProductionCapacity ?? undefined,
  };
}

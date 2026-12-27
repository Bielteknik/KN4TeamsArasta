import { apiGet, apiPost } from './apiClient';
import { ArtisanStore, CategorySlug, Product } from '../types/mall';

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
}

export interface BackendProductImageDto {
  id: string;
  objectKey: string;
  url: string;
  altText: string;
  imageType: string;
  displayOrder: number;
  isPrimary: boolean;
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

export function mapBackendProductToFrontend(dto: BackendProductDto): Product {
  const primaryImage = dto.images.find((i) => i.isPrimary)?.url ?? dto.images[0]?.url ?? '';
  const deliverySpeed =
    dto.deliverySpeed.toLowerCase() === 'week'
      ? 'week'
      : dto.deliverySpeed.toLowerCase() === 'custom'
        ? 'custom'
        : 'fast';

  return {
    id: dto.id,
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
    productionType: 'Hazır ürün',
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
    description: dto.description,
    productionNote: dto.shortDescription,
    makerStory: '',
    stock: dto.totalAvailableStock,
    variants: dto.variants.map((v) => v.name),
    listingStatus: dto.isPublished ? 'Yayında' : 'Taslak',
  };
}

export function mapBackendStoreToFrontend(dto: BackendStoreDto): ArtisanStore {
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
    categorySlug: 'kadin-emegi-ve-el-isleri',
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

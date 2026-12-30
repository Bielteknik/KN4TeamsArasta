import { apiGet, apiPost, apiPut, API_BASE_URL, PagedApiResponse } from './apiClient';
import { CraftLearningItem, EditorialStory, StoryCategory } from '../types/mall';

export const USE_BACKEND_CMS =
  process.env.NEXT_PUBLIC_USE_BACKEND_CMS === 'true' ||
  process.env.NEXT_PUBLIC_USE_BACKEND_CATALOG === 'true';

export type BackendCmsContentType =
  | 'HomeContent'
  | 'PageContent'
  | 'Story'
  | 'Editorial'
  | 'Workshop'
  | 'Announcement'
  | 'Campaign'
  | 'CollectionShowcase';

export type BackendCmsContentStatus =
  | 'Draft'
  | 'InReview'
  | 'Approved'
  | 'Published'
  | 'Scheduled'
  | 'Archived'
  | 'Rejected';

export type BackendCmsSectionType =
  | 'Hero'
  | 'FeaturedCollections'
  | 'FeaturedProducts'
  | 'BrandStory'
  | 'WorkshopHighlights'
  | 'EditorialContent'
  | 'Custom';

export interface BackendContentItemSummaryDto {
  id: string;
  contentType: BackendCmsContentType;
  title: string;
  slug: string;
  summary: string;
  status: BackendCmsContentStatus;
  coverImageId?: string | null;
  category?: string | null;
  currentRevisionNumber: number;
  publishedRevisionId?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  publishedAtUtc?: string | null;
  scheduledAtUtc?: string | null;
}

export interface BackendContentItemDetailDto extends BackendContentItemSummaryDto {
  content: string;
  tagsJson: string;
  metadataJson: string;
  createdBy: string;
  updatedBy: string;
  rowVersion: number;
}

export interface BackendContentRevisionDto {
  id: string;
  contentItemId: string;
  revisionNumber: number;
  title: string;
  summary: string;
  content: string;
  coverImageId?: string | null;
  metadataJson: string;
  statusAtRevision: BackendCmsContentStatus;
  changeNote: string;
  createdAtUtc: string;
  createdBy: string;
  createdByName: string;
}

export interface BackendContentSectionDto {
  id: string;
  pageId: string;
  sectionType: BackendCmsSectionType;
  title: string;
  sortOrder: number;
  isActive: boolean;
  settingsJson: string;
  contentDataJson: string;
  updatedAtUtc: string;
}

export interface BackendContentPageDto {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: BackendCmsContentStatus;
  contentItemId?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  publishedAtUtc?: string | null;
  scheduledAtUtc?: string | null;
  rowVersion: number;
  sections: BackendContentSectionDto[];
}

export interface CreateCmsContentPayload {
  contentType: number; // enum index or string supported by ASP.NET? Let's send numeric enum matching C# default System.Text.Json
  title: string;
  slug?: string;
  summary?: string;
  content: string;
  coverImageId?: string | null;
  category?: string | null;
  tagsJson?: string;
  metadataJson?: string;
  changeNote?: string;
}

export interface UpdateCmsContentPayload {
  title: string;
  slug?: string;
  summary?: string;
  content: string;
  coverImageId?: string | null;
  category?: string | null;
  tagsJson?: string;
  metadataJson?: string;
  changeNote?: string;
  rowVersion?: number;
}

export const CMS_CONTENT_TYPE_ENUM_INDEX: Record<BackendCmsContentType, number> = {
  HomeContent: 0,
  PageContent: 1,
  Story: 2,
  Editorial: 3,
  Workshop: 4,
  Announcement: 5,
  Campaign: 6,
  CollectionShowcase: 7,
};

export const CMS_STATUS_ENUM_INDEX: Record<BackendCmsContentStatus, number> = {
  Draft: 0,
  InReview: 1,
  Approved: 2,
  Published: 3,
  Scheduled: 4,
  Archived: 5,
  Rejected: 6,
};

export const CMS_SECTION_TYPE_ENUM_INDEX: Record<BackendCmsSectionType, number> = {
  Hero: 0,
  FeaturedCollections: 1,
  FeaturedProducts: 2,
  BrandStory: 3,
  WorkshopHighlights: 4,
  EditorialContent: 5,
  Custom: 6,
};

export function listAdminCmsContent(params: {
  contentType?: BackendCmsContentType;
  status?: BackendCmsContentStatus;
  search?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<PagedApiResponse<BackendContentItemSummaryDto>> {
  const qs = new URLSearchParams();
  if (params.contentType) qs.set('contentType', String(CMS_CONTENT_TYPE_ENUM_INDEX[params.contentType]));
  if (params.status) qs.set('status', String(CMS_STATUS_ENUM_INDEX[params.status]));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 20));
  return apiGet<PagedApiResponse<BackendContentItemSummaryDto>>(`/admin/cms/content?${qs.toString()}`);
}

export function getAdminCmsContentById(id: string): Promise<BackendContentItemDetailDto> {
  return apiGet<BackendContentItemDetailDto>(`/admin/cms/content/${id}`);
}

export function createAdminCmsContent(payload: CreateCmsContentPayload): Promise<BackendContentItemDetailDto> {
  return apiPost<BackendContentItemDetailDto>('/admin/cms/content', payload);
}

export function updateAdminCmsContent(id: string, payload: UpdateCmsContentPayload): Promise<BackendContentItemDetailDto> {
  return apiPut<BackendContentItemDetailDto>(`/admin/cms/content/${id}`, payload);
}

export function transitionAdminCmsContent(
  id: string,
  nextStatus: BackendCmsContentStatus,
  reason?: string,
  scheduledAtUtc?: string | null
): Promise<BackendContentItemDetailDto> {
  return apiPost<BackendContentItemDetailDto>(`/admin/cms/content/${id}/transition`, {
    nextStatus: CMS_STATUS_ENUM_INDEX[nextStatus],
    reason: reason ?? null,
    scheduledAtUtc: scheduledAtUtc ?? null,
  });
}

export function listCmsContentRevisions(id: string): Promise<BackendContentRevisionDto[]> {
  return apiGet<BackendContentRevisionDto[]>(`/admin/cms/content/${id}/revisions`);
}

export function rollbackCmsContentRevision(
  id: string,
  revisionId: string,
  reason?: string
): Promise<BackendContentItemDetailDto> {
  return apiPost<BackendContentItemDetailDto>(`/admin/cms/content/${id}/rollback`, {
    revisionId,
    reason: reason ?? null,
  });
}

export function listAdminCmsPages(params: {
  status?: BackendCmsContentStatus;
  search?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<PagedApiResponse<BackendContentPageDto>> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', String(CMS_STATUS_ENUM_INDEX[params.status]));
  if (params.search?.trim()) qs.set('search', params.search.trim());
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 20));
  return apiGet<PagedApiResponse<BackendContentPageDto>>(`/admin/cms/pages?${qs.toString()}`);
}

export function createAdminCmsPage(payload: {
  title: string;
  slug?: string;
  description?: string;
  sections?: Array<{
    sectionType: number;
    title: string;
    sortOrder: number;
    isActive: boolean;
    settingsJson: string;
    contentDataJson: string;
  }>;
}): Promise<BackendContentPageDto> {
  return apiPost<BackendContentPageDto>('/admin/cms/pages', payload);
}

export function replaceAdminCmsPageSections(
  pageId: string,
  sections: Array<{
    sectionType: number;
    title: string;
    sortOrder: number;
    isActive: boolean;
    settingsJson: string;
    contentDataJson: string;
  }>
): Promise<BackendContentPageDto> {
  return apiPut<BackendContentPageDto>(`/admin/cms/pages/${pageId}/sections`, { sections });
}

export function transitionAdminCmsPage(
  pageId: string,
  nextStatus: BackendCmsContentStatus,
  reason?: string,
  scheduledAtUtc?: string | null
): Promise<BackendContentPageDto> {
  return apiPost<BackendContentPageDto>(`/admin/cms/pages/${pageId}/transition`, {
    nextStatus: CMS_STATUS_ENUM_INDEX[nextStatus],
    reason: reason ?? null,
    scheduledAtUtc: scheduledAtUtc ?? null,
  });
}

export interface PublicContentItemDto {
  id: string;
  contentType: BackendCmsContentType;
  title: string;
  slug: string;
  summary: string;
  content: string;
  coverImageId?: string | null;
  category?: string | null;
  tagsJson: string;
  metadataJson: string;
  publishedAtUtc?: string | null;
}

export interface PublicContentSectionDto {
  id: string;
  sectionType: BackendCmsSectionType;
  title: string;
  sortOrder: number;
  settingsJson: string;
  contentDataJson: string;
}

export interface PublicContentPageDto {
  id: string;
  slug: string;
  title: string;
  description: string;
  publishedAtUtc?: string | null;
  sections: PublicContentSectionDto[];
}

export function listPublicCmsContent(params: {
  contentType?: BackendCmsContentType;
  category?: string;
  search?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<PagedApiResponse<PublicContentItemDto>> {
  const qs = new URLSearchParams();
  if (params.contentType) qs.set('contentType', String(CMS_CONTENT_TYPE_ENUM_INDEX[params.contentType]));
  if (params.category?.trim()) qs.set('category', params.category.trim());
  if (params.search?.trim()) qs.set('search', params.search.trim());
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 50));
  return apiGet<PagedApiResponse<PublicContentItemDto>>(`/public/cms/content?${qs.toString()}`);
}

export function getPublicCmsContentBySlug(slugOrId: string): Promise<PublicContentItemDto> {
  return apiGet<PublicContentItemDto>(`/public/cms/content/${encodeURIComponent(slugOrId)}`);
}

export function listPublicCmsPages(): Promise<PublicContentPageDto[]> {
  return apiGet<PublicContentPageDto[]>('/public/cms/pages');
}

export function getPublicCmsPageBySlug(slugOrId: string): Promise<PublicContentPageDto> {
  return apiGet<PublicContentPageDto>(`/public/cms/pages/${encodeURIComponent(slugOrId)}`);
}

export function safeParseJsonRecord(raw?: string | null): Record<string, unknown> {
  if (!raw || typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function resolveCmsMediaUrl(coverImageId?: string | null): string {
  if (!coverImageId) return '';
  if (coverImageId.startsWith('http://') || coverImageId.startsWith('https://') || coverImageId.startsWith('/')) {
    return coverImageId;
  }
  return `${API_BASE_URL}/public/media/file?key=${encodeURIComponent(coverImageId)}`;
}

export function mapPublicCmsToEditorialStory(dto: PublicContentItemDto): EditorialStory {
  const meta = safeParseJsonRecord(dto.metadataJson);
  const paragraphs = dto.content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    id: dto.id,
    slug: dto.slug,
    kicker: typeof meta.kicker === 'string' ? meta.kicker : dto.category || 'ARASTA Editoryal',
    title: dto.title,
    spot: dto.summary || dto.title,
    excerpt: dto.summary || paragraphs[0] || dto.title,
    author: typeof meta.author === 'string' ? meta.author : 'ARASTA Editoryal',
    authorRole: typeof meta.authorRole === 'string' ? meta.authorRole : 'Editör',
    readTime: typeof meta.readTime === 'string' ? meta.readTime : '4 dk okuma',
    date: dto.publishedAtUtc
      ? new Date(dto.publishedAtUtc).toLocaleDateString('tr-TR', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : '',
    location: typeof meta.location === 'string' ? meta.location : 'Türkiye',
    image: resolveCmsMediaUrl(dto.coverImageId),
    coverCaption: typeof meta.coverCaption === 'string' ? meta.coverCaption : dto.title,
    category: (dto.category as StoryCategory) || 'Ustaların Hikâyesi',
    pullQuote: typeof meta.pullQuote === 'string' ? meta.pullQuote : dto.summary || dto.title,
    pullQuoteAuthor: typeof meta.pullQuoteAuthor === 'string' ? meta.pullQuoteAuthor : 'ARASTA',
    bodyParagraphs: paragraphs.length > 0 ? paragraphs : [dto.content],
    sections: [],
    workshopGallery: [],
    featuredStoreId: typeof meta.featuredStoreId === 'string' ? meta.featuredStoreId : '',
    featuredArtisanName: typeof meta.featuredArtisanName === 'string' ? meta.featuredArtisanName : 'ARASTA Ustası',
    relatedProductIds: Array.isArray(meta.relatedProductIds) ? meta.relatedProductIds.map(String) : [],
    relatedStorySlugs: Array.isArray(meta.relatedStorySlugs) ? meta.relatedStorySlugs.map(String) : [],
  };
}

export function mapPublicCmsToLearningItem(dto: PublicContentItemDto): CraftLearningItem {
  const meta = safeParseJsonRecord(dto.metadataJson);
  const paragraphs = dto.content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    id: dto.id,
    slug: dto.slug,
    craftArea: dto.category || 'Geleneksel Süsleme Teknikleri',
    level: (meta.level as CraftLearningItem['level']) || 'Meraklı ve Acemi',
    format: (meta.format as CraftLearningItem['format']) || 'Usta Anlatımı',
    title: dto.title,
    summary: dto.summary || dto.title,
    masterName: typeof meta.masterName === 'string' ? meta.masterName : 'ARASTA Ustası',
    masterRole: typeof meta.masterRole === 'string' ? meta.masterRole : 'Zanaat Eğitmeni',
    storeId: typeof meta.storeId === 'string' ? meta.storeId : '',
    city: typeof meta.city === 'string' ? meta.city : 'Türkiye',
    duration: typeof meta.duration === 'string' ? meta.duration : '15 dk',
    coverImage: resolveCmsMediaUrl(dto.coverImageId),
    introParagraphs: paragraphs.length > 0 ? paragraphs : [dto.summary || dto.title],
    quote: typeof meta.quote === 'string' ? meta.quote : dto.summary || dto.title,
    toolsAndMaterials: Array.isArray(meta.materials) ? meta.materials.map(String) : [],
    steps: (paragraphs.length > 0 ? paragraphs : [dto.content]).map((p, idx) => ({
      stepNumber: String(idx + 1).padStart(2, '0'),
      title: `Bölüm ${idx + 1}`,
      detail: p,
    })),
    relatedProductIds: Array.isArray(meta.relatedProductIds) ? meta.relatedProductIds.map(String) : [],
  };
}

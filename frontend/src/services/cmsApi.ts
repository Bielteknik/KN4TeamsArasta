import { apiGet, apiPost, apiPut, PagedApiResponse } from './apiClient';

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

export function getPublicCmsContentBySlug(slugOrId: string): Promise<{
  id: string;
  contentType: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  coverImageId?: string | null;
  publishedAtUtc?: string | null;
}> {
  return apiGet(`/public/cms/content/${encodeURIComponent(slugOrId)}`);
}

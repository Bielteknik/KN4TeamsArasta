import { apiGet, apiPost, apiPut, PagedApiResponse } from './apiClient';

export type BackendMediaStatus = 'Pending' | 'Processing' | 'Ready' | 'Failed' | 'Archived';

export interface BackendMediaVariantDto {
  id: string;
  variantKind: 'Original' | 'Thumbnail' | 'Card' | 'Detail' | 'Hero';
  storageKey: string;
  format: string;
  contentType: string;
  width: number;
  height: number;
  fileSize: number;
  isGenerated: boolean;
  downloadUrl?: string | null;
}

export interface BackendMediaUsageDto {
  id: string;
  targetType: string;
  targetId: string;
  fieldName: string;
  createdAtUtc: string;
}

export interface BackendMediaAssetSummaryDto {
  id: string;
  folderId?: string | null;
  fileName: string;
  originalFileName: string;
  storageProvider: string;
  storageKey: string;
  contentType: string;
  fileSize: number;
  width?: number | null;
  height?: number | null;
  format: string;
  altText: string;
  title: string;
  status: BackendMediaStatus;
  usageCount: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface BackendMediaAssetDetailDto extends BackendMediaAssetSummaryDto {
  checksum: string;
  processingError?: string | null;
  createdBy: string;
  archivedAtUtc?: string | null;
  rowVersion: number;
  downloadUrl?: string | null;
  variants: BackendMediaVariantDto[];
  usages: BackendMediaUsageDto[];
}

export interface BackendMediaFolderDto {
  id: string;
  parentFolderId?: string | null;
  name: string;
  slug: string;
  createdAtUtc: string;
}

export interface InitiateMediaUploadResponseDto {
  assetId: string;
  sessionId: string;
  storageProvider: string;
  storageKey: string;
  uploadSupported: boolean;
  uploadStatus: string;
  uploadUrl?: string | null;
  expiresAtUtc: string;
  detail?: string | null;
}

export const MEDIA_STATUS_ENUM_INDEX: Record<BackendMediaStatus, number> = {
  Pending: 0,
  Processing: 1,
  Ready: 2,
  Failed: 3,
  Archived: 4,
};

export function listAdminMedia(params: {
  status?: BackendMediaStatus;
  folderId?: string;
  format?: string;
  search?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<PagedApiResponse<BackendMediaAssetSummaryDto>> {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', String(MEDIA_STATUS_ENUM_INDEX[params.status]));
  if (params.folderId) qs.set('folderId', params.folderId);
  if (params.format) qs.set('format', params.format);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 24));
  return apiGet<PagedApiResponse<BackendMediaAssetSummaryDto>>(`/admin/media?${qs.toString()}`);
}

export function getAdminMediaById(id: string): Promise<BackendMediaAssetDetailDto> {
  return apiGet<BackendMediaAssetDetailDto>(`/admin/media/${id}`);
}

export function initiateMediaUpload(payload: {
  fileName: string;
  contentType: string;
  fileSize: number;
  scope: string;
  folderId?: string | null;
  title?: string;
  altText?: string;
}): Promise<InitiateMediaUploadResponseDto> {
  return apiPost<InitiateMediaUploadResponseDto>('/admin/media/upload', payload);
}

export function directUploadMediaFile(payload: {
  file: File;
  assetId?: string;
  folderId?: string | null;
  title?: string;
  altText?: string;
}): Promise<BackendMediaAssetDetailDto> {
  const form = new FormData();
  form.append('file', payload.file);
  if (payload.assetId) form.append('assetId', payload.assetId);
  if (payload.folderId) form.append('folderId', payload.folderId);
  if (payload.title) form.append('title', payload.title);
  if (payload.altText) form.append('altText', payload.altText);
  return apiPost<BackendMediaAssetDetailDto>('/admin/media/upload/direct', form);
}

export function updateMediaMetadata(
  id: string,
  payload: { title: string; altText: string; folderId?: string | null; rowVersion?: number }
): Promise<BackendMediaAssetDetailDto> {
  return apiPut<BackendMediaAssetDetailDto>(`/admin/media/${id}`, payload);
}

export function archiveMediaAsset(id: string): Promise<BackendMediaAssetDetailDto> {
  return apiPost<BackendMediaAssetDetailDto>(`/admin/media/${id}/archive`);
}

export function listMediaFolders(): Promise<BackendMediaFolderDto[]> {
  return apiGet<BackendMediaFolderDto[]>('/admin/media/folders');
}

export function createMediaFolder(payload: {
  parentFolderId?: string | null;
  name: string;
  slug?: string;
}): Promise<BackendMediaFolderDto> {
  return apiPost<BackendMediaFolderDto>('/admin/media/folders', payload);
}

import { apiGet, apiPost, PagedApiResponse } from './apiClient';
import { CustomerMessageThread } from '../types/mall';

export interface BackendMessageEntryDto {
  id: string;
  senderUserId: string;
  senderRole: 'customer' | 'vendor';
  senderName: string;
  body: string;
  isRead: boolean;
  readAtUtc?: string | null;
  createdAtUtc: string;
}

export interface BackendMessageThreadSummaryDto {
  id: string;
  storeId: string;
  storeName: string;
  orderNumber?: string | null;
  subOrderNumber?: string | null;
  productTitle?: string | null;
  unreadCount: number;
  lastMessageAtUtc: string;
}

export interface BackendMessageThreadDetailDto extends BackendMessageThreadSummaryDto {
  messages: BackendMessageEntryDto[];
}

export function listBackendMessageThreads(
  page = 1,
  pageSize = 20
): Promise<PagedApiResponse<BackendMessageThreadSummaryDto>> {
  return apiGet<PagedApiResponse<BackendMessageThreadSummaryDto>>(
    `/account/messages?page=${page}&pageSize=${pageSize}`
  );
}

export function getBackendMessageThread(id: string): Promise<BackendMessageThreadDetailDto> {
  return apiGet<BackendMessageThreadDetailDto>(`/account/messages/${id}`);
}

export function startBackendMessageThread(payload: {
  storeId: string;
  orderNumber?: string;
  subOrderNumber?: string;
  productTitle?: string;
  initialMessage: string;
}): Promise<BackendMessageThreadDetailDto> {
  return apiPost<BackendMessageThreadDetailDto>('/account/messages', payload);
}

export function replyBackendMessageThread(
  id: string,
  body: string
): Promise<BackendMessageThreadDetailDto> {
  return apiPost<BackendMessageThreadDetailDto>(`/account/messages/${id}/reply`, { body });
}

export function markBackendMessageThreadRead(
  id: string
): Promise<{ threadId: string; unreadCount: number }> {
  return apiPost<{ threadId: string; unreadCount: number }>(`/account/messages/${id}/read`);
}

export function mapBackendThreadToFrontend(
  dto: BackendMessageThreadDetailDto
): CustomerMessageThread {
  return {
    id: dto.id,
    storeId: dto.storeId,
    storeName: dto.storeName,
    artisanName: dto.storeName,
    artisanCity: '',
    artisanPortrait: '',
    orderNumber: dto.orderNumber ?? 'GENEL-SORU',
    subOrderNumber: dto.subOrderNumber ?? undefined,
    productTitle: dto.productTitle ?? 'Genel Sipariş / Ürün Sorusu',
    productImage: '',
    unreadCount: dto.unreadCount,
    lastMessageAt: new Date(dto.lastMessageAtUtc).toLocaleString('tr-TR'),
    messages: dto.messages.map((m) => ({
      id: m.id,
      sender: m.senderRole,
      senderName: m.senderName,
      text: m.body,
      timestamp: new Date(m.createdAtUtc).toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    })),
  };
}

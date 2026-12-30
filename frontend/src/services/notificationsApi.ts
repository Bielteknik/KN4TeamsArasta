import { apiGet, apiPost } from './apiClient';
import { AccountNotificationCategory, AccountNotificationItem } from '../types/mall';

export interface BackendUserNotificationDto {
  id: string;
  category: string;
  categoryLabel: string;
  title: string;
  message: string;
  targetKind: string;
  targetValue: string;
  priority: 'normal' | 'high';
  isRead: boolean;
  readAtUtc?: string | null;
  emailDispatchStatus: string;
  createdAtUtc: string;
}

export interface BackendNotificationsResponse {
  unreadCount: number;
  emailDeliveryNote: string;
  items: BackendUserNotificationDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export function listBackendNotifications(
  onlyUnread = false,
  page = 1,
  pageSize = 25
): Promise<BackendNotificationsResponse> {
  return apiGet<BackendNotificationsResponse>(
    `/account/notifications?onlyUnread=${onlyUnread}&page=${page}&pageSize=${pageSize}`
  );
}

export function markBackendNotificationRead(id: string): Promise<BackendUserNotificationDto> {
  return apiPost<BackendUserNotificationDto>(`/account/notifications/${id}/read`);
}

export function markAllBackendNotificationsRead(): Promise<{ markedCount: number }> {
  return apiPost<{ markedCount: number }>('/account/notifications/read-all');
}

export function mapBackendNotificationToFrontend(
  dto: BackendUserNotificationDto
): AccountNotificationItem {
  const validCategory: AccountNotificationCategory = (
    ['siparis', 'teslimat', 'iptal_iade', 'mesajlar', 'takip_atolye', 'sistem'].includes(
      dto.category
    )
      ? dto.category
      : 'sistem'
  ) as AccountNotificationCategory;

  const targetRoute: AccountNotificationItem['targetRoute'] =
    dto.targetKind === 'order'
      ? { kind: 'order', orderNumber: dto.targetValue }
      : dto.targetKind === 'thread'
        ? { kind: 'thread', threadId: dto.targetValue }
        : dto.targetKind === 'store'
          ? { kind: 'store', storeId: dto.targetValue }
          : { kind: 'account', tab: 'profil' };

  return {
    id: dto.id,
    category: validCategory,
    categoryLabel: dto.categoryLabel,
    title: dto.title,
    message: dto.message,
    timestamp: new Date(dto.createdAtUtc).toLocaleString('tr-TR'),
    priority: dto.priority,
    targetRoute,
  };
}

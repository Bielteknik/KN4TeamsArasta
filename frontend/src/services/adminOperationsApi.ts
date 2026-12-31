import { apiDelete, apiGet, apiPost, apiPut, PagedApiResponse } from './apiClient';
import type {
  BackendCategoryDto,
  BackendModerationRecordDto,
  BackendProductDto,
  BackendStoreDto,
} from './catalogApi';

export interface BackendCampaignCouponDto {
  id: string;
  code: string;
  title: string;
  description: string;
  discountType: 'Percentage' | 'FixedKurus';
  discountValue: number;
  minCartKurus: number;
  maxDiscountKurus?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  scopeType: 'All' | 'Category' | 'Store' | 'Product';
  scopeTargetId?: string | null;
  startsAtUtc: string;
  endsAtUtc?: string | null;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface BackendSupportTicketMessageDto {
  id: string;
  senderUserId: string;
  senderRole: string;
  senderName: string;
  body: string;
  createdAtUtc: string;
}

export interface BackendSupportTicketDto {
  id: string;
  ticketNumber: string;
  customerUserId: string;
  customerEmail: string;
  customerName: string;
  subOrderId?: string | null;
  storeId?: string | null;
  subject: string;
  category: string;
  priority: 'Low' | 'Normal' | 'High' | 'Urgent';
  status: 'Open' | 'InProgress' | 'WaitingCustomer' | 'Resolved' | 'Closed';
  assignedToUserId?: string | null;
  assignedToName?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  resolvedAtUtc?: string | null;
  messages: BackendSupportTicketMessageDto[];
}

export interface AdminReportsSummaryDto {
  fromUtc?: string | null;
  toUtc?: string | null;
  currency: string;
  totalSalesKurus: number;
  orderCount: number;
  refundTotalKurus: number;
  commissionRevenueKurus: number;
  ledgerCommissionKurus: number;
  vendorCount: number;
  activeStoreCount: number;
  publishedProductCount: number;
  pendingModerationProductsCount: number;
  pendingModerationStoresCount: number;
  activeCampaignCount: number;
  totalCouponUsages: number;
  openSupportTicketsCount: number;
  capabilities: {
    bankTransferConfigured: boolean;
    emailDeliveryConfigured: boolean;
    smsEnabled: boolean;
  };
}

export interface AdminNotificationDto {
  id: string;
  category: string;
  title: string;
  body: string;
  isRead: boolean;
  targetKind: string;
  targetValue: string;
  deliveryChannel: string;
  createdAtUtc: string;
}

export function listModerationStoresApi(
  status?: string,
  page = 1,
  pageSize = 30
): Promise<PagedApiResponse<BackendStoreDto>> {
  const sp = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status) sp.set('status', status);
  return apiGet<PagedApiResponse<BackendStoreDto>>(`/admin/moderation/stores?${sp.toString()}`);
}

export function moderateStoreApi(
  storeId: string,
  action: 'approve' | 'reject' | 'suspend' | 'archive',
  reason: string
): Promise<BackendModerationRecordDto> {
  return apiPost<BackendModerationRecordDto>(`/admin/moderation/stores/${encodeURIComponent(storeId)}`, {
    action,
    reason,
  });
}

export function listModerationProductsApi(
  status?: string,
  page = 1,
  pageSize = 30
): Promise<PagedApiResponse<BackendProductDto>> {
  const sp = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status) sp.set('status', status);
  return apiGet<PagedApiResponse<BackendProductDto>>(`/admin/moderation/products?${sp.toString()}`);
}

export function moderateProductApi(
  productId: string,
  action: 'approve' | 'reject' | 'suspend' | 'archive',
  reason: string
): Promise<BackendModerationRecordDto> {
  return apiPost<BackendModerationRecordDto>(`/admin/moderation/products/${encodeURIComponent(productId)}`, {
    action,
    reason,
  });
}

export function listAdminCategoriesApi(): Promise<BackendCategoryDto[]> {
  return apiGet<BackendCategoryDto[]>('/catalog/categories?includeInactive=true');
}

export function createAdminCategoryApi(payload: {
  parentCategoryId?: string | null;
  name: string;
  slug?: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  seoTitle?: string;
  seoDescription?: string;
}): Promise<BackendCategoryDto> {
  return apiPost<BackendCategoryDto>('/catalog/categories', payload);
}

export function updateAdminCategoryApi(
  id: string,
  payload: {
    parentCategoryId?: string | null;
    name: string;
    slug?: string;
    subtitle?: string;
    description?: string;
    imageUrl?: string;
    displayOrder: number;
    isActive: boolean;
    isArchived: boolean;
    seoTitle?: string;
    seoDescription?: string;
  }
): Promise<BackendCategoryDto> {
  return apiPut<BackendCategoryDto>(`/catalog/categories/${encodeURIComponent(id)}`, payload);
}

export function deleteAdminCategoryApi(id: string): Promise<void> {
  return apiDelete<void>(`/catalog/categories/${encodeURIComponent(id)}`);
}

export function listAdminCampaignsApi(
  search?: string,
  page = 1,
  pageSize = 30
): Promise<PagedApiResponse<BackendCampaignCouponDto>> {
  const sp = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (search?.trim()) sp.set('search', search.trim());
  return apiGet<PagedApiResponse<BackendCampaignCouponDto>>(`/admin/campaigns?${sp.toString()}`);
}

export function createAdminCampaignApi(payload: {
  code: string;
  title: string;
  description?: string;
  discountType: 'Percentage' | 'FixedKurus';
  discountValue: number;
  minCartKurus: number;
  maxDiscountKurus?: number | null;
  usageLimit?: number | null;
  scopeType: 'All' | 'Category' | 'Store' | 'Product';
  scopeTargetId?: string | null;
  startsAtUtc: string;
  endsAtUtc?: string | null;
  isActive: boolean;
}): Promise<BackendCampaignCouponDto> {
  return apiPost<BackendCampaignCouponDto>('/admin/campaigns', payload);
}

export function toggleAdminCampaignApi(id: string): Promise<BackendCampaignCouponDto> {
  return apiPost<BackendCampaignCouponDto>(`/admin/campaigns/${encodeURIComponent(id)}/toggle`);
}

export function listAdminSupportTicketsApi(
  status?: string,
  page = 1,
  pageSize = 30
): Promise<PagedApiResponse<BackendSupportTicketDto>> {
  const sp = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status) sp.set('status', status);
  return apiGet<PagedApiResponse<BackendSupportTicketDto>>(`/admin/support/tickets?${sp.toString()}`);
}

export function updateAdminSupportTicketApi(
  id: string,
  payload: {
    status: string;
    priority: string;
    assignedToUserId?: string | null;
    assignedToName?: string | null;
  }
): Promise<BackendSupportTicketDto> {
  return apiPut<BackendSupportTicketDto>(`/admin/support/tickets/${encodeURIComponent(id)}`, payload);
}

export function replyAdminSupportTicketApi(
  id: string,
  body: string
): Promise<BackendSupportTicketDto> {
  return apiPost<BackendSupportTicketDto>(`/admin/support/tickets/${encodeURIComponent(id)}/reply`, {
    body,
  });
}

export function getAdminReportsSummaryApi(
  fromUtc?: string,
  toUtc?: string
): Promise<AdminReportsSummaryDto> {
  const sp = new URLSearchParams();
  if (fromUtc) sp.set('fromUtc', fromUtc);
  if (toUtc) sp.set('toUtc', toUtc);
  const qs = sp.toString();
  return apiGet<AdminReportsSummaryDto>(`/admin/reports/summary${qs ? `?${qs}` : ''}`);
}

export function listAdminNotificationsApi(): Promise<{
  items: AdminNotificationDto[];
  unreadCount: number;
  emailDeliveryConfigured: boolean;
  smsEnabled: boolean;
}> {
  return apiGet('/admin/notifications');
}

export function markAllAdminNotificationsReadApi(): Promise<void> {
  return apiPost<void>('/admin/notifications/read-all');
}

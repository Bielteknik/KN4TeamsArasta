import { apiDelete, apiGet, apiPost, apiPut, PagedApiResponse } from './apiClient';
import {
  BackendProductDto,
  BackendStoreDto,
  USE_BACKEND_CATALOG,
} from './catalogApi';
import type { BackendMediaAssetDetailDto, BackendMediaAssetSummaryDto } from './mediaApi';

export const USE_BACKEND_VENDOR = USE_BACKEND_CATALOG;

export interface BackendVendorProfileDto {
  id: string;
  userId: string;
  displayName: string;
  bio: string;
  contactEmail: string;
  phone?: string | null;
  city: string;
  taxNumberMasked: string;
  isVerified: boolean;
  isSuspended: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface VendorDashboardDto {
  vendorId: string;
  storeId: string;
  storeName: string;
  currency: string;
  generatedAtUtc: string;
  sales: {
    dailySalesKurus: number;
    weeklySalesKurus: number;
    monthlySalesKurus: number;
    totalGrossSalesKurus: number;
    totalCommissionKurus: number;
    pendingNetPayableKurus: number;
    paidNetPayableKurus: number;
  };
  orders: {
    totalCount: number;
    pendingCount: number;
    inProductionCount: number;
    readyToShipCount: number;
    shippedCount: number;
  };
  products: {
    totalCount: number;
    publishedCount: number;
    pendingModerationCount: number;
    rejectedCount: number;
    lowStockCount: number;
  };
  lowStockAlerts: Array<{
    productId: string;
    title: string;
    availableStock: number;
  }>;
  recentOrders: Array<{
    subOrderId: string;
    masterOrderId: string;
    orderNumber: string;
    status: string;
    subtotalKurus: number;
    vendorNetPayoutKurus: number;
    itemCount: number;
    createdAtUtc: string;
  }>;
  capabilities: {
    bankTransferConfigured: boolean;
    emailDeliveryConfigured: boolean;
    smsEnabled: boolean;
  };
}

export interface BackendVendorSubOrderDto {
  id: string;
  masterOrderId: string;
  subOrderNumber: string;
  storeId: string;
  vendorId: string;
  status: string;
  subtotalKurus: number;
  shippingKurus: number;
  discountKurus: number;
  commissionKurus: number;
  vendorNetKurus: number;
  refundedKurus: number;
  carrierName?: string | null;
  trackingCode?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  items: Array<{
    id: string;
    productId: string;
    variantId?: string | null;
    productTitle: string;
    variantName?: string | null;
    sku: string;
    unitPriceKurus: number;
    quantity: number;
    lineTotalKurus: number;
  }>;
}

export interface VendorNotificationItemDto {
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

export function getMyVendorProfileApi(): Promise<BackendVendorProfileDto> {
  return apiGet<BackendVendorProfileDto>('/vendors/me');
}

export function getMyStoreApi(): Promise<BackendStoreDto> {
  return apiGet<BackendStoreDto>('/stores/me');
}

export function updateMyStoreApi(
  storeId: string,
  payload: Record<string, unknown>
): Promise<BackendStoreDto> {
  return apiPut<BackendStoreDto>(`/stores/${encodeURIComponent(storeId)}`, payload);
}

export function getVendorDashboardApi(): Promise<VendorDashboardDto> {
  return apiGet<VendorDashboardDto>('/vendor/dashboard');
}

export function listVendorProductsApi(params: {
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<PagedApiResponse<BackendProductDto>> {
  const sp = new URLSearchParams();
  if (params.status) sp.set('status', params.status);
  if (params.search?.trim()) sp.set('search', params.search.trim());
  sp.set('page', String(params.page ?? 1));
  sp.set('pageSize', String(params.pageSize ?? 24));
  return apiGet<PagedApiResponse<BackendProductDto>>(`/vendor/products?${sp.toString()}`);
}

export function createVendorProductApi(payload: Record<string, unknown>): Promise<BackendProductDto> {
  return apiPost<BackendProductDto>('/products', payload);
}

export function updateVendorProductApi(
  productId: string,
  payload: Record<string, unknown>
): Promise<BackendProductDto> {
  return apiPut<BackendProductDto>(`/products/${encodeURIComponent(productId)}`, payload);
}

export function submitVendorProductModerationApi(
  productId: string
): Promise<BackendProductDto> {
  return apiPost<BackendProductDto>(`/products/${encodeURIComponent(productId)}/submit`);
}

export function listVendorOrdersApi(
  page = 1,
  pageSize = 20
): Promise<PagedApiResponse<BackendVendorSubOrderDto>> {
  return apiGet<PagedApiResponse<BackendVendorSubOrderDto>>(
    `/vendor/orders?page=${page}&pageSize=${pageSize}`
  );
}

export function transitionVendorOrderApi(
  subOrderId: string,
  payload: {
    targetStatus: string;
    carrierName?: string;
    trackingCode?: string;
    note?: string;
  }
): Promise<BackendVendorSubOrderDto> {
  return apiPost<BackendVendorSubOrderDto>(
    `/vendor/orders/${encodeURIComponent(subOrderId)}/transition`,
    payload
  );
}

export function listVendorNotificationsApi(): Promise<{
  items: VendorNotificationItemDto[];
  unreadCount: number;
  emailDeliveryConfigured: boolean;
  smsEnabled: boolean;
}> {
  return apiGet('/vendor/notifications');
}

export function listVendorMediaApi(
  search?: string,
  page = 1,
  pageSize = 24
): Promise<PagedApiResponse<BackendMediaAssetSummaryDto>> {
  const sp = new URLSearchParams();
  if (search?.trim()) sp.set('search', search.trim());
  sp.set('page', String(page));
  sp.set('pageSize', String(pageSize));
  return apiGet<PagedApiResponse<BackendMediaAssetSummaryDto>>(`/vendor/media?${sp.toString()}`);
}

export function uploadVendorMediaDirectApi(
  file: File,
  title?: string,
  altText?: string
): Promise<BackendMediaAssetDetailDto> {
  const form = new FormData();
  form.append('file', file);
  if (title) form.append('title', title);
  if (altText) form.append('altText', altText);
  return apiPost<BackendMediaAssetDetailDto>('/vendor/media/upload/direct', form);
}

export function deleteVendorMediaApi(id: string): Promise<void> {
  return apiDelete<void>(`/vendor/media/${encodeURIComponent(id)}`);
}

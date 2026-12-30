import { apiDelete, apiGet, apiPost } from './apiClient';

export interface BackendCustomerFavoriteDto {
  id: string;
  productId: string;
  title: string;
  slug: string;
  priceKurus: number;
  discountedPriceKurus?: number | null;
  primaryImageUrl?: string | null;
  isAvailable: boolean;
  availabilityNote: string;
  addedAtUtc: string;
}

export function listBackendFavorites(): Promise<BackendCustomerFavoriteDto[]> {
  return apiGet<BackendCustomerFavoriteDto[]>('/account/favorites');
}

export function addBackendFavorite(productId: string): Promise<{ id: string; productId: string }> {
  return apiPost<{ id: string; productId: string }>(`/account/favorites/${productId}`);
}

export function removeBackendFavorite(productId: string): Promise<void> {
  return apiDelete<void>(`/account/favorites/${productId}`);
}

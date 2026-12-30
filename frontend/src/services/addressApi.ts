import { apiDelete, apiGet, apiPost, apiPut } from './apiClient';
import { CustomerAddress, InvoiceType } from '../types/mall';

export interface BackendCustomerAddressDto {
  id: string;
  title: string;
  recipientName: string;
  phone: string;
  city: string;
  district: string;
  neighborhood: string;
  addressLine: string;
  postalCode: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
  addressType: string;
  companyName?: string | null;
  taxOrIdNumber?: string | null;
  taxOffice?: string | null;
  updatedAtUtc: string;
  rowVersion: number;
}

export function listBackendAddresses(): Promise<BackendCustomerAddressDto[]> {
  return apiGet<BackendCustomerAddressDto[]>('/account/addresses');
}

export function createBackendAddress(payload: {
  title: string;
  recipientName: string;
  phone: string;
  city: string;
  district: string;
  neighborhood: string;
  addressLine: string;
  postalCode?: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
  addressType?: InvoiceType;
  companyName?: string;
  taxOrIdNumber?: string;
  taxOffice?: string;
}): Promise<BackendCustomerAddressDto> {
  return apiPost<BackendCustomerAddressDto>('/account/addresses', payload);
}

export function updateBackendAddress(
  id: string,
  payload: {
    title: string;
    recipientName: string;
    phone: string;
    city: string;
    district: string;
    neighborhood: string;
    addressLine: string;
    postalCode?: string;
    isDefaultShipping: boolean;
    isDefaultBilling: boolean;
    addressType?: InvoiceType;
    companyName?: string;
    taxOrIdNumber?: string;
    taxOffice?: string;
    rowVersion?: number;
  }
): Promise<BackendCustomerAddressDto> {
  return apiPut<BackendCustomerAddressDto>(`/account/addresses/${id}`, payload);
}

export function deleteBackendAddress(id: string): Promise<void> {
  return apiDelete<void>(`/account/addresses/${id}`);
}

export function mapBackendAddressToFrontend(dto: BackendCustomerAddressDto): CustomerAddress {
  return {
    id: dto.id,
    title: dto.title,
    fullName: dto.recipientName,
    phone: dto.phone,
    city: dto.city,
    district: dto.district,
    addressLine: dto.neighborhood ? `${dto.neighborhood}, ${dto.addressLine}` : dto.addressLine,
    postalCode: dto.postalCode,
    isDefault: dto.isDefaultShipping,
    isDefaultBilling: dto.isDefaultBilling,
    addressType: dto.addressType === 'corporate' ? 'corporate' : 'individual',
    companyName: dto.companyName ?? undefined,
    taxOrIdNumber: dto.taxOrIdNumber ?? undefined,
    taxOffice: dto.taxOffice ?? undefined,
  };
}

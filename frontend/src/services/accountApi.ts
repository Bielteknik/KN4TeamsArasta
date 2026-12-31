import { apiGet, apiPost, apiPut } from './apiClient';
import { CustomerAccountPreferences, CustomerProfile } from '../types/mall';

export const USE_BACKEND_ACCOUNT =
  process.env.NEXT_PUBLIC_USE_BACKEND_COMMERCE === 'true' ||
  process.env.NEXT_PUBLIC_USE_BACKEND_CATALOG === 'true';

export interface BackendAccountPreferencesDto {
  orderUpdates: boolean;
  editorialNewsletter: boolean;
  workshopInvites: boolean;
  messageAlerts: boolean;
  campaignEmails: boolean;
  followedStoreAnnouncements: boolean;
  allowArtisanDirectContact: boolean;
}

export interface BackendCustomerProfileDto {
  userId: string;
  fullName: string;
  email: string;
  phone?: string | null;
  emailVerified: boolean;
  smsEnabled: boolean;
  city: string;
  birthDate?: string | null;
  avatarUrl?: string | null;
  bioNote: string;
  craftInterestsJson: string;
  memberSinceUtc: string;
  preferences: BackendAccountPreferencesDto;
}

export function getBackendAccountProfile(): Promise<BackendCustomerProfileDto> {
  return apiGet<BackendCustomerProfileDto>('/account/profile');
}

export function updateBackendAccountProfile(payload: {
  fullName: string;
  phone?: string | null;
  city?: string | null;
  birthDate?: string | null;
  avatarUrl?: string | null;
  bioNote?: string | null;
  craftInterestsJson?: string | null;
}): Promise<BackendCustomerProfileDto> {
  return apiPut<BackendCustomerProfileDto>('/account/profile', payload);
}

export function updateBackendAccountPreferences(
  prefs: BackendAccountPreferencesDto
): Promise<BackendCustomerProfileDto> {
  return apiPut<BackendCustomerProfileDto>('/account/preferences', prefs);
}

export interface CustomerSupportMessageDto {
  id: string;
  senderUserId: string;
  senderRole: 'customer' | 'admin' | string;
  senderName: string;
  body: string;
  createdAtUtc: string;
}

export interface CustomerSupportTicketDto {
  id: string;
  ticketNumber: string;
  customerUserId: string;
  customerEmail: string;
  customerName: string;
  subOrderId?: string | null;
  storeId?: string | null;
  subject: string;
  category: string;
  priority: string;
  status: string;
  assignedToUserId?: string | null;
  assignedToName?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  resolvedAtUtc?: string | null;
  messages: CustomerSupportMessageDto[];
}

export function listCustomerSupportTickets(): Promise<{ items: CustomerSupportTicketDto[] }> {
  return apiGet<{ items: CustomerSupportTicketDto[] }>('/account/support/tickets');
}

export function getCustomerSupportTicket(id: string): Promise<CustomerSupportTicketDto> {
  return apiGet<CustomerSupportTicketDto>(`/account/support/tickets/${encodeURIComponent(id)}`);
}

export function createCustomerSupportTicket(payload: {
  subject: string;
  category: string;
  priority: string;
  message: string;
  subOrderId?: string | null;
  storeId?: string | null;
}): Promise<CustomerSupportTicketDto> {
  return apiPost<CustomerSupportTicketDto>('/account/support/tickets', payload);
}

export function replyCustomerSupportTicket(
  id: string,
  body: string
): Promise<CustomerSupportTicketDto> {
  return apiPost<CustomerSupportTicketDto>(
    `/account/support/tickets/${encodeURIComponent(id)}/reply`,
    { body }
  );
}

export function reopenCustomerSupportTicket(
  id: string,
  body?: string
): Promise<CustomerSupportTicketDto> {
  return apiPost<CustomerSupportTicketDto>(
    `/account/support/tickets/${encodeURIComponent(id)}/reopen`,
    body ? { body } : {}
  );
}

export function mapBackendProfileToFrontend(dto: BackendCustomerProfileDto): {
  profile: CustomerProfile;
  preferences: CustomerAccountPreferences;
} {
  let interests: string[] = [];
  try {
    const parsed = JSON.parse(dto.craftInterestsJson || '[]');
    if (Array.isArray(parsed)) interests = parsed.map(String);
  } catch {
    interests = [];
  }

  return {
    profile: {
      fullName: dto.fullName,
      email: dto.email,
      phone: dto.phone ?? '',
      city: dto.city ?? '',
      birthDate: dto.birthDate ?? undefined,
      avatarUrl: dto.avatarUrl ?? undefined,
      memberSince: new Date(dto.memberSinceUtc).toLocaleDateString('tr-TR', {
        month: 'long',
        year: 'numeric',
      }),
      craftInterests: interests,
      bioNote: dto.bioNote ?? '',
    },
    preferences: {
      orderUpdates: dto.preferences.orderUpdates,
      editorialNewsletter: dto.preferences.editorialNewsletter,
      workshopInvites: dto.preferences.workshopInvites,
      messageAlerts: dto.preferences.messageAlerts,
      campaignEmails: dto.preferences.campaignEmails,
      followedStoreAnnouncements: dto.preferences.followedStoreAnnouncements,
      allowArtisanDirectContact: dto.preferences.allowArtisanDirectContact,
    },
  };
}

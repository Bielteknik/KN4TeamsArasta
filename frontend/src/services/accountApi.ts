import { apiGet, apiPut } from './apiClient';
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

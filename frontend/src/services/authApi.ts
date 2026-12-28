import { apiPost, setInMemoryAccessToken } from './apiClient';
import { getGuestCartToken, mergeBackendGuestCart } from './commerceApi';
import { BackendAuthenticatedUser } from '../utils/authSession';

export interface BackendAuthTokenResponse {
  accessToken: string;
  expiresAtUtc: string;
  user: BackendAuthenticatedUser;
}

export async function loginWithBackend(
  email: string,
  password: string
): Promise<BackendAuthTokenResponse> {
  const res = await apiPost<BackendAuthTokenResponse>('/auth/login', {
    email: email.trim(),
    password,
  });
  setInMemoryAccessToken(res.accessToken);

  const guestToken = getGuestCartToken();
  if (guestToken) {
    try {
      await mergeBackendGuestCart(guestToken);
    } catch {
      // Guest cart merge failure should not block login
    }
  }
  return res;
}

export async function refreshBackendSession(): Promise<BackendAuthTokenResponse | null> {
  try {
    const res = await apiPost<BackendAuthTokenResponse>('/auth/refresh');
    setInMemoryAccessToken(res.accessToken);
    return res;
  } catch {
    setInMemoryAccessToken(null);
    return null;
  }
}

export async function logoutFromBackend(): Promise<void> {
  try {
    await apiPost<void>('/auth/logout');
  } finally {
    setInMemoryAccessToken(null);
  }
}

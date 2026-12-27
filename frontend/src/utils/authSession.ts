import { AdminRoleId } from '../types/admin';

export type AuthSessionMode = 'client_demo_session' | 'backend_jwt';

export interface BackendAuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  userType: 'Customer' | 'Vendor' | 'Admin';
  adminRoleId?: AdminRoleId | null;
  department?: string | null;
  emailVerified: boolean;
  smsEnabled: false;
  accountStatus: string;
  isActive: boolean;
}

export interface BackendJwtSession {
  mode: 'backend_jwt';
  expiresAtUtc: string;
  user: BackendAuthenticatedUser;
}

/**
 * Demo admin accounts must never be active in production builds.
 */
export function isDemoAuthAllowed(): boolean {
  return process.env.NODE_ENV !== 'production';
}

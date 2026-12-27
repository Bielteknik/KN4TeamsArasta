export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'BUSINESS_RULE_VIOLATION'
  | 'NOT_FOUND'
  | 'CONCURRENCY_CONFLICT'
  | 'DUPLICATE_IDEMPOTENCY_KEY'
  | 'INTERNAL_ERROR';

export interface ApiProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  code: ApiErrorCode;
  correlationId?: string;
  timestampUtc?: string;
}

export class ArastaApiError extends Error {
  readonly problem: ApiProblemDetails;

  constructor(problem: ApiProblemDetails) {
    super(problem.detail || problem.title);
    this.name = 'ArastaApiError';
    this.problem = problem;
  }
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api/v1';

// Access token is kept in memory only (never in localStorage) to mitigate XSS token theft.
// Refresh token is managed by the backend via an HttpOnly, SameSite=Lax cookie.
let inMemoryAccessToken: string | null = null;

export function setInMemoryAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getInMemoryAccessToken(): string | null {
  return inMemoryAccessToken;
}

function createCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `corr-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `corr-${Date.now().toString(16)}`;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('X-Correlation-Id')) {
    headers.set('X-Correlation-Id', createCorrelationId());
  }
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'ArastaWeb');
  }
  if (inMemoryAccessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    const contentType = response.headers.get('content-type') ?? '';
    if (
      contentType.includes('application/problem+json') ||
      contentType.includes('application/json')
    ) {
      const problem = (await response.json()) as Partial<ApiProblemDetails>;
      throw new ArastaApiError({
        type: problem.type ?? 'https://api.arasta.org.tr/problems/error',
        title: problem.title ?? response.statusText,
        status: problem.status ?? response.status,
        detail: problem.detail ?? 'Sunucu isteği işleyemedi.',
        code: problem.code ?? 'INTERNAL_ERROR',
        correlationId: problem.correlationId,
        timestampUtc: problem.timestampUtc,
      });
    }

    throw new ArastaApiError({
      type: 'https://api.arasta.org.tr/problems/internal-error',
      title: response.statusText || 'Sunucu Hatası',
      status: response.status,
      detail: `HTTP ${response.status}`,
      code: 'INTERNAL_ERROR',
    });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  return apiRequest<T>(path, { ...init, method: 'GET' });
}

export function apiPost<T>(
  path: string,
  body?: unknown,
  init?: RequestInit
): Promise<T> {
  return apiRequest<T>(path, {
    ...init,
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function apiPut<T>(
  path: string,
  body?: unknown,
  init?: RequestInit
): Promise<T> {
  return apiRequest<T>(path, {
    ...init,
    method: 'PUT',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export interface ApiHealthResponse {
  status: string;
  service: string;
  framework: string;
  database?: {
    provider?: string;
    status: string;
    connected: boolean;
  };
  timestampUtc: string;
  correlationId?: string;
}

export function getBackendHealth(): Promise<ApiHealthResponse> {
  return apiGet<ApiHealthResponse>('/health');
}

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'BUSINESS_RULE_VIOLATION'
  | 'NOT_FOUND'
  | 'CONCURRENCY_CONFLICT'
  | 'DUPLICATE_IDEMPOTENCY_KEY'
  | 'TIMEOUT'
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

const DEFAULT_TIMEOUT_MS = 20_000;

// Access token is kept in memory only (never in localStorage) to mitigate XSS token theft.
// Refresh token is managed by the backend via an HttpOnly, SameSite=Lax cookie.
let inMemoryAccessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let onSessionExpiredCallback: (() => void) | null = null;

export function setInMemoryAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getInMemoryAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setOnSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpiredCallback = handler;
}

function createCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `corr-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `corr-${Date.now().toString(16)}`;
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'X-Correlation-Id': createCorrelationId(),
          'X-Requested-With': 'ArastaWeb',
        },
        credentials: 'include',
      });
      if (!response.ok) {
        inMemoryAccessToken = null;
        return null;
      }
      const data = (await response.json()) as { accessToken?: string };
      if (data.accessToken) {
        inMemoryAccessToken = data.accessToken;
        return data.accessToken;
      }
      inMemoryAccessToken = null;
      return null;
    } catch {
      inMemoryAccessToken = null;
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number;
  skipAuthRefresh?: boolean;
}

export async function apiRequest<T>(
  path: string,
  init: ApiRequestOptions = {}
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, skipAuthRefresh = false, ...fetchInit } = init;

  const executeFetch = async (tokenOverride?: string | null): Promise<Response> => {
    const headers = new Headers(fetchInit.headers);
    const isFormData = typeof FormData !== 'undefined' && fetchInit.body instanceof FormData;
    if (!isFormData && !headers.has('Content-Type') && fetchInit.body) {
      headers.set('Content-Type', 'application/json');
    }
    if (!headers.has('X-Correlation-Id')) {
      headers.set('X-Correlation-Id', createCorrelationId());
    }
    if (!headers.has('X-Requested-With')) {
      headers.set('X-Requested-With', 'ArastaWeb');
    }
    const token = tokenOverride !== undefined ? tokenOverride : inMemoryAccessToken;
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(`${API_BASE_URL}${path}`, {
        ...fetchInit,
        headers,
        credentials: 'include',
        signal: fetchInit.signal ?? controller.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new ArastaApiError({
          type: 'https://api.arasta.org.tr/problems/timeout',
          title: 'İstek Zaman Aşımı',
          status: 408,
          detail: `Sunucu yanıtı ${Math.round(timeoutMs / 1000)} saniye içinde alınamadı.`,
          code: 'TIMEOUT',
        });
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };

  let response = await executeFetch();

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh')
  ) {
    const refreshedToken = await tryRefreshAccessToken();
    if (refreshedToken) {
      response = await executeFetch(refreshedToken);
    } else if (onSessionExpiredCallback) {
      onSessionExpiredCallback();
    }
  }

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

export function apiGet<T>(path: string, init?: ApiRequestOptions): Promise<T> {
  return apiRequest<T>(path, { ...init, method: 'GET' });
}

export function apiPost<T>(
  path: string,
  body?: unknown,
  init?: ApiRequestOptions
): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  return apiRequest<T>(path, {
    ...init,
    method: 'POST',
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });
}

export function apiPut<T>(
  path: string,
  body?: unknown,
  init?: ApiRequestOptions
): Promise<T> {
  return apiRequest<T>(path, {
    ...init,
    method: 'PUT',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function apiPatch<T>(
  path: string,
  body?: unknown,
  init?: ApiRequestOptions
): Promise<T> {
  return apiRequest<T>(path, {
    ...init,
    method: 'PATCH',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function apiDelete<T>(path: string, init?: ApiRequestOptions): Promise<T> {
  return apiRequest<T>(path, { ...init, method: 'DELETE' });
}

export interface PagedApiResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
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

import createClient from 'openapi-fetch';
import { env } from '@/lib/env';
import { branchStore, sessionStore, type StoredSession } from '@/lib/auth/session';
import type { paths } from './schema';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    return Object.fromEntries(
      (this.details as { path?: string; message?: string }[])
        .filter((d) => d.path)
        .map((d) => [String(d.path).replace(/^(body|query|params)\./, ''), String(d.message ?? '')]),
    );
  }
}

export const AUTH_EXPIRED_EVENT = 'dsm:auth-expired';

const BRANCHLESS_PREFIXES = ['/auth/', '/admin/', '/health', '/branch/reports/', '/branch/discount-requests'];
const OVERVIEW_PATHS = [
  '/branch/dashboard',
  '/branch/dashboard/booked-today',
  '/branch/dashboard/daily-revenue',
  '/branch/dashboard/top-products',
  '/branch/inventory/expiry-alerts',
  '/branch/sales',
  '/branch/sales/batches',
  '/branch/sales/cities',
  '/branch/sales/delivery-slips',
  '/branch/stock-requests',
  '/branch/incoming-stock',
  '/branch/inventory/write-offs',
  '/branch/staff',
  '/branch/returns',
  '/branch/replacements',
  '/branch/stock-holds',
  '/branch/stock-holds/open-count',
];
const OVERVIEW_PREFIXES = [
  '/branch/returns/',
  '/branch/replacements/',
  '/branch/trace/',
  '/branch/stock-holds/',
];

const COOKIE_ROUTES = ['/auth/login', '/auth/refresh', '/auth/logout'];
const TRANSPORT_HEADER = 'X-Auth-Transport';
const REFRESH_LOCK = 'dsm-auth-refresh';
const RENEW_BEFORE_SECONDS = 30;
const RETRY_AFTER_MS = 1500;

let refreshing: Promise<StoredSession | null> | null = null;

function cookieRequest(path: string) {
  return fetch(`${env.VITE_API_BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', [TRANSPORT_HEADER]: 'cookie' },
    body: '{}',
  });
}

async function renew(): Promise<StoredSession | null> {
  try {
    let res = await cookieRequest('/auth/refresh');
    if (res.status === 401 && !('locks' in navigator)) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
      res = await cookieRequest('/auth/refresh');
    }
    if (!res.ok) return null;
    const body = (await res.json()) as { data: StoredSession };
    const next = { accessToken: body.data.accessToken, expiresAt: body.data.expiresAt };
    sessionStore.set(next);
    return next;
  } catch {
    return null;
  }
}

function refreshSession(): Promise<StoredSession | null> {
  if (!sessionStore.hasSession()) return Promise.resolve(null);
  const pending =
    refreshing ??
    (async () => {
      try {
        return 'locks' in navigator
          ? await navigator.locks.request(REFRESH_LOCK, () => renew())
          : await renew();
      } finally {
        refreshing = null;
      }
    })();
  refreshing = pending;
  return pending;
}

export async function endServerSession() {
  await cookieRequest('/auth/logout').catch(() => undefined);
}

async function currentAccessToken() {
  const session = sessionStore.get();
  if (
    session &&
    (session.expiresAt === null || session.expiresAt - RENEW_BEFORE_SECONDS > Date.now() / 1000)
  ) {
    return session.accessToken;
  }
  return (await refreshSession())?.accessToken;
}

function apiPath(url: URL) {
  return url.pathname.replace(new URL(env.VITE_API_BASE_URL, window.location.origin).pathname, '');
}

const BOOKING_PATHS = [
  /^\/branch\/appointments(\/(?!(other-branches|booking-branches|booking-doctors|entry-names)$).*)?$/,
  /^\/branch\/(consultations|prescriptions|prescription-catalog|patients)(\/.*)?$/,
  /^\/branch\/doctors\/(options|[^/]+\/slots)$/,
  /^\/branch\/account-sheets\/options$/,
  /^\/branch\/sales\/([0-9a-f-]{36}(\/.*)?|doctors|online-catalog)$/,
  /^\/branch\/(products|categories)(\/.*)?$/,
  /^\/branch\/inventory\/(stock|items)(\/.*)?$/,
];

function withBookingBranch(href: string, branchId: string): string {
  const url = new URL(href, window.location.origin);
  const path = apiPath(url);
  if (url.searchParams.has('branchId') || !BOOKING_PATHS.some((p) => p.test(path))) return href;
  url.searchParams.set('branchId', branchId);
  return url.toString();
}

function withBranch(href: string): string {
  const booking = branchStore.bookingBranch();
  if (booking) return withBookingBranch(href, booking);
  const otherBranch = branchStore.otherBranchView();
  if (otherBranch) {
    const url = new URL(href, window.location.origin);
    if (
      !/^\/branch\/((appointments|sales)\/|replacements$)/.test(apiPath(url)) ||
      url.searchParams.has('branchId')
    )
      return href;
    url.searchParams.set('branchId', otherBranch);
    return url.toString();
  }
  const branchId = branchStore.queryValue();
  if (!branchId) return href;
  const url = new URL(href, window.location.origin);
  const path = apiPath(url);
  if (BRANCHLESS_PREFIXES.some((p) => path.startsWith(p)) || url.searchParams.has('branchId')) return href;
  if (
    branchStore.inWarehouse() &&
    (OVERVIEW_PATHS.includes(path) ||
      (url.searchParams.size === 0 &&
        OVERVIEW_PREFIXES.some((p) => path.startsWith(p) && !path.includes('/sale/'))))
  )
    return href;
  url.searchParams.set('branchId', branchId);
  return url.toString();
}

export async function authFetch(input: Request): Promise<Response> {
  const url = withBranch(input.url);
  const cookieRoute = COOKIE_ROUTES.includes(apiPath(new URL(url, window.location.origin)));
  const body = input.method === 'GET' || input.method === 'HEAD' ? undefined : await input.arrayBuffer();
  const send = (token: string | undefined) => {
    const headers = new Headers(input.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (cookieRoute) headers.set(TRANSPORT_HEADER, 'cookie');
    return fetch(url, {
      method: input.method,
      headers,
      body,
      signal: input.signal,
      credentials: cookieRoute ? 'include' : input.credentials,
      cache: input.cache,
    });
  };
  if (cookieRoute) return send(undefined);
  const hadSession = sessionStore.hasSession();
  const response = await send(await currentAccessToken());
  if (response.status !== 401 || !hadSession) return response;
  const renewed = await refreshSession();
  if (!renewed) {
    sessionStore.clear();
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    return response;
  }
  return send(renewed.accessToken);
}

export const api = createClient<paths>({ baseUrl: env.VITE_API_BASE_URL, fetch: authFetch });

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

export async function unwrap<T>(promise: Promise<FetchResult<T>>): Promise<NonNullable<T>> {
  const { data, error, response } = await promise;
  if (error !== undefined || !response.ok) {
    const body = (error ?? {}) as { error?: { code?: string; message?: string; details?: unknown } };
    throw new ApiError(
      response.status,
      body.error?.code ?? 'UNKNOWN',
      body.error?.message ?? response.statusText ?? 'Request failed',
      body.error?.details,
    );
  }
  return data as NonNullable<T>;
}

export async function fetchFile(path: string, query: Record<string, string | undefined>) {
  const url = new URL(`${env.VITE_API_BASE_URL}${path}`, window.location.origin);
  for (const [key, value] of Object.entries(query)) if (value) url.searchParams.set(key, value);
  const response = await authFetch(new Request(url));
  if (!response.ok) throw new ApiError(response.status, 'DOWNLOAD_FAILED', 'Download failed');
  return response.blob();
}

export function jsonFormData(data: unknown, files: Record<string, File[] | File | null | undefined> = {}) {
  const form = new FormData();
  form.append('data', JSON.stringify(data));
  for (const [field, value] of Object.entries(files)) {
    if (!value) continue;
    for (const file of Array.isArray(value) ? value : [value]) form.append(field, file);
  }
  return form;
}

export async function uploadForm<T>(
  path: string,
  form: FormData,
  method: 'POST' | 'PATCH' = 'POST',
  headers: Record<string, string> = {},
): Promise<T> {
  const response = await authFetch(
    new Request(`${env.VITE_API_BASE_URL}${path}`, { method, body: form, headers }),
  );
  const body = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: { code?: string; message?: string; details?: unknown };
  };
  if (!response.ok) {
    throw new ApiError(
      response.status,
      body.error?.code ?? 'UNKNOWN',
      body.error?.message ?? 'Upload failed',
      body.error?.details,
    );
  }
  return body.data as T;
}

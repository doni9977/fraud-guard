import { ACCOUNT_KEY, accountStore, authStore, endSession, startSession } from '../lib/auth';
import { clearSessionMessages } from '../lib/session';
import { getSessionId } from '../lib/sessionId';
import { reloadAllStores } from '../lib/storage';
import type { SignedIn } from './types';

export type ApiErrorKind = 'rate_limited' | 'timeout' | 'network' | 'server' | 'bad_request';

interface ApiErrorDetails {
  status?: number;
  /** Machine-readable reason from the backend, for example "email_taken". */
  code?: string;
  /** Seconds until the next attempt is allowed (429). */
  retryAfter?: number;
}

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly code?: string;
  readonly retryAfter?: number;

  constructor(kind: ApiErrorKind, { status, code, retryAfter }: ApiErrorDetails = {}) {
    super(`API error: ${[kind, status, code].filter(Boolean).join(' ')}`);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? '';
export const REQUEST_TIMEOUT_MS = 10_000;

const AUTH_PATH = '/api/v1/auth/';
/** The access token is replaced a little earlier, so that it does not expire on the way to the server. */
const EXPIRY_MARGIN_MS = 30_000;

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** Only in memory: a script injected into the page finds nothing in localStorage. */
let access: { token: string; expiresAt: number } | null = null;
let refreshing: Promise<void> | null = null;

async function toApiError(response: Response): Promise<ApiError> {
  const { status } = response;
  const kind = status === 429 ? 'rate_limited' : status >= 500 ? 'server' : 'bad_request';
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  return new ApiError(kind, {
    status,
    code: body?.error,
    retryAfter: Number(response.headers.get('Retry-After')) || undefined,
  });
}

async function send<TResponse>(method: Method, path: string, body?: unknown): Promise<TResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        'X-Session-ID': getSessionId(),
        ...(access ? { Authorization: `Bearer ${access.token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      // The cookie with the refresh token is needed only here.
      credentials: path.startsWith(AUTH_PATH) ? 'include' : 'same-origin',
      signal: controller.signal,
    });
    if (!response.ok) throw await toApiError(response);
    return (await response.json()) as TResponse;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') throw new ApiError('timeout');
    throw new ApiError('network');
  } finally {
    clearTimeout(timer);
  }
}

function accept({ access_token: token, expires_in: seconds, user }: SignedIn) {
  access = { token, expiresAt: Date.now() + seconds * 1000 };
  startSession(user);
}

/** Forgets the account in this browser. */
export function dropSession(expired = false) {
  access = null;
  endSession(expired);
}

/** Gets a new access token with the session cookie. Parallel requests wait for the same answer. */
function refresh(): Promise<void> {
  refreshing ??= send<SignedIn>('POST', `${AUTH_PATH}refresh`)
    .then(accept)
    .catch((error: ApiError) => {
      if (error.status === 401) dropSession(true);
      else if (!authStore.get().user) authStore.set({ status: 'offline', user: null });
      throw error;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function request<TResponse>(
  method: Method,
  path: string,
  body?: unknown,
): Promise<TResponse> {
  const usable = access && access.expiresAt - Date.now() > EXPIRY_MARGIN_MS;
  if (accountStore.get() && !usable) await refresh();
  try {
    return await send<TResponse>(method, path, body);
  } catch (error) {
    if (!access || !(error instanceof ApiError) || error.status !== 401) throw error;
    // The server no longer accepts this token, for example after a restart with another secret.
    await refresh();
    return send<TResponse>(method, path, body);
  }
}

/** Signs in with an answer of the backend that opens a session. */
export async function openSession(path: 'login' | 'register', body: unknown) {
  accept(await send<SignedIn>('POST', `${AUTH_PATH}${path}`, body));
}

export async function closeSession() {
  await refreshing?.catch(() => undefined);
  await send('POST', `${AUTH_PATH}logout`);
  dropSession();
}

/** Continues the session after the page was opened. Guests need no request for this. */
export async function restoreSession() {
  if (accountStore.get() && !access) await refresh().catch(() => undefined);
}

/** Signs this tab in or out together with the other tabs of the browser. */
export function followOtherTabs() {
  window.addEventListener('storage', (event) => {
    if (event.key !== ACCOUNT_KEY && event.key !== null) return;
    access = null;
    reloadAllStores();
    if (!accountStore.get()) clearSessionMessages();
    void restoreSession();
  });
}

export const getJson = <TResponse>(path: string) => request<TResponse>('GET', path);
export const deleteJson = <TResponse>(path: string) => request<TResponse>('DELETE', path);
export const postJson = <TBody, TResponse>(path: string, body: TBody) =>
  request<TResponse>('POST', path, body);
export const patchJson = <TBody, TResponse>(path: string, body: TBody) =>
  request<TResponse>('PATCH', path, body);
/** For the sign-in endpoints that work without an account. */
export const postPublic = <TBody, TResponse>(path: string, body: TBody) =>
  send<TResponse>('POST', path, body);

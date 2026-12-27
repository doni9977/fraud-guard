import { getSessionId } from '../lib/sessionId';

export type ApiErrorKind = 'rate_limited' | 'timeout' | 'network' | 'server' | 'bad_request';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;

  constructor(kind: ApiErrorKind, status?: number) {
    super(`API error: ${kind}${status ? ` (${status})` : ''}`);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

export const API_BASE_URL: string = import.meta.env.VITE_API_URL ?? '';
export const REQUEST_TIMEOUT_MS = 10_000;

async function request<TResponse>(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<TResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        'X-Session-ID': getSessionId(),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError('timeout');
    }
    throw new ApiError('network');
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 429) throw new ApiError('rate_limited', 429);
  if (response.status >= 500) throw new ApiError('server', response.status);
  if (!response.ok) throw new ApiError('bad_request', response.status);

  return (await response.json()) as TResponse;
}

export const getJson = <TResponse>(path: string) => request<TResponse>('GET', path);
export const deleteJson = <TResponse>(path: string) => request<TResponse>('DELETE', path);
export const postJson = <TBody, TResponse>(path: string, body: TBody) =>
  request<TResponse>('POST', path, body);

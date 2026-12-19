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

export async function postJson<TBody, TResponse>(
  path: string,
  body: TBody,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<TResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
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

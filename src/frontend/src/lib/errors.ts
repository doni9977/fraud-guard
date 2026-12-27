import type { TFunction } from 'i18next';
import { ApiError } from '../api/client';

/** Explains a failed request in the language of the interface. */
export function errorText(t: TFunction, error: unknown): string {
  if (!(error instanceof ApiError)) return t('errors.server');
  if (error.kind === 'rate_limited') {
    return t('errors.rate_limited', { count: Math.ceil((error.retryAfter ?? 60) / 60) });
  }
  return t([`errors.code.${error.code}`, `errors.${error.kind}`]);
}

import type { Analysis, Classification } from '../api/types';

export function percent(value: number): number {
  return Math.round(value * 100);
}

/**
 * Risk of fraud in percent. The API returns the confidence in the class, so "safe" with 95 % confidence is a
 * risk of 5 %. The interface shows the risk: "95 %" next to a harmless message is misleading.
 */
export function riskPercent(analysis: Pick<Analysis, 'classification' | 'confidence'>): number {
  const value = analysis.classification === 'safe' ? 1 - analysis.confidence : analysis.confidence;
  return Math.min(100, Math.max(0, percent(value)));
}

/** Chromium has no Kazakh formats and writes "12,345.6" and "2026 M12 27". */
const KAZAKH = 'kk';
const KAZAKH_MONTHS = [
  'қаңтар',
  'ақпан',
  'наурыз',
  'сәуір',
  'мамыр',
  'маусым',
  'шілде',
  'тамыз',
  'қыркүйек',
  'қазан',
  'қараша',
  'желтоқсан',
];

export function formatNumber(
  value: number,
  locale: string,
  options?: Intl.NumberFormatOptions,
): string {
  // Numbers look the same in Kazakh and in Russian.
  return value.toLocaleString(locale === KAZAKH ? 'ru' : locale, options);
}

/** A share between 0 and 1 as a percentage with one decimal; a dash while there is nothing to count. */
export function formatShare(value: number | null, locale: string): string {
  return value === null
    ? '—'
    : formatNumber(value, locale, { style: 'percent', maximumFractionDigits: 1 });
}

/** short: Dec 27, medium: Dec 27, 2026, long: December 27, 2026. */
export function formatDay(date: Date, locale: string, style: 'short' | 'medium' | 'long'): string {
  if (locale === KAZAKH) {
    const month = KAZAKH_MONTHS[date.getMonth()]!;
    const day = `${date.getDate()} ${style === 'long' ? month : `${month.slice(0, 3)}.`}`;
    return style === 'short' ? day : `${date.getFullYear()} ж. ${day}`;
  }
  return date.toLocaleDateString(locale, {
    year: style === 'short' ? undefined : 'numeric',
    month: style === 'long' ? 'long' : 'short',
    day: 'numeric',
  });
}

export function formatDate(iso: string, locale: string): string {
  return formatDay(new Date(iso), locale, 'medium');
}

export function formatTime(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

export function localDateKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Date and time in one line. */
export function formatMoment(iso: string, locale: string): string {
  return `${formatDate(iso, locale)} · ${formatTime(iso, locale)}`;
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export const CLASSIFICATIONS: Classification[] = ['safe', 'suspicious', 'fraudulent'];

import { describe, expect, it } from 'vitest';
import { formatDate, formatDay, formatNumber, formatShare, riskPercent } from './format';

describe('formats of the interface languages', () => {
  const date = new Date(2026, 11, 7, 18, 5);

  it.each([
    ['en', 'Dec 7', 'December 7, 2026', '12,345.6', '56.9%'],
    ['ru', '7 дек.', '7 декабря 2026 г.', '12 345,6', '56,9 %'],
    ['kk', '7 жел.', '2026 ж. 7 желтоқсан', '12 345,6', '56,9 %'],
  ])('%s', (locale, short, long, number, share) => {
    const plain = (text: string) => text.replace(/[\u00A0\u202F]/g, ' ');
    expect(plain(formatDay(date, locale, 'short'))).toBe(short);
    expect(plain(formatDay(date, locale, 'long'))).toBe(long);
    expect(plain(formatNumber(12345.6, locale))).toBe(number);
    expect(plain(formatShare(0.569, locale))).toBe(share);
  });

  it('writes the year in a medium date', () => {
    expect(formatDate(date.toISOString(), 'en')).toBe('Dec 7, 2026');
    expect(formatDate(date.toISOString(), 'kk')).toBe('2026 ж. 7 жел.');
  });
});

describe('riskPercent', () => {
  it('is the confidence, or the rest of it for a safe message', () => {
    expect(riskPercent({ classification: 'fraudulent', confidence: 0.99 })).toBe(99);
    expect(riskPercent({ classification: 'safe', confidence: 0.95 })).toBe(5);
  });
});

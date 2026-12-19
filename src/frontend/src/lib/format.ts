import type { Analysis, Classification } from '../api/types';

export function percent(value: number): number {
  return Math.round(value * 100);
}

export function riskPosition(analysis: Pick<Analysis, 'classification' | 'confidence'>): number {
  const value = analysis.classification === 'safe' ? 1 - analysis.confidence : analysis.confidence;
  return Math.min(100, Math.max(0, percent(value)));
}

export function formatDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatTime(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

export function localDateKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const CLASSIFICATIONS: Classification[] = ['safe', 'suspicious', 'fraudulent'];

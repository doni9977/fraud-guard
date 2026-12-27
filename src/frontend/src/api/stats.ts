import { getJson } from './client';
import type { AdminStats, Report, Stats } from './types';

export const PERIODS = [7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];

/** Days are counted in the time zone of the viewer. */
const query = (days: Period) => `days=${days}&tz_offset=${-new Date().getTimezoneOffset()}`;

export function getStats(days: Period): Promise<Stats> {
  return getJson(`/api/v1/stats?${query(days)}`);
}

export function getAdminStats(days: Period): Promise<AdminStats> {
  return getJson(`/api/v1/admin/stats?${query(days)}`);
}

export function listReports(
  limit: number,
  offset: number,
): Promise<{ items: Report[]; total: number }> {
  return getJson(`/api/v1/admin/feedback?limit=${limit}&offset=${offset}`);
}

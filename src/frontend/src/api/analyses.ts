import { deleteJson, getJson } from './client';
import type { AnalysisFilter, StoredAnalysis } from './types';

/** The most that the backend returns at once. */
const MAX_LIMIT = 100;

export function listAnalyses(
  limit: number,
  offset = 0,
  filter: AnalysisFilter = {},
): Promise<{ items: StoredAnalysis[]; total: number }> {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  for (const [name, value] of Object.entries(filter)) if (value) params.set(name, value);
  return getJson(`/api/v1/analyses?${params}`);
}

/** Loads all analyses that match. */
export async function listAllAnalyses(filter: AnalysisFilter): Promise<StoredAnalysis[]> {
  // A message that arrives in the meantime moves the pages, so the same analysis may come twice.
  const found = new Map<string, StoredAnalysis>();
  for (let offset = 0; ; offset += MAX_LIMIT) {
    const { items, total } = await listAnalyses(MAX_LIMIT, offset, filter);
    items.forEach((item) => found.set(item.id, item));
    if (offset + MAX_LIMIT >= total) return [...found.values()];
  }
}

export function getAnalysis(id: string): Promise<StoredAnalysis> {
  return getJson(`/api/v1/analyses/${encodeURIComponent(id)}`);
}

export function deleteAnalysis(id: string): Promise<{ deleted: number }> {
  return deleteJson(`/api/v1/analyses/${encodeURIComponent(id)}`);
}

export function deleteAnalyses(): Promise<{ deleted: number }> {
  return deleteJson('/api/v1/analyses');
}

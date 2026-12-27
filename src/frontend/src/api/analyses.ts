import { deleteJson, getJson } from './client';
import type { StoredAnalysis } from './types';

export function listAnalyses(limit: number): Promise<{ items: StoredAnalysis[]; total: number }> {
  return getJson(`/api/v1/analyses?limit=${limit}`);
}

export function deleteAnalyses(): Promise<{ deleted: number }> {
  return deleteJson('/api/v1/analyses');
}

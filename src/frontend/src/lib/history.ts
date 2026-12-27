import type {
  Analysis,
  Classification,
  MessageLanguage,
  MessageSource,
  StoredAnalysis,
} from '../api/types';
import { createPersistentStore, useStore } from './storage';

export const HISTORY_LIMIT = 50;
export const PREVIEW_LENGTH = 60;
const STORAGE_KEY = 'fraudguard.history.v1';

export interface HistoryEntry {
  id: string;
  createdAt: string;
  preview: string;
  classification: Classification;
  confidence: number;
  source: MessageSource;
  language?: MessageLanguage;
  analysis: Analysis;
}

const validate = (value: unknown): HistoryEntry[] =>
  Array.isArray(value) ? (value as HistoryEntry[]).slice(0, HISTORY_LIMIT) : [];

export const historyStore = createPersistentStore<HistoryEntry[]>(STORAGE_KEY, [], validate);

export function useHistory(): HistoryEntry[] {
  return useStore(historyStore);
}

export function makePreview(message: string): string {
  const single = message.replace(/\s+/g, ' ').trim();
  return single.length > PREVIEW_LENGTH ? `${single.slice(0, PREVIEW_LENGTH)}…` : single;
}

export function loadHistory(): HistoryEntry[] {
  historyStore.reload();
  return historyStore.get();
}

export function addToHistory(entry: HistoryEntry): HistoryEntry[] {
  historyStore.set((prev) =>
    [entry, ...prev.filter((e) => e.id !== entry.id)].slice(0, HISTORY_LIMIT),
  );
  return historyStore.get();
}

export function toHistoryEntry(item: StoredAnalysis): HistoryEntry {
  const { created_at: createdAt, preview, language, ...analysis } = item;
  return {
    id: item.id,
    createdAt,
    preview,
    classification: item.classification,
    confidence: item.confidence,
    source: item.source,
    language: language ?? 'auto',
    analysis,
  };
}

/**
 * Adds the analyses stored on the server and returns the new ones. For known ones the local copy is kept: its
 * preview is not masked. Local entries made before `completeUntil` that the server did not return are removed:
 * they were deleted on another device.
 */
export function mergeServerHistory(items: StoredAnalysis[], completeUntil = 0): StoredAnalysis[] {
  const local = historyStore.get();
  const known = new Set(local.map((e) => e.id));
  const onServer = new Set(items.map((item) => item.id));
  const added = items.filter((item) => !known.has(item.id));
  const kept = local.filter((e) => onServer.has(e.id) || Date.parse(e.createdAt) >= completeUntil);
  if (added.length > 0 || kept.length < local.length) {
    historyStore.set(
      [...kept, ...added.map(toHistoryEntry)]
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .slice(0, HISTORY_LIMIT),
    );
  }
  return added;
}

export function clearHistory() {
  historyStore.reset();
}

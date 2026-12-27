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

/** Adds the analyses stored on the server. For known ones the local copy is kept: its preview is not masked. */
export function mergeServerHistory(items: StoredAnalysis[]) {
  historyStore.set((prev) => {
    const known = new Set(prev.map((e) => e.id));
    const added = items
      .filter((item) => !known.has(item.id))
      .map((item): HistoryEntry => {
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
      });
    if (added.length === 0) return prev;
    return [...prev, ...added]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, HISTORY_LIMIT);
  });
}

export function clearHistory() {
  historyStore.reset();
}

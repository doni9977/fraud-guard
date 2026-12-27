import { beforeEach, describe, expect, it } from 'vitest';
import type { Analysis } from '../api/types';
import {
  addToHistory,
  HISTORY_LIMIT,
  loadHistory,
  makePreview,
  PREVIEW_LENGTH,
  type HistoryEntry,
} from './history';

const analysis = (id: string): Analysis => ({
  id,
  classification: 'safe',
  confidence: 0.9,
  risk_level: 'low',
  indicators: [],
  warning: { show: false, title: '', text: '' },
  source: 'web',
  model_version: 'test',
  processing_time_ms: 1,
});

const entry = (id: string): HistoryEntry => ({
  id,
  createdAt: new Date().toISOString(),
  preview: 'preview',
  classification: 'safe',
  confidence: 0.9,
  source: 'web',
  analysis: analysis(id),
});

describe('history (FR-04, NFR-06)', () => {
  beforeEach(() => localStorage.clear());

  it('keeps at most 50 analyses, newest first', () => {
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) addToHistory(entry(`id-${i}`));
    const stored = loadHistory();
    expect(stored).toHaveLength(HISTORY_LIMIT);
    expect(stored[0].id).toBe(`id-${HISTORY_LIMIT + 4}`);
  });

  it('does not duplicate an entry with the same id', () => {
    addToHistory(entry('same'));
    addToHistory(entry('same'));
    expect(loadHistory()).toHaveLength(1);
  });

  it('stores only a truncated preview, never the full message', () => {
    const long = 'word '.repeat(100);
    const preview = makePreview(long);
    expect(preview.length).toBeLessThanOrEqual(PREVIEW_LENGTH + 1);
    expect(preview.endsWith('…')).toBe(true);
  });

  it('collapses whitespace in the preview', () => {
    expect(makePreview('  hello \n\n  world  ')).toBe('hello world');
  });

  it('returns an empty list when stored data is corrupt', () => {
    localStorage.setItem('fraudguard.history.v1', '{not json');
    expect(loadHistory()).toEqual([]);
  });
});

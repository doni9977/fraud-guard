import { useEffect, useState } from 'react';
import { listAllAnalyses, listAnalyses } from '../api/analyses';
import type { AnalysisFilter, Classification, MessageSource, StoredAnalysis } from '../api/types';
import { USE_MOCK } from '../config';
import { useAuth } from '../lib/auth';
import { localDateKey } from '../lib/format';
import { toHistoryEntry, useHistory, type HistoryEntry } from '../lib/history';
import { useAccountQuery } from './useAccountQuery';

export const PAGE_SIZE = 10;
const TYPING_MS = 300;

export interface HistoryFilters {
  query: string;
  classification: Classification | '';
  source: MessageSource | '';
  /** YYYY-MM-DD in the time zone of the user. */
  date: string;
}

export interface HistoryPageData {
  /** The entries of the page, undefined while they are loading. */
  entries?: HistoryEntry[];
  /** All entries that match the filters. */
  total: number;
  error?: Error | null;
  /** Everything that matches the filters, for the export. */
  loadAll: () => Promise<HistoryEntry[]>;
}

function toApiFilter({ query, classification, source, date }: HistoryFilters): AnalysisFilter {
  const [year, month, day] = date.split('-').map(Number);
  const midnight = (shift: number) => new Date(year!, month! - 1, day! + shift).toISOString();
  return {
    q: query.trim(),
    classification,
    source,
    ...(date && { from: midnight(0), to: midnight(1) }),
  };
}

function matches(entry: HistoryEntry, { query, classification, source, date }: HistoryFilters) {
  return (
    entry.preview.toLowerCase().includes(query.trim().toLowerCase()) &&
    (!classification || entry.classification === classification) &&
    (!source || entry.source === source) &&
    (!date || localDateKey(entry.createdAt) === date)
  );
}

/** The value after the user stopped typing, so that not every letter becomes a request. */
function useSettled(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), TYPING_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

/**
 * One page of the history. An account may have thousands of analyses, so the server finds them. A guest sees the
 * history of this browser, and so does an account while the server is not available.
 */
export function useHistoryPage(filters: HistoryFilters, page: number): HistoryPageData {
  const history = useHistory();
  const { user } = useAuth();
  const onServer = user !== null && !USE_MOCK;
  const filter = toApiFilter({ ...filters, query: useSettled(filters.query) });
  const { data, error } = useAccountQuery(
    ['history', filter, page],
    () => listAnalyses(PAGE_SIZE, page * PAGE_SIZE, filter),
    onServer,
  );

  if (!onServer) {
    const found = history.filter((entry) => matches(entry, filters));
    return {
      entries: found.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
      total: found.length,
      loadAll: () => Promise.resolve(found),
    };
  }
  // The preview of a message that was checked in this browser is not masked.
  const toEntry = (item: StoredAnalysis) =>
    history.find((entry) => entry.id === item.id) ?? toHistoryEntry(item);
  return {
    entries: data?.items.map(toEntry),
    total: data?.total ?? 0,
    error,
    loadAll: async () => (await listAllAnalyses(filter)).map(toEntry),
  };
}

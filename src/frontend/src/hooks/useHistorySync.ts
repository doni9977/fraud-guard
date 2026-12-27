import { useEffect } from 'react';
import { listAnalyses } from '../api/analyses';
import { USE_MOCK } from '../config';
import { HISTORY_LIMIT, mergeServerHistory } from '../lib/history';

/** Loads the server history of this browser once. Without a connection the local copy stays in use. */
export function useHistorySync() {
  useEffect(() => {
    if (USE_MOCK) return;
    let active = true;
    listAnalyses(HISTORY_LIMIT)
      .then(({ items }) => {
        if (active) mergeServerHistory(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
}

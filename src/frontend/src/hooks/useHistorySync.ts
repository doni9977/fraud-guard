import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { listAnalyses } from '../api/analyses';
import { USE_MOCK } from '../config';
import { authStore, syncedStore, useAuth } from '../lib/auth';
import { HISTORY_LIMIT, historyStore, mergeServerHistory } from '../lib/history';
import { notifyHighRisk } from '../lib/notifications';
import { useSettings } from '../lib/settings';

const INTERVAL_MS = 30_000;

/**
 * Loads the server history of the account or of this browser. Without a connection the local copy stays in use.
 * An account is asked again from time to time, because its connected sources submit messages by themselves.
 */
export function useHistorySync() {
  const { t } = useTranslation();
  const { status, user } = useAuth();
  const { browserNotifications } = useSettings();
  const userId = user?.id;
  const queryClient = useQueryClient();

  useQuery({
    queryKey: ['history', userId],
    queryFn: async () => {
      const startedAt = Date.now();
      const { items } = await listAnalyses(HISTORY_LIMIT);
      if (authStore.get().user?.id !== userId) return null; // signed in or out in the meantime
      const before = historyStore.get();
      const added = mergeServerHistory(items, userId ? startedAt : 0);
      if (userId) {
        // The first synchronization brings old messages, there is nothing to warn about.
        if (syncedStore.get() === userId) {
          // The open page shows the new messages without a reload.
          if (historyStore.get() !== before)
            void queryClient.invalidateQueries({ queryKey: ['account', userId] });
          added
            .filter((item) => item.source !== 'web' && item.classification === 'fraudulent')
            .reverse()
            .forEach((item) => notifyHighRisk(item, t, item.created_at));
        }
        syncedStore.set(userId);
      }
      return null;
    },
    enabled: !USE_MOCK && (status === 'guest' || status === 'signedIn'),
    refetchInterval: userId ? INTERVAL_MS : false,
    refetchIntervalInBackground: browserNotifications,
  });
}

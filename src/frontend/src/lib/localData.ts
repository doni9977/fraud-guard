import { clearHistory, historyStore } from './history';
import { clearNotifications, notificationsStore } from './notifications';
import { clearSessionMessages } from './session';

/** Removes the local copies of one analysis that was deleted on the server. */
export function forgetAnalysis(id: string) {
  historyStore.set((prev) => prev.filter((entry) => entry.id !== id));
  notificationsStore.set((prev) => prev.filter((n) => n.analysisId !== id));
}

/** Removes the local copies of all analyses. */
export function forgetAllAnalyses() {
  clearHistory();
  clearNotifications();
  clearSessionMessages();
}

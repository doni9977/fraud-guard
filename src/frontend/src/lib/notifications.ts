import type { TFunction } from 'i18next';
import type { Analysis, Classification, MessageSource } from '../api/types';
import { settingsStore } from './settings';
import { createPersistentStore, useStore } from './storage';

const LIMIT = 20;

export interface AppNotification {
  id: string;
  analysisId: string;
  classification: Classification;
  source: MessageSource;
  confidence: number;
  createdAt: string;
  read: boolean;
}

export const notificationsStore = createPersistentStore<AppNotification[]>(
  'fraudguard.notifications.v1',
  [],
  (value) => (Array.isArray(value) ? (value as AppNotification[]).slice(0, LIMIT) : []),
);

export function useNotifications(): AppNotification[] {
  return useStore(notificationsStore);
}

/** Warns about a high-risk message in the web app and, if the user allowed it, with the browser (FR-12). */
export function notifyHighRisk(
  { id, classification, source, confidence }: Analysis,
  t: TFunction,
  createdAt = new Date().toISOString(),
) {
  const settings = settingsStore.get();
  if (settings.highRiskWarnings) {
    const notification: AppNotification = {
      id: crypto.randomUUID(),
      analysisId: id,
      classification,
      source,
      confidence,
      createdAt,
      read: false,
    };
    notificationsStore.set((prev) => [notification, ...prev].slice(0, LIMIT));
  }
  if (
    settings.browserNotifications &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    // The tag makes a new notification replace the previous one instead of filling the screen.
    new Notification(t('notifications.browserTitle'), {
      body: t('notifications.browserBody'),
      tag: 'fraudguard',
    });
  }
}

export function markNotificationRead(id: string) {
  notificationsStore.set((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
}

export function markAllNotificationsRead() {
  notificationsStore.set((prev) => prev.map((n) => ({ ...n, read: true })));
}

export function clearNotifications() {
  notificationsStore.reset();
}

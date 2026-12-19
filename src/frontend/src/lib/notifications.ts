import type { Classification, MessageSource } from '../api/types';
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

export function addNotification(notification: Omit<AppNotification, 'id' | 'read' | 'createdAt'>) {
  notificationsStore.set((prev) =>
    [
      {
        ...notification,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        read: false,
      },
      ...prev,
    ].slice(0, LIMIT),
  );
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

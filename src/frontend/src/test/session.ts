import type { User } from '../api/types';
import { accountStore, authStore } from '../lib/auth';
import type { HistoryEntry } from '../lib/history';
import { mockState } from '../mocks/account';

/** Prepares an account on the mock server and a browser that has its session, as after a page reload. */
export function signInAs(user: Partial<User> = {}, { signedIn = true } = {}): User {
  const account: User = {
    id: 'user-1',
    email: 'user@example.com',
    name: '',
    role: 'user',
    created_at: '2026-12-01T10:00:00Z',
    ...user,
  };
  mockState.set({ user: account, signedIn, connections: [] });
  if (signedIn) {
    accountStore.set(account.id);
    authStore.reload();
  }
  return account;
}

export function historyEntry(id: string, overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    id,
    createdAt: new Date().toISOString(),
    preview: `Preview ${id}`,
    classification: 'safe',
    confidence: 0.9,
    source: 'web',
    language: 'en',
    analysis: {
      id,
      classification: 'safe',
      confidence: 0.9,
      risk_level: 'low',
      indicators: [],
      warning: { show: false, title: '', text: '' },
      source: 'web',
      model_version: 'test',
      processing_time_ms: 100,
    },
    ...overrides,
  };
}

import type { User } from '../api/types';
import { forgetAllAnalyses } from './localData';
import { resetSessionId } from './sessionId';
import { createPersistentStore, createStore, useStore } from './storage';

/**
 * offline: the browser has a session, but the server could not be asked who it belongs to.
 * expired: the user did not sign out, the session ended by itself.
 */
export type AuthState =
  | { status: 'loading' | 'offline'; user: null }
  | { status: 'guest'; user: null; expired?: boolean }
  | { status: 'signedIn'; user: User };

const GUEST = { status: 'guest', user: null } as const;
const LOADING = { status: 'loading', user: null } as const;

export const ACCOUNT_KEY = 'fraudguard.account.v1';

/**
 * Id of the account whose session cookie this browser has. JavaScript cannot read the cookie itself; without
 * this note every visit of a guest would start with a useless request.
 */
export const accountStore = createPersistentStore<string>(ACCOUNT_KEY, '', (value) =>
  typeof value === 'string' ? value : '',
);

/** Id of the account whose history is already in this browser. */
export const syncedStore = createPersistentStore<string>('fraudguard.synced.v1', '', (value) =>
  typeof value === 'string' ? value : '',
);

export const authStore = createStore<AuthState>(GUEST, () =>
  accountStore.get() ? LOADING : GUEST,
);

export function useAuth(): AuthState {
  return useStore(authStore);
}

export function startSession(user: User) {
  const previous = accountStore.get();
  if (previous && previous !== user.id) forgetAllAnalyses();
  accountStore.set(user.id);
  authStore.set({ status: 'signedIn', user });
}

/** The history of an account must not stay in a browser where nobody is signed in to it. */
export function endSession(expired = false) {
  forgetAllAnalyses();
  syncedStore.reset();
  resetSessionId();
  accountStore.reset(); // last: other tabs reload their data when this key changes
  authStore.set({ ...GUEST, expired });
}

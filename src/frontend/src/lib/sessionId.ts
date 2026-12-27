import { createPersistentStore } from './storage';

const UUID_RE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Random identifier of this browser. The backend uses it to return only the history of this browser. */
const sessionIdStore = createPersistentStore<string>('fraudguard.session.v1', '', (value) =>
  typeof value === 'string' && UUID_RE.test(value) ? value : '',
);

export function getSessionId(): string {
  if (!sessionIdStore.get()) sessionIdStore.set(crypto.randomUUID());
  return sessionIdStore.get();
}

export function resetSessionId() {
  sessionIdStore.reset();
}

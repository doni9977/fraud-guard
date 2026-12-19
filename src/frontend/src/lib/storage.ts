import { useSyncExternalStore } from 'react';

export interface Store<T> {
  get: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  reload: () => void;
  reset: () => void;
  subscribe: (listener: () => void) => () => void;
}

const registry: Store<unknown>[] = [];

export function createPersistentStore<T>(
  key: string,
  initial: T,
  validate: (value: unknown) => T = (value) => value as T,
): Store<T> {
  const listeners = new Set<() => void>();

  const read = (): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : validate(JSON.parse(raw));
    } catch {
      return initial;
    }
  };

  let state = read();
  const emit = () => listeners.forEach((listener) => listener());

  const persist = (value: string | null): boolean => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      return false;
    }
    return true;
  };

  const store: Store<T> = {
    get: () => state,
    set(next) {
      state = typeof next === 'function' ? (next as (prev: T) => T)(state) : next;
      persist(JSON.stringify(state));
      emit();
    },
    reload() {
      state = read();
      emit();
    },
    reset() {
      state = initial;
      persist(null);
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  registry.push(store as Store<unknown>);
  return store;
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export function resetAllStores() {
  registry.forEach((store) => store.reset());
}

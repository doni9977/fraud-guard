import { useSyncExternalStore } from 'react';

export interface Store<T> {
  get: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  reload: () => void;
  reset: () => void;
  subscribe: (listener: () => void) => () => void;
}

const registry: Store<unknown>[] = [];

/** A store in the memory of this tab. `load` and `save` connect it to a longer-lived storage. */
export function createStore<T>(
  initial: T,
  load: () => T = () => initial,
  save: (value: T | null) => void = () => undefined,
): Store<T> {
  const listeners = new Set<() => void>();
  let state = load();
  const change = (next: T) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  const store: Store<T> = {
    get: () => state,
    set(next) {
      const value = typeof next === 'function' ? (next as (prev: T) => T)(state) : next;
      save(value);
      change(value);
    },
    reload: () => change(load()),
    reset() {
      save(null);
      change(initial);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  registry.push(store as Store<unknown>);
  return store;
}

/** A store that survives a page reload. Without access to localStorage it works until the tab is closed. */
export function createPersistentStore<T>(
  key: string,
  initial: T,
  validate: (value: unknown) => T = (value) => value as T,
): Store<T> {
  const load = () => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? initial : validate(JSON.parse(raw));
    } catch {
      return initial;
    }
  };
  const save = (value: T | null) => {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // The browser blocks or has filled the storage: the value stays in memory.
    }
  };
  return createStore(initial, load, save);
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export function resetAllStores() {
  registry.forEach((store) => store.reset());
}

export function reloadAllStores() {
  registry.forEach((store) => store.reload());
}

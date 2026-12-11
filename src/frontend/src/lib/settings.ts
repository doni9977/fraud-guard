import { createPersistentStore, useStore } from './storage';

export type UiLanguage = 'en' | 'ru' | 'kk';
export const UI_LANGUAGES: UiLanguage[] = ['en', 'ru', 'kk'];

export interface Settings {
  uiLanguage: UiLanguage;
  profile: { name: string; email: string };
  highRiskWarnings: boolean;
  browserNotifications: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  uiLanguage: 'en',
  profile: { name: '', email: '' },
  highRiskWarnings: true,
  browserNotifications: false,
};

const validate = (value: unknown): Settings => {
  const v = (value ?? {}) as Partial<Settings>;
  return {
    ...DEFAULT_SETTINGS,
    ...v,
    uiLanguage: UI_LANGUAGES.includes(v.uiLanguage as UiLanguage)
      ? (v.uiLanguage as UiLanguage)
      : 'en',
    profile: { ...DEFAULT_SETTINGS.profile, ...(v.profile ?? {}) },
  };
};

export const settingsStore = createPersistentStore<Settings>(
  'fraudguard.settings.v1',
  DEFAULT_SETTINGS,
  validate,
);

export function useSettings(): Settings {
  return useStore(settingsStore);
}

export function updateSettings(patch: Partial<Settings>) {
  settingsStore.set((prev) => ({ ...prev, ...patch }));
}

export function initials(name: string, fallback: string): string {
  const source = name.trim() || fallback;
  const parts = source.split(/\s+/).filter(Boolean);
  return parts
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

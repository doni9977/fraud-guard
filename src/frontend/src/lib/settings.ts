import { createPersistentStore, useStore } from './storage';

export type UiLanguage = 'en' | 'ru' | 'kk';
export const UI_LANGUAGES: UiLanguage[] = ['en', 'ru', 'kk'];

export interface Settings {
  uiLanguage: UiLanguage;
  highRiskWarnings: boolean;
  browserNotifications: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  uiLanguage: 'en',
  highRiskWarnings: true,
  browserNotifications: false,
};

const validate = (value: unknown): Settings => {
  const v = (value ?? {}) as Partial<Settings>;
  return {
    uiLanguage: UI_LANGUAGES.includes(v.uiLanguage as UiLanguage)
      ? (v.uiLanguage as UiLanguage)
      : DEFAULT_SETTINGS.uiLanguage,
    highRiskWarnings: v.highRiskWarnings ?? DEFAULT_SETTINGS.highRiskWarnings,
    browserNotifications: v.browserNotifications ?? DEFAULT_SETTINGS.browserNotifications,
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

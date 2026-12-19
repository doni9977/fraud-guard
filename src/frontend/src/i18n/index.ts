import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { settingsStore, updateSettings, type UiLanguage } from '../lib/settings';
import en from './en.json';
import kk from './kk.json';
import ru from './ru.json';

export const LANGUAGE_NATIVE_NAMES: Record<UiLanguage, string> = {
  en: 'English',
  ru: 'Русский',
  kk: 'Қазақша',
};

export const LANGUAGE_SHORT: Record<UiLanguage, string> = { en: 'EN', ru: 'RU', kk: 'KZ' };

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    ru: { translation: ru },
    kk: { translation: kk },
  },
  lng: settingsStore.get().uiLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

if (typeof document !== 'undefined') document.documentElement.lang = i18n.language;

export function setUiLanguage(language: UiLanguage) {
  updateSettings({ uiLanguage: language });
  void i18n.changeLanguage(language);
  if (typeof document !== 'undefined') document.documentElement.lang = language;
}

export default i18n;

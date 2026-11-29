import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { FALLBACK_LANGUAGE, type Language } from '../config';
import { detectLanguage } from './detect';
import en from './en.json';
import uk from './uk.json';

export const resources = {
  en: { translation: en },
  uk: { translation: uk },
} as const;

/** Language from device preferences. The chosen language is persisted in Settings (data layer). */
export function initialLanguage(): Language {
  const preferred =
    typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
  return detectLanguage(preferred);
}

export function initI18n(lng: Language = initialLanguage()) {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      resources,
      lng,
      fallbackLng: FALLBACK_LANGUAGE,
      supportedLngs: ['en', 'uk'],
      interpolation: { escapeValue: false }, // React escapes already
      returnNull: false,
      initAsync: false,
    });
  } else if (i18n.language !== lng) {
    void i18n.changeLanguage(lng);
  }
  syncDocumentLanguage(lng);
  return i18n;
}

export function syncDocumentLanguage(lng: string): void {
  if (typeof document !== 'undefined') document.documentElement.lang = lng;
}

/** Switches the interface language without a restart (TZ §9). */
export async function changeLanguage(lng: Language): Promise<void> {
  await i18n.changeLanguage(lng);
  syncDocumentLanguage(lng);
}

export default i18n;

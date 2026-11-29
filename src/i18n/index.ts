import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { FALLBACK_LANGUAGE, type Language } from '../config';
import { detectLanguage, isLanguage } from './detect';
import en from './en.json';
import uk from './uk.json';

export const resources = {
  en: { translation: en },
  uk: { translation: uk },
} as const;

/**
 * Temporary persistence of the chosen language until the Settings record exists (M2).
 * Storage may be unavailable (private mode, WebView restrictions) — never fail because of it.
 */
const STORAGE_KEY = 'assayla.language';

function readStoredLanguage(): Language | undefined {
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function storeLanguage(lng: Language): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, lng);
  } catch {
    /* ignore */
  }
}

export function initialLanguage(): Language {
  const preferred =
    typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
  return readStoredLanguage() ?? detectLanguage(preferred);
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
  }
  syncDocumentLanguage(lng);
  return i18n;
}

export function syncDocumentLanguage(lng: string): void {
  if (typeof document !== 'undefined') document.documentElement.lang = lng;
}

export async function changeLanguage(lng: Language): Promise<void> {
  await i18n.changeLanguage(lng);
  storeLanguage(lng);
  syncDocumentLanguage(lng);
}

export default i18n;

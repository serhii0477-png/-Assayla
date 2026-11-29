import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { FALLBACK_LANGUAGE, SUPPORTED_LANGUAGES, type Language } from '../config';
import { detectLanguage } from './detect';
import en from './en.json';
import uk from './uk.json';
import ru from './ru.json';
import pl from './pl.json';
import de from './de.json';
import es from './es.json';

export const resources = {
  en: { translation: en },
  uk: { translation: uk },
  ru: { translation: ru },
  pl: { translation: pl },
  de: { translation: de },
  es: { translation: es },
} as const;

/**
 * Unit abbreviations end with a dot in some languages ("Stk.", "szt.", "ст. л."); at the end of a
 * sentence that would give "4 Stk..". Collapses such a double dot after a letter.
 */
export const abbreviationDot = {
  type: 'postProcessor' as const,
  name: 'abbreviationDot',
  process: (value: string) => value.replace(/(\p{L})\.\.(?!\.)/gu, '$1.'),
};

/** Language from device preferences. The chosen language is persisted in Settings (data layer). */
export function initialLanguage(): Language {
  const preferred =
    typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
  return detectLanguage(preferred);
}

export function initI18n(lng: Language = initialLanguage()) {
  if (!i18n.isInitialized) {
    void i18n
      .use(initReactI18next)
      .use(abbreviationDot)
      .init({
        resources,
        lng,
        fallbackLng: FALLBACK_LANGUAGE,
        supportedLngs: [...SUPPORTED_LANGUAGES],
        interpolation: { escapeValue: false }, // React escapes already
        postProcess: [abbreviationDot.name],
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

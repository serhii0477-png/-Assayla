import { FALLBACK_LANGUAGE, isLanguage, type Language } from '../config';

export { isLanguage };

/** Picks the first supported language from device preferences (e.g. `navigator.languages`). */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (isLanguage(base)) return base;
  }
  return FALLBACK_LANGUAGE;
}

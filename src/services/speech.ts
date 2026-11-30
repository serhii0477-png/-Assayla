import { registerPlugin } from '@capacitor/core';
import { isNative } from './native';

/**
 * Voice input via the app's own Android plugin (`SpeechInputPlugin.java`): it opens the phone's
 * standard speech recognition and returns text only — the app never records audio.
 */
interface SpeechInputPlugin {
  isAvailable(): Promise<{ available: boolean }>;
  listen(options: { language?: string; prompt?: string }): Promise<{ text: string }>;
}

const SpeechInput = registerPlugin<SpeechInputPlugin>('SpeechInput');

/** Speech languages for the interface languages. */
const SPEECH_LOCALE: Record<string, string> = {
  en: 'en-US',
  uk: 'uk-UA',
  ru: 'ru-RU',
  pl: 'pl-PL',
  de: 'de-DE',
  es: 'es-ES',
};

export async function speechAvailable(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    return (await SpeechInput.isAvailable()).available;
  } catch {
    return false;
  }
}

/** Listens once; '' when the person cancelled or nothing was heard. Throws when unavailable. */
export async function listenOnce(language: string, prompt: string): Promise<string> {
  const { text } = await SpeechInput.listen({
    language: SPEECH_LOCALE[language] ?? language,
    prompt,
  });
  return text.trim();
}

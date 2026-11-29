import { isNative, shareFileNative } from './native';

/**
 * Saves a text file: on Android through the share sheet (Drive, Files, messengers — the app has no
 * storage permission), in the browser as a download.
 */
export async function saveTextFile(
  name: string,
  text: string,
  mime = 'application/json',
): Promise<void> {
  if (isNative()) {
    await shareFileNative(new Blob([text], { type: mime }), name, name);
    return;
  }
  downloadTextFile(name, text, mime);
}

export function downloadTextFile(name: string, text: string, mime = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Max size of a backup file we try to read (protects the app from huge or wrong files). */
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

export async function readTextFile(file: File): Promise<string> {
  if (file.size > MAX_BACKUP_BYTES) throw new Error('file_too_large');
  return file.text();
}

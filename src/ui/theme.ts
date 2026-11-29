export const THEME_MODES = ['system', 'light', 'dark'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const ACCENTS = ['plum', 'blueberry', 'cocoa'] as const;
export type Accent = (typeof ACCENTS)[number];

/** `system` removes the override so `prefers-color-scheme` decides. */
export function applyTheme(mode: ThemeMode, root: HTMLElement = document.documentElement): void {
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
}

/** Accent candidates exist only for the M0 design approval; one will be kept. */
export function applyAccent(accent: Accent, root: HTMLElement = document.documentElement): void {
  if (accent === 'plum') root.removeAttribute('data-accent');
  else root.setAttribute('data-accent', accent);
}

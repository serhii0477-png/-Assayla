import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

/**
 * Android glue (Capacitor). Everything here is a no-op in the browser, and the plugins are
 * imported lazily so the web bundle stays small.
 */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/** Closes the top layer (paywall, bottom sheet) — they all close on Escape. */
function closeTopLayer(): boolean {
  if (!document.querySelector('[role="dialog"], [role="alertdialog"]')) return false;
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  return true;
}

/**
 * Android back button: close an open sheet/paywall first, then go back in the app's history,
 * and on a root screen move the app to the background (TZ M8).
 */
async function initBackButton(): Promise<void> {
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', ({ canGoBack }) => {
    if (closeTopLayer()) return;
    const hash = window.location.hash || '#/';
    const isRoot = ['#/', '#/welcome', '#/ingredients', '#/settings'].includes(hash);
    if (!isRoot && canGoBack) window.history.back();
    else void App.minimizeApp();
  });
}

/** Status/navigation bar icons follow the theme (edge-to-edge: no bar colours on Android 15+). */
export async function applySystemBars(dark: boolean): Promise<void> {
  if (!isNative()) return;
  await SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light });
}

export async function initNative(): Promise<void> {
  if (!isNative()) return;
  await initBackButton();
  const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  await applySystemBars(
    document.documentElement.dataset.theme === 'dark' ||
      (!document.documentElement.dataset.theme && dark),
  );
  const { SplashScreen } = await import('@capacitor/splash-screen');
  await SplashScreen.hide({ fadeOutDuration: 200 });
}

/** Light tap on key actions (TZ §6). */
export function haptic(): void {
  if (!isNative()) return;
  void import('@capacitor/haptics').then(({ Haptics, ImpactStyle }) =>
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined),
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(reader.error ?? new Error('read_failed'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Android: write the file to the app cache and open the system share sheet
 * (messengers, Drive, "Save to Files"…). Returns false when the person cancels.
 */
export async function shareFileNative(
  blob: Blob,
  fileName: string,
  title: string,
): Promise<boolean> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const { uri } = await Filesystem.writeFile({
    path: fileName,
    data: await blobToBase64(blob),
    directory: Directory.Cache,
  });
  try {
    await Share.share({ title, files: [uri], dialogTitle: title });
    return true;
  } catch (e) {
    if (e instanceof Error && /cancel/i.test(e.message)) return false;
    throw e;
  }
}

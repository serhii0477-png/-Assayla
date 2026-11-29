import { CARD_H, CARD_W } from './card-layout';
import { isNative, shareFileNative } from '../../services/native';
import { jpegToPdf } from './pdf';

export type CardFormat = 'png' | 'pdf';
export const PIXEL_RATIO = 3; // 360 × 450 → 1080 × 1350

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Renders the card node to PNG or PDF. `html-to-image` is loaded only now (lazy, TZ §10). */
export async function renderCard(node: HTMLElement, format: CardFormat): Promise<Blob> {
  const { toBlob, toJpeg } = await import('html-to-image');
  const options = {
    pixelRatio: PIXEL_RATIO,
    width: CARD_W,
    height: CARD_H,
    canvasWidth: CARD_W,
    canvasHeight: CARD_H,
    cacheBust: false,
  };
  if (format === 'png') {
    const blob = await toBlob(node, options);
    if (!blob) throw new Error('render_failed');
    return blob;
  }
  const jpeg = await toJpeg(node, { ...options, quality: 0.92, backgroundColor: '#FFFFFF' });
  const pdf = jpegToPdf(dataUrlToBytes(jpeg), CARD_W * PIXEL_RATIO, CARD_H * PIXEL_RATIO);
  return new Blob([pdf.buffer as ArrayBuffer], { type: 'application/pdf' });
}

/** File name from the product name: safe characters only, keeps Cyrillic. */
export function cardFileName(productName: string, format: CardFormat): string {
  const base =
    productName
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'assayla-card';
  return `${base}.${format}`;
}

/**
 * Android app: Filesystem + Share plugins (system share sheet). Browser: Web Share with the file
 * when supported (Chrome on Android), otherwise a normal download.
 */
export async function shareOrDownload(
  blob: Blob,
  fileName: string,
  title: string,
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  if (isNative()) {
    return (await shareFileNative(blob, fileName, title)) ? 'shared' : 'cancelled';
  }
  const file = new File([blob], fileName, { type: blob.type });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // fall through to download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'downloaded';
}

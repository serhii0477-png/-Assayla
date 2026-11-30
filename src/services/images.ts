/**
 * Image helpers: photos are stored as Blob, longest side ≤ 1080 px (the card is exported 1080 px
 * wide; TZ §4 said ≤ 400 px, raised in 1.0.2 so photos stay sharp), logos as a small data URL
 * inside Settings (so they travel with the JSON backup).
 */

async function decode(
  file: Blob,
): Promise<{ source: CanvasImageSource; width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    const bmp = await createImageBitmap(file);
    return { source: bmp, width: bmp.width, height: bmp.height };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawScaled(
  img: { source: CanvasImageSource; width: number; height: number },
  maxSide: number,
): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas_unavailable');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img.source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Product photo → JPEG Blob, longest side ≤ 1080 px (the width of an exported card). */
export async function resizePhoto(file: Blob, maxSide = 1080): Promise<Blob> {
  const canvas = drawScaled(await decode(file), maxSide);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode_failed'))), 'image/jpeg', 0.85),
  );
}

/** Logo → PNG data URL (keeps transparency), longest side ≤ 256 px. */
export async function resizeLogo(file: Blob, maxSide = 256): Promise<string> {
  return drawScaled(await decode(file), maxSide).toDataURL('image/png');
}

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

/**
 * The colour around a photo's edges, when the edges are one calm colour (a product shot on a white
 * table or a plain backdrop). The card then fills the space beside a "whole photo" with exactly that
 * colour, so the photo blends in; busy edges → undefined (a soft blurred copy is used instead).
 * `rgba` is canvas pixel data (4 bytes per pixel), `w`×`h` pixels.
 */
export function edgeColor(rgba: ArrayLike<number>, w: number, h: number): string | undefined {
  if (w < 4 || h < 4) return undefined;
  const strip = Math.max(1, Math.round(Math.min(w, h) * 0.02));
  const sum = [0, 0, 0];
  const sq = [0, 0, 0];
  let n = 0;
  const add = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) {
      const v = rgba[i + c] ?? 0;
      sum[c] = (sum[c] ?? 0) + v;
      sq[c] = (sq[c] ?? 0) + v * v;
    }
    n++;
  };
  const stepX = Math.max(1, Math.floor(w / 200));
  const stepY = Math.max(1, Math.floor(h / 200));
  for (let d = 0; d < strip; d++) {
    for (let x = 0; x < w; x += stepX) {
      add(x, d);
      add(x, h - 1 - d);
    }
    for (let y = 0; y < h; y += stepY) {
      add(d, y);
      add(w - 1 - d, y);
    }
  }
  const mean = sum.map((v) => v / n);
  const spread = sq.map((v, c) => Math.sqrt(Math.max(0, v / n - (mean[c] ?? 0) ** 2)));
  if (Math.max(...spread) > 16) return undefined;
  return `#${mean.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Product photo → JPEG Blob, longest side ≤ 1080 px (the width of an exported card). */
export async function resizePhoto(
  file: Blob,
  maxSide = 1080,
): Promise<{ blob: Blob; edge: string | undefined }> {
  const canvas = drawScaled(await decode(file), maxSide);
  let edge: string | undefined;
  try {
    const ctx = canvas.getContext('2d');
    if (ctx)
      edge = edgeColor(
        ctx.getImageData(0, 0, canvas.width, canvas.height).data,
        canvas.width,
        canvas.height,
      );
  } catch {
    edge = undefined; // reading pixels is a nicety; the photo is saved either way
  }
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode_failed'))), 'image/jpeg', 0.85),
  );
  return { blob, edge };
}

/** Logo → PNG data URL (keeps transparency), longest side ≤ 256 px. */
export async function resizeLogo(file: Blob, maxSide = 256): Promise<string> {
  return drawScaled(await decode(file), maxSide).toDataURL('image/png');
}

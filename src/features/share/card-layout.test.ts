import { describe, expect, it } from 'vitest';
import { DEFAULT_PHOTO_FRAME, dragFrame, nudgeFrame, type PhotoFrame } from './card-layout';

describe('photo placement on the card', () => {
  it('dragging right/down shows more of the left/top of the photo', () => {
    const f = dragFrame(DEFAULT_PHOTO_FRAME, 36, 21.5, 360, 215);
    expect(f).toEqual({ fit: 'cover', x: 40, y: 40, zoom: 1 });
  });

  it('zoomed in, the same drag moves less; never past the edges', () => {
    const zoomed: PhotoFrame = { fit: 'cover', x: 50, y: 50, zoom: 2 };
    expect(dragFrame(zoomed, 36, 0, 360, 215).x).toBe(45);
    expect(dragFrame(DEFAULT_PHOTO_FRAME, -10_000, 10_000, 360, 215)).toMatchObject({
      x: 100,
      y: 0,
    });
  });

  it('"whole photo" cannot be dragged; empty box is ignored', () => {
    const whole: PhotoFrame = { ...DEFAULT_PHOTO_FRAME, fit: 'contain' };
    expect(dragFrame(whole, 50, 50, 360, 215)).toBe(whole);
    expect(dragFrame(DEFAULT_PHOTO_FRAME, 50, 50, 0, 0)).toBe(DEFAULT_PHOTO_FRAME);
  });

  it('arrow keys move by 5%; other keys do nothing', () => {
    expect(nudgeFrame(DEFAULT_PHOTO_FRAME, 'ArrowRight')).toMatchObject({ x: 45, y: 50 });
    expect(nudgeFrame(DEFAULT_PHOTO_FRAME, 'ArrowUp')).toMatchObject({ x: 50, y: 55 });
    expect(nudgeFrame(DEFAULT_PHOTO_FRAME, 'Enter')).toBeUndefined();
    expect(nudgeFrame({ ...DEFAULT_PHOTO_FRAME, fit: 'contain' }, 'ArrowLeft')).toBeUndefined();
  });
});

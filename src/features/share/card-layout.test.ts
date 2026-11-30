import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PHOTO_FRAME,
  MAX_SQUEEZE,
  cardSqueeze,
  dragFrame,
  nudgeFrame,
  pinchFrame,
  roundFrame,
  zoomFrame,
  type PhotoFrame,
} from './card-layout';

const W = 360;
const H = 215;

describe('photo placement on the card', () => {
  it('a new photo is shown whole and centred (nothing cut off)', () => {
    expect(DEFAULT_PHOTO_FRAME).toEqual({ fit: 'contain', x: 50, y: 50, zoom: 1 });
  });

  it('one finger moves the photo in any direction — sideways too', () => {
    expect(dragFrame(DEFAULT_PHOTO_FRAME, 36, 0, W, H)).toMatchObject({ x: 60, y: 50 });
    expect(dragFrame(DEFAULT_PHOTO_FRAME, -36, 0, W, H)).toMatchObject({ x: 40, y: 50 });
    expect(dragFrame(DEFAULT_PHOTO_FRAME, 0, -21.5, W, H)).toMatchObject({ x: 50, y: 40 });
    const diagonal = dragFrame(DEFAULT_PHOTO_FRAME, 18, 21.5, W, H);
    expect(diagonal.x).toBeCloseTo(55);
    expect(diagonal.y).toBeCloseTo(60);
  });

  it('works the same for "whole photo"; the centre never leaves the frame', () => {
    const whole: PhotoFrame = { ...DEFAULT_PHOTO_FRAME, fit: 'contain' };
    expect(dragFrame(whole, 36, 0, W, H)).toMatchObject({ fit: 'contain', x: 60 });
    expect(dragFrame(DEFAULT_PHOTO_FRAME, -10_000, 10_000, W, H)).toMatchObject({ x: 0, y: 100 });
    expect(dragFrame(DEFAULT_PHOTO_FRAME, 50, 50, 0, 0)).toBe(DEFAULT_PHOTO_FRAME);
  });

  it('small moves add up (nothing is rounded away mid-gesture)', () => {
    let f = DEFAULT_PHOTO_FRAME;
    for (let i = 0; i < 10; i++) f = dragFrame(f, 0.18, 0, W, H); // 0.05% each
    expect(f.x).toBeCloseTo(50.5);
  });

  it('two fingers spreading apart zoom in; pinching zooms out (0.5–4)', () => {
    const from = [
      { x: 150, y: 100 },
      { x: 210, y: 100 },
    ] as const;
    const spread = [
      { x: 120, y: 100 },
      { x: 240, y: 100 },
    ] as const;
    const zoomedIn = pinchFrame(DEFAULT_PHOTO_FRAME, from, spread, W, H);
    expect(zoomedIn.zoom).toBeCloseTo(2);
    const zoomedOut = pinchFrame(DEFAULT_PHOTO_FRAME, spread, from, W, H);
    expect(zoomedOut.zoom).toBeCloseTo(0.5);
    expect(pinchFrame(zoomedIn, from, spread, W, H).zoom).toBeCloseTo(4);
    expect(pinchFrame({ ...zoomedIn, zoom: 4 }, from, spread, W, H).zoom).toBe(4);
  });

  it('zooms around the fingers and pans when both fingers move', () => {
    // Fingers around the photo centre: the centre stays put.
    const around = pinchFrame(
      DEFAULT_PHOTO_FRAME,
      [
        { x: 170, y: 107.5 },
        { x: 190, y: 107.5 },
      ],
      [
        { x: 160, y: 107.5 },
        { x: 200, y: 107.5 },
      ],
      W,
      H,
    );
    expect(around.x).toBeCloseTo(50);
    expect(around.y).toBeCloseTo(50);
    // Both fingers slide 36 px right: same zoom, photo moves 10% right.
    const pan = pinchFrame(
      DEFAULT_PHOTO_FRAME,
      [
        { x: 100, y: 50 },
        { x: 200, y: 50 },
      ],
      [
        { x: 136, y: 50 },
        { x: 236, y: 50 },
      ],
      W,
      H,
    );
    expect(pan.zoom).toBeCloseTo(1);
    expect(pan.x).toBeCloseTo(60);
  });

  it('slider zoom stays in range; saved values are rounded', () => {
    expect(zoomFrame(DEFAULT_PHOTO_FRAME, 9).zoom).toBe(4);
    expect(zoomFrame(DEFAULT_PHOTO_FRAME, 0.1).zoom).toBe(0.5);
    expect(roundFrame({ fit: 'cover', x: 12.345, y: 67.891, zoom: 1.2345 })).toEqual({
      fit: 'cover',
      x: 12.3,
      y: 67.9,
      zoom: 1.23,
    });
  });

  it('keyboard: arrows move the photo that way by 5%, + and − zoom', () => {
    expect(nudgeFrame(DEFAULT_PHOTO_FRAME, 'ArrowRight')).toMatchObject({ x: 55, y: 50 });
    expect(nudgeFrame(DEFAULT_PHOTO_FRAME, 'ArrowUp')).toMatchObject({ x: 50, y: 45 });
    expect(nudgeFrame({ ...DEFAULT_PHOTO_FRAME, fit: 'contain' }, 'ArrowLeft')).toMatchObject({
      x: 45,
    });
    expect(nudgeFrame(DEFAULT_PHOTO_FRAME, '+')?.zoom).toBe(1.1);
    expect(nudgeFrame(DEFAULT_PHOTO_FRAME, '-')?.zoom).toBe(0.9);
    expect(nudgeFrame(DEFAULT_PHOTO_FRAME, 'Enter')).toBeUndefined();
  });
});

describe('packing a full card', () => {
  it('each level is a little tighter; the photo goes first; never below 55%', () => {
    let prev = cardSqueeze(0);
    expect(prev).toEqual({ photo: 1, descriptionLines: 3, ingredientLines: 4 });
    for (let level = 1; level <= MAX_SQUEEZE; level++) {
      const s = cardSqueeze(level);
      expect(s.photo).toBeLessThanOrEqual(prev.photo);
      expect(s.descriptionLines).toBeLessThanOrEqual(prev.descriptionLines);
      expect(s.ingredientLines).toBeLessThanOrEqual(prev.ingredientLines);
      expect(s).not.toEqual(prev);
      prev = s;
    }
    expect(cardSqueeze(1).photo).toBeLessThan(1);
    expect(cardSqueeze(1).descriptionLines).toBe(3);
    expect(cardSqueeze(99)).toEqual(cardSqueeze(MAX_SQUEEZE));
    expect(cardSqueeze(MAX_SQUEEZE).photo).toBeGreaterThanOrEqual(0.55);
  });
});

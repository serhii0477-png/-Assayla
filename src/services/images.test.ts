import { describe, expect, it } from 'vitest';
import { edgeColor } from './images';

/** w×h RGBA pixels: `edge` colour around the border, `inner` inside. */
function photo(w: number, h: number, edge: number[], inner: number[], noise = 0) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const border = x < 3 || y < 3 || x >= w - 3 || y >= h - 3;
      const c = border ? edge : inner;
      const jitter = noise ? ((x * 7 + y * 13) % (2 * noise)) - noise : 0;
      px.set([...c.map((v) => v + jitter), 255], (y * w + x) * 4);
    }
  }
  return px;
}

describe('edgeColor (fills the space beside a whole photo)', () => {
  it('a cake on a light grey backdrop → that grey', () => {
    expect(edgeColor(photo(120, 110, [247, 247, 247], [90, 50, 30]), 120, 110)).toBe('#f7f7f7');
  });

  it('a little camera noise is still one colour', () => {
    expect(edgeColor(photo(120, 110, [240, 236, 230], [0, 0, 0], 6), 120, 110)).toMatch(
      /^#[0-9a-f]{6}$/,
    );
  });

  it('busy edges (table, hands, decor) → none; the blurred copy is used', () => {
    expect(edgeColor(photo(120, 110, [200, 200, 200], [20, 20, 20], 60), 120, 110)).toBeUndefined();
    expect(edgeColor(new Uint8ClampedArray(0), 2, 2)).toBeUndefined();
  });
});

// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { jpegToPdf } from './pdf';

const FAKE_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]);
const latin1 = (b: Uint8Array) => Array.from(b, (c) => String.fromCharCode(c)).join('');

describe('jpegToPdf', () => {
  const pdf = jpegToPdf(FAKE_JPEG, 1080, 1350);
  const text = latin1(pdf);

  it('is a PDF 1.4 file with one page and the image embedded as DCTDecode', () => {
    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Type /Page ');
    expect(text).toContain('/Filter /DCTDecode /Length 10');
    expect(text).toContain('/Width 1080 /Height 1350');
    expect(text).toContain('/MediaBox [0 0 595.28 744.1]');
  });

  it('has a correct cross-reference table (every offset points at its object)', () => {
    const startxref = Number(/startxref\n(\d+)\n/.exec(text)?.[1]);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');
    const entries = text.slice(startxref).split('\n').slice(3, 8);
    entries.forEach((entry, i) => {
      expect(entry.length).toBe(19); // + "\n" = 20 bytes per entry
      const offset = Number(entry.slice(0, 10));
      expect(text.slice(offset, offset + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`);
    });
  });

  it('keeps the JPEG bytes intact', () => {
    const at = text.indexOf('stream\n') + 'stream\n'.length;
    expect(Array.from(pdf.slice(at, at + FAKE_JPEG.length))).toEqual(Array.from(FAKE_JPEG));
  });
});

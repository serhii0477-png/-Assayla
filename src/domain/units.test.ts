// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { dec, parseUserNumber } from './decimal';
import { convert, dimensionOf, fromBase, toBase } from './units';

const CUP = dec(250);

describe('units', () => {
  it.each([
    ['kg', '1000'],
    ['g', '1'],
    ['l', '1000'],
    ['ml', '1'],
    ['fl_oz', '29.5735'],
    ['tbsp', '15'],
    ['tsp', '5'],
    ['cup', '250'],
    ['pcs', '1'],
  ] as const)('1 %s = %s base units', (unit, expected) => {
    expect(toBase(dec(1), unit, CUP).toString()).toBe(expected);
  });

  it('knows dimensions', () => {
    expect(dimensionOf('oz')).toBe('mass');
    expect(dimensionOf('cup')).toBe('volume');
    expect(dimensionOf('pcs')).toBe('count');
  });

  it('converts within a dimension exactly', () => {
    const r = convert(dec('1.5'), 'kg', 'g', CUP);
    expect(r.ok && r.value.toString()).toBe('1500');
    const back = fromBase(dec(500), 'l', CUP);
    expect(back.toString()).toBe('0.5');
  });

  it('converts volume → mass with density and mass → volume back', () => {
    const toG = convert(dec(100), 'ml', 'g', CUP, { densityGPerMl: dec('1.42') });
    expect(toG.ok && toG.value.toString()).toBe('142');
    const toMl = convert(dec(142), 'g', 'ml', CUP, { densityGPerMl: dec('1.42') });
    expect(toMl.ok && toMl.value.toString()).toBe('100');
  });

  it('converts pieces ↔ mass with piece weight', () => {
    const r = convert(dec(4), 'pcs', 'kg', CUP, { gramsPerPiece: dec(50) });
    expect(r.ok && r.value.toString()).toBe('0.2');
    const back = convert(dec(100), 'g', 'pcs', CUP, { gramsPerPiece: dec(50) });
    expect(back.ok && back.value.toString()).toBe('2');
  });

  it('converts pieces ↔ volume via both properties', () => {
    const r = convert(dec(2), 'pcs', 'ml', CUP, { gramsPerPiece: dec(50), densityGPerMl: dec(1) });
    expect(r.ok && r.value.toString()).toBe('100');
  });

  it('never guesses: needs_density / needs_piece_weight', () => {
    expect(convert(dec(1), 'cup', 'g', CUP)).toEqual({ ok: false, error: 'needs_density' });
    expect(convert(dec(1), 'g', 'ml', CUP)).toEqual({ ok: false, error: 'needs_density' });
    expect(convert(dec(1), 'pcs', 'g', CUP)).toEqual({ ok: false, error: 'needs_piece_weight' });
    expect(convert(dec(1), 'g', 'pcs', CUP)).toEqual({ ok: false, error: 'needs_piece_weight' });
    expect(convert(dec(1), 'pcs', 'ml', CUP, { gramsPerPiece: dec(50) })).toEqual({
      ok: false,
      error: 'needs_density',
    });
    expect(convert(dec(1), 'cup', 'g', CUP, { densityGPerMl: dec(0) })).toEqual({
      ok: false,
      error: 'needs_density',
    });
  });
});

describe('parseUserNumber', () => {
  it.each([
    ['1,5', '1.5'],
    ['1.5', '1.5'],
    [' 300 ', '300'],
    ['1 000,50', '1000.5'],
    ['1 200', '1200'],
    ['.5', '0.5'],
    ['-2', '-2'],
  ])('%s → %s', (input, expected) => {
    expect(parseUserNumber(input)?.toString()).toBe(expected);
  });

  it.each(['', 'abc', '1,2,3', '1.2.3', '—'])('rejects %j', (input) => {
    expect(parseUserNumber(input)).toBeUndefined();
  });
});

describe('price per kg / l / piece', () => {
  it('normalises packs', async () => {
    const { pricePerBasis } = await import('./units');
    expect(pricePerBasis(dec(48), dec(1000), 'g', CUP)).toMatchObject({ basis: 'kg' });
    expect(pricePerBasis(dec(95), dec(200), 'g', CUP)?.value.toString()).toBe('475');
    expect(pricePerBasis(dec(45), dec(1), 'l', CUP)?.value.toString()).toBe('45');
    expect(pricePerBasis(dec(120), dec(500), 'ml', CUP)?.value.toString()).toBe('240');
    expect(pricePerBasis(dec(65), dec(10), 'pcs', CUP)).toEqual({
      value: dec('6.5'),
      basis: 'pcs',
    });
    expect(pricePerBasis(dec(3), dec(1), 'lb', CUP)?.value.toFixed(2)).toBe('6.61');
    expect(pricePerBasis(undefined, dec(1), 'g', CUP)).toBeUndefined();
    expect(pricePerBasis(dec(1), dec(0), 'g', CUP)).toBeUndefined();
  });

  it('converts cup weight ↔ density', async () => {
    const { densityFromCupGrams, cupGramsFromDensity } = await import('./units');
    expect(densityFromCupGrams(dec(132), dec(250)).toString()).toBe('0.528');
    expect(cupGramsFromDensity(dec('0.528'), dec(240)).toString()).toBe('126.72');
  });
});

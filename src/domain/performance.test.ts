import { describe, expect, it } from 'vitest';
import { analyzeRecipe } from './analyze';
import { dec } from './decimal';
import { context, ingredient, line, recipe } from './testing/fixtures';
import type { Unit } from './types';

/**
 * TZ §10: recomputing a product with 100 lines takes < 16 ms (one frame). Mixed units force
 * conversions (cups → grams via density, pieces → grams), the worst realistic case.
 * The median of many runs is compared, so a single GC pause doesn't fail the test.
 */
describe('performance (TZ §10)', () => {
  const units: Unit[] = ['g', 'kg', 'ml', 'cup', 'tbsp', 'pcs'];
  const ingredients = Array.from({ length: 100 }, (_, i) =>
    ingredient(`i${i}`, 1000, 'g', 50 + i, {
      densityGPerMl: dec('0.85'),
      gramsPerPiece: dec(55),
    }),
  );
  const big = recipe('big', {
    yieldQty: dec(24),
    activeMinutes: dec(180),
    hiddenTimePct: 15,
    utilitiesPerBatch: dec('12.5'),
    overheadPct: 5,
    lines: ingredients.map((ing, i) => line(ing.id, (i % 7) + 1, units[i % units.length] ?? 'g')),
  });
  const ctx = context(ingredients, [big]);

  it('recomputes a 100-line product in < 16 ms (median)', () => {
    for (let i = 0; i < 5; i++) analyzeRecipe('big', ctx); // warm-up (JIT)
    const times: number[] = [];
    for (let i = 0; i < 30; i++) {
      const t0 = performance.now();
      const r = analyzeRecipe('big', ctx);
      times.push(performance.now() - t0);
      expect(r.ok).toBe(true);
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)] ?? Infinity;
    console.info(
      `100-line recompute: median ${median.toFixed(2)} ms, max ${times.at(-1)?.toFixed(2)} ms`,
    );
    expect(median).toBeLessThan(16);
  });
});

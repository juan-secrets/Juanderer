import { describe, expect, it } from 'vitest';
import { parseDice } from './parse';
import { diceProbabilities } from './probabilities';

const probabilities = (expression: string) => diceProbabilities(parseDice(expression));

// Chance of one exact total, from single-total bars
function chance(expression: string, total: number): number {
  const bar = probabilities(expression).distribution.find((b) => b.from === total);
  return bar?.probability ?? 0;
}

describe('dice probabilities', () => {
  it('gives the example of the issue: 2d6+3', () => {
    const result = probabilities('2d6+3');
    expect(result).toMatchObject({ min: 5, max: 15, exact: true, samples: null });
    expect(result.mean).toBeCloseTo(10, 10);
    expect(result.distribution).toHaveLength(11);
    expect(chance('2d6+3', 5)).toBeCloseTo(1 / 36, 10);
    expect(chance('2d6+3', 10)).toBeCloseTo(6 / 36, 10);
  });

  it('adds up to 1', () => {
    for (const expression of ['3d6', '4d6kh3', '1d20 adv+5', '2d6ro<2', '(1d4+1)*3-1d6', '3d6!']) {
      const sum = probabilities(expression).distribution.reduce((s, b) => s + b.probability, 0);
      expect(sum, expression).toBeCloseTo(1, 6);
    }
  });

  it('computes keep highest and advantage exactly', () => {
    const fourD6 = probabilities('4d6kh3');
    expect(fourD6.exact).toBe(true);
    expect(fourD6.mean).toBeCloseTo(12.2446, 4);
    expect(fourD6).toMatchObject({ min: 3, max: 18 });
    expect(chance('4d6kh3', 18)).toBeCloseTo(21 / 1296, 10);

    expect(probabilities('1d20 adv').mean).toBeCloseTo(13.825, 10);
    expect(probabilities('1d20 dis').mean).toBeCloseTo(7.175, 10);
    // Rolling a 20 with advantage: 1 - (19/20)²
    expect(chance('1d20 adv', 20)).toBeCloseTo(39 / 400, 10);
  });

  it('computes rerolls exactly', () => {
    // "r1": faces 2 to 6, equally likely
    expect(probabilities('1d6r1')).toMatchObject({ min: 2, max: 6, exact: true });
    expect(probabilities('1d6r1').mean).toBeCloseTo(4, 10);
    // "ro1": a 1 is rolled once more, so 1 can still come out (1/36)
    expect(probabilities('1d6ro1').min).toBe(1);
    expect(chance('1d6ro1', 1)).toBeCloseTo(1 / 36, 10);
    expect(probabilities('1d6ro1').mean).toBeCloseTo(3.5 + 2.5 / 6, 10);
  });

  it('follows subtraction and multiplication', () => {
    expect(probabilities('(1d4+1)*3')).toMatchObject({ min: 6, max: 15 });
    expect(chance('(1d4+1)*3', 9)).toBeCloseTo(1 / 4, 10);
    expect(probabilities('10-1d6')).toMatchObject({ min: 4, max: 9 });
  });

  it('estimates exploding dice from rolls, without a maximum', () => {
    const result = probabilities('1d6!');
    expect(result.exact).toBe(false);
    expect(result.samples).toBe(100_000);
    expect(result.min).toBe(1);
    expect(result.max).toBeNull();
    // Exact mean: 3.5 × 6/5
    expect(result.mean).toBeCloseTo(4.2, 1);
    expect(result.distribution.find((b) => b.from === 6)).toBeUndefined();
  });

  it('gives the same estimate every time', () => {
    expect(probabilities('3d6!')).toEqual(probabilities('3d6!'));
  });

  it('falls back to rolls when the exact work is too large, and groups totals into ranges', () => {
    const result = probabilities('100d1000');
    expect(result.exact).toBe(false);
    expect(result).toMatchObject({ min: 100, max: 100_000 });
    expect(result.mean).toBeCloseTo(50_050, -2);
    expect(result.distribution.length).toBeLessThanOrEqual(120);
    const [first] = result.distribution;
    expect(first.to).toBeGreaterThan(first.from);
  });
});

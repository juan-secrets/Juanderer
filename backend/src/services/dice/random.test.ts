import { describe, expect, it } from 'vitest';
import { secureRandom } from './random';

// Chi-squared statistic of `rolls` rolls of a d`faces`: how far the counts are from even
function chiSquared(faces: number, rolls: number): number {
  const counts = new Array<number>(faces).fill(0);
  for (let i = 0; i < rolls; i++) counts[secureRandom(faces) - 1]++;
  const expected = rolls / faces;
  return counts.reduce((sum, count) => sum + (count - expected) ** 2 / expected, 0);
}

// Above this value, a fair d20 has less than a 1% chance to land: chi-squared with 19 degrees
// of freedom, p = 0.01
const CRITICAL_D20 = 36.191;

describe('secure random source', () => {
  it('only gives faces from 1 to the number of faces', () => {
    for (const faces of [2, 6, 20, 100, 1000]) {
      for (let i = 0; i < 1000; i++) {
        const face = secureRandom(faces);
        expect(Number.isInteger(face) && face >= 1 && face <= faces).toBe(true);
      }
    }
  });

  it('rolls a fair d20 over 100,000 rolls (chi-squared, p > 0.01)', () => {
    // A fair die still fails 1% of the time: a second run tells bad luck from a real bias,
    // which would fail both (1 in 10,000 for a fair die)
    const fair = chiSquared(20, 100_000) < CRITICAL_D20 || chiSquared(20, 100_000) < CRITICAL_D20;
    expect(fair).toBe(true);
  });
});

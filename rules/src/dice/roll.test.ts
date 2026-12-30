import { describe, expect, it } from 'vitest';
import { MAX_EXPLOSIONS } from './limits';
import { parseDice } from './parse';
import { rollDice, seededRandom, type RandomSource } from './roll';

// Gives these faces in order, so a test knows every die in advance
function scripted(...faces: number[]): RandomSource {
  return (max) => {
    const face = faces.shift();
    if (face === undefined) throw new Error('the test did not script enough dice');
    if (face < 1 || face > max) throw new Error(`a d${max} cannot show ${face}`);
    return face;
  };
}

const roll = (expression: string, random: RandomSource) => rollDice(parseDice(expression), random);

describe('rolling', () => {
  it('adds the dice and the numbers', () => {
    const result = roll('2d6+3', scripted(4, 6));
    expect(result.total).toBe(13);
    expect(result.detail).toBe('[4, 6]+3');
    expect(result.groups).toEqual([
      {
        text: '2d6',
        faces: 6,
        dice: [
          { value: 4, kept: true },
          { value: 6, kept: true },
        ],
        subtotal: 10,
      },
    ]);
  });

  it('keeps the highest or lowest dice, dropped ones in parentheses', () => {
    const highest = roll('4d6kh3', scripted(3, 6, 1, 5));
    expect(highest.total).toBe(14);
    expect(highest.detail).toBe('[3, 6, (1), 5]');
    expect(roll('2d20kl1', scripted(15, 8)).total).toBe(8);
  });

  it('keeps the earlier die on equal faces', () => {
    const { groups } = roll('3d6kh1', scripted(5, 5, 2));
    expect(groups[0].dice.map((d) => d.kept)).toEqual([true, false, false]);
  });

  it('rolls twice for advantage and disadvantage', () => {
    const advantage = roll('1d20+5 adv', scripted(7, 14));
    expect(advantage.total).toBe(19);
    expect(advantage.detail).toBe('[(7), 14]+5');
    expect(roll('1d20 dis', scripted(7, 14)).total).toBe(7);
  });

  it('explodes dice on their highest face, and the new dice too', () => {
    const result = roll('2d6!', scripted(6, 2, 6, 3));
    expect(result.total).toBe(17);
    expect(result.groups[0].dice).toEqual([
      { value: 6, kept: true },
      { value: 2, kept: true },
      { value: 6, kept: true, exploded: true },
      { value: 3, kept: true, exploded: true },
    ]);
  });

  it(`stops exploding after ${MAX_EXPLOSIONS} extra dice`, () => {
    const result = roll('1d6!', () => 6);
    expect(result.groups[0].dice).toHaveLength(1 + MAX_EXPLOSIONS);
    expect(result.total).toBe(6 * (1 + MAX_EXPLOSIONS));
  });

  it('rerolls until the face is not a rerolled one', () => {
    const { groups, total } = roll('1d6r1', scripted(1, 1, 4));
    expect(total).toBe(4);
    expect(groups[0].dice[0]).toEqual({ value: 4, kept: true, rerolled: [1, 1] });
    expect(roll('1d6r<2', scripted(2, 1, 5)).total).toBe(5);
  });

  it('rerolls only once with "ro", keeping the new face', () => {
    // First die: 1 is rerolled into 2, which stays even though "ro<2" covers it
    const { groups, total } = roll('2d6ro<2', scripted(1, 2, 5));
    expect(groups[0].dice).toEqual([
      { value: 2, kept: true, rerolled: [1] },
      { value: 5, kept: true },
    ]);
    expect(total).toBe(7);
  });

  it('follows parentheses, subtraction and multiplication', () => {
    const result = roll('(1d4+1)*3-1d6', scripted(2, 5));
    expect(result.total).toBe(4);
    expect(result.detail).toBe('([2]+1)*3-[5]');
    expect(result.groups.map((g) => g.text)).toEqual(['1d4', '1d6']);
  });

  it('rolls every face of the seeded source', () => {
    const random = seededRandom(42);
    const seen = new Set(Array.from({ length: 2000 }, () => random(20)));
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('gives the same rolls for the same seed', () => {
    const first = roll('8d6', seededRandom(7));
    const second = roll('8d6', seededRandom(7));
    expect(second).toEqual(first);
  });
});

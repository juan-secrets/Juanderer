import { describe, expect, it } from 'vitest';
import { addDie, checkExpression, withAdvantage } from './notation';

describe('checking an expression while typing', () => {
  it('normalizes a valid one, explains an invalid one', () => {
    expect(checkExpression('  ')).toEqual({ state: 'empty' });
    expect(checkExpression('D20 + 5')).toMatchObject({ state: 'valid', expression: '1d20+5' });
    expect(checkExpression('4d6kh5')).toEqual({
      state: 'invalid',
      message: "You can't keep 5 dice out of 4.",
    });
  });
});

describe('quick dice', () => {
  it('starts, counts up the same die, or adds another', () => {
    expect(addDie('', 6)).toBe('1d6');
    expect(addDie('1d6', 6)).toBe('2d6');
    expect(addDie('d6', 6)).toBe('2d6');
    expect(addDie('2d6', 8)).toBe('2d6+1d8');
    expect(addDie('1d20 + 5', 4)).toBe('1d20 + 5+1d4');
  });

  it('counts up the last die of a longer expression', () => {
    const tapped = [6, 6, 8, 8, 8, 20, 20].reduce(addDie, '');
    expect(tapped).toBe('2d6+3d8+2d20');
    expect(addDie('1d20 + d6', 6)).toBe('1d20 + 2d6');
    // Only the last one, and only a plain die that is added
    expect(addDie('1d6+1d8', 6)).toBe('1d6+1d8+1d6');
    expect(addDie('1d8+1d100', 10)).toBe('1d8+1d100+1d10');
    expect(addDie('1d8+4d6kh3', 6)).toBe('1d8+4d6kh3+1d6');
    expect(addDie('1d20-1d6', 6)).toBe('1d20-1d6+1d6');
    expect(addDie('2*1d6', 6)).toBe('2*1d6+1d6');
  });

  it('gives the d20 advantage or disadvantage, and takes it back', () => {
    expect(withAdvantage('', 'adv')).toBe('1d20 adv');
    expect(withAdvantage('d20+5', 'adv')).toBe('1d20 adv+5');
    expect(withAdvantage('1d20 adv+5', 'dis')).toBe('1d20 dis+5');
    expect(withAdvantage('1d20 adv+5', 'adv')).toBe('1d20+5');
    for (const text of ['1d20 adv+5', '1d20 dis+5', '1d20+5']) {
      expect(checkExpression(text).state).toBe('valid');
    }
  });

  it('adds a d20 with advantage when there is none, keeping what is typed', () => {
    expect(withAdvantage('2d6', 'dis')).toBe('2d6+1d20 dis');
    expect(withAdvantage('2d6+1d20 dis', 'adv')).toBe('2d6+1d20 adv');
    // A d200 is not a d20
    expect(withAdvantage('1d200', 'adv')).toBe('1d200+1d20 adv');
    for (const text of ['2d6+1d20 dis', '1d200+1d20 adv']) {
      expect(checkExpression(text).state).toBe('valid');
    }
  });
});

import { describe, expect, it } from 'vitest';
import { DiceError } from './errors';
import { parseDice } from './parse';

// The message of the error an expression gives
function error(input: string): string {
  try {
    parseDice(input);
  } catch (err) {
    if (err instanceof DiceError) return err.message;
    throw err;
  }
  throw new Error(`"${input}" was accepted`);
}

describe('dice notation', () => {
  it('reads dice and numbers', () => {
    const { root, groups } = parseDice('2d6+3');
    expect(groups).toEqual([{ type: 'dice', count: 2, faces: 6 }]);
    expect(root).toMatchObject({ type: 'binary', op: '+', right: { type: 'number', value: 3 } });
  });

  it('normalizes how an expression is written', () => {
    expect(parseDice('d20 + 5').expression).toBe('1d20+5');
    expect(parseDice('  2D6 - 1 ').expression).toBe('2d6-1');
    expect(parseDice('1d8 + 2d6 + 5').expression).toBe('1d8+2d6+5');
  });

  it('reads parentheses and multiplication, with "*" before "+"', () => {
    expect(parseDice('(1d4+1)*3').expression).toBe('(1d4+1)*3');
    expect(parseDice('1d4+1*3').root).toMatchObject({ op: '+', right: { op: '*' } });
    expect(parseDice('10-(1d4+1)').expression).toBe('10-(1d4+1)');
    expect(parseDice('((2d6))').expression).toBe('2d6');
  });
});

describe('dice notation errors', () => {
  it('explains the examples of the issue', () => {
    expect(error('2d')).toBe('Missing number of faces after "d" (e.g. 2d6).');
    expect(error('1d20++3')).toBe('Unexpected "+" at position 6.');
  });

  it('points at unknown characters and words', () => {
    expect(error('1d20 + x')).toBe('Unexpected "x" at position 8.');
    expect(error('2d6 # 3')).toBe('Unexpected "#" at position 5.');
    expect(error('4d6dh1')).toBe('Unexpected "dh" at position 4.');
    expect(error('1d20 5')).toBe('Unexpected "5" at position 6.');
    expect(error('3d6)')).toBe('Unexpected ")" at position 4.');
  });

  it('explains missing parts', () => {
    expect(error('')).toBe('Enter a dice expression, like 1d20+5.');
    expect(error('1d20+')).toBe('The expression ends too early: add a number or dice after "+".');
    expect(error('(1d4+1')).toBe('Missing ")" to close the "(" at position 1.');
    expect(error('5+3')).toBe('Add at least one die, like 1d20.');
  });

  it('refuses dice that cannot be rolled', () => {
    expect(error('0d6')).toBe('Roll at least one die (e.g. 1d6).');
    expect(error('1d1')).toBe('A die needs at least 2 faces (e.g. 1d6).');
    expect(error('1d1001')).toBe('A die can have at most 1000 faces.');
    expect(error('101d6')).toBe('Roll at most 100 dice at once.');
    expect(error('60d6+60d6')).toBe('Roll at most 100 dice at once.');
    expect(error('1000000')).toBe('1000000 is too large: numbers go up to 999,999.');
    expect(error('(100d1000)*(999999)')).toMatch(/^The total could go past 1,000,000,000/);
  });

  it('gives the position of the fault', () => {
    try {
      parseDice('1d20++3');
    } catch (err) {
      expect((err as DiceError).position).toBe(6);
    }
  });
});

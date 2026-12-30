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
    expect(groups).toEqual([{ type: 'dice', count: 2, faces: 6, explode: false }]);
    expect(root).toMatchObject({ type: 'binary', op: '+', right: { type: 'number', value: 3 } });
  });

  it('normalizes how an expression is written', () => {
    expect(parseDice('d20 + 5').expression).toBe('1d20+5');
    expect(parseDice('  2D6 - 1 ').expression).toBe('2d6-1');
    expect(parseDice('4d6k3').expression).toBe('4d6kh3');
    expect(parseDice('1d8 + 2d6 + 5').expression).toBe('1d8+2d6+5');
  });

  it('keeps the highest or lowest dice', () => {
    expect(parseDice('4d6kh3').groups[0].keep).toEqual({ which: 'highest', count: 3 });
    expect(parseDice('2d20kl1').groups[0].keep).toEqual({ which: 'lowest', count: 1 });
  });

  it('turns advantage and disadvantage into 2 dice keeping 1', () => {
    expect(parseDice('1d20 adv').groups[0]).toMatchObject({
      count: 2,
      keep: { which: 'highest', count: 1 },
      advantage: 'advantage',
    });
    expect(parseDice('1d20 dis').groups[0].keep).toEqual({ which: 'lowest', count: 1 });
    expect(parseDice('1d20 adv').expression).toBe('1d20 adv');
  });

  it('applies a final adv or dis to the only d20', () => {
    const { groups, expression } = parseDice('1d20+5 adv');
    expect(groups[0].advantage).toBe('advantage');
    expect(expression).toBe('1d20 adv+5');
    expect(parseDice('2d6+1d20+3 dis').groups[1].advantage).toBe('disadvantage');
  });

  it('reads exploding dice and rerolls', () => {
    expect(parseDice('3d6!').groups[0].explode).toBe(true);
    expect(parseDice('2d6r1').groups[0].reroll).toEqual({ low: 1, high: 1, once: false });
    expect(parseDice('2d6ro1').groups[0].reroll).toEqual({ low: 1, high: 1, once: true });
    expect(parseDice('2d6ro<2').groups[0].reroll).toEqual({ low: 1, high: 2, once: true });
    expect(parseDice('2d6ro<2').expression).toBe('2d6ro<2');
    expect(parseDice('4d6kh3r1!').expression).toBe('4d6kh3!r1');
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
    expect(error('4d6kh5')).toBe("You can't keep 5 dice out of 4.");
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
    expect(error('4d6kh')).toBe('Missing how many dice to keep after "kh" (e.g. 4d6kh3).');
    expect(error('2d6r')).toBe('Missing which result to reroll after "r" (e.g. 2d6r1).');
    expect(error('5+3')).toBe('Add at least one die, like 1d20.');
  });

  it('refuses dice that cannot be rolled', () => {
    expect(error('0d6')).toBe('Roll at least one die (e.g. 1d6).');
    expect(error('1d1')).toBe('A die needs at least 2 faces (e.g. 1d6).');
    expect(error('1d1001')).toBe('A die can have at most 1000 faces.');
    expect(error('101d6')).toBe('Roll at most 100 dice at once.');
    expect(error('60d6+60d6')).toBe('Roll at most 100 dice at once.');
    expect(error('4d6kh0')).toBe('Keep at least one die.');
    expect(error('1000000')).toBe('1000000 is too large: numbers go up to 999,999.');
    expect(error('(100d1000)*(999999)')).toMatch(/^The total could go past 1,000,000,000/);
  });

  it('refuses rerolls that never happen or never end', () => {
    expect(error('2d6r7')).toBe('A d6 never shows 7, so "r7" would never reroll.');
    expect(error('2d6r<6')).toBe('Rerolling every result of a d6 would never end.');
    expect(parseDice('2d6ro<6').groups[0].reroll).toEqual({ low: 1, high: 6, once: true });
  });

  it('refuses modifiers given twice, and misplaced advantage', () => {
    expect(error('4d6kh3kl1')).toBe('Only one "kh" or "kl" per dice group.');
    expect(error('3d6!!')).toBe('Only one "!" per dice group.');
    expect(error('2d6r1ro2')).toBe('Only one "r" or "ro" per dice group.');
    expect(error('2d20 adv')).toBe('Advantage applies to a single die: write 1d20 adv.');
    expect(error('4d6kh3 adv')).toBe('Advantage applies to a single die: write 1d20 adv.');
    expect(error('2d6+3 adv')).toBe(
      'Advantage needs exactly one 1d20 to apply to (e.g. 1d20+5 adv).',
    );
    expect(error('1d20+1d20+3 dis')).toBe(
      'Disadvantage needs exactly one 1d20 to apply to (e.g. 1d20+5 dis).',
    );
  });

  it('gives the position of the fault', () => {
    try {
      parseDice('1d20++3');
    } catch (err) {
      expect((err as DiceError).position).toBe(6);
    }
  });
});

import { parseDice } from 'juanderer-rules';
import { describe, expect, it } from 'vitest';
import { groupNote, previewSentence, previewTokens } from './preview';

const tokens = (text: string) => previewTokens(parseDice(text));

describe('drawing the dice being typed', () => {
  it('lists dice, numbers and operators in reading order', () => {
    expect(tokens('2d6+1d8-3').map((t) => t.kind)).toEqual(['dice', 'op', 'dice', 'op', 'number']);
    expect(tokens('(1d4+1)*3').map((t) => (t.kind === 'op' ? t.op : t.kind))).toEqual([
      'paren',
      'dice',
      '+',
      'number',
      'paren',
      '*',
      'number',
    ]);
  });

  it('writes the rules under the dice', () => {
    const note = (text: string) => groupNote(parseDice(text).groups[0]);
    expect(note('1d6')).toBeNull();
    expect(note('4d6kh3')).toBe('keep the 3 highest');
    expect(note('1d20 adv')).toBe('keep the highest');
    expect(note('2d20kl1')).toBe('keep the lowest');
    expect(note('3d6!')).toBe('explodes');
    expect(note('2d6r<2')).toBe('reroll 1 to 2');
    expect(note('1d20ro1')).toBe('reroll 1s once');
  });

  it('says it in words for screen readers', () => {
    expect(previewSentence(tokens('2d6+1d8+3'))).toBe('2 6-sided dice plus 1 8-sided die plus 3');
    expect(previewSentence(tokens('1d20 adv'))).toBe('2 20-sided dice (keep the highest)');
    expect(previewSentence(tokens('(1d4+1)*3'))).toBe('the sum of 1 4-sided die plus 1, times 3');
  });
});

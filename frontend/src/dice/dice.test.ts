import { describe, expect, it } from 'vitest';
import { dieDescription } from './labels';

describe('dice labels', () => {
  it('describes each die', () => {
    expect(dieDescription({ value: 6, kept: true })).toBe('6');
    expect(dieDescription({ value: 1, kept: false })).toBe('1, dropped');
    expect(dieDescription({ value: 5, kept: true, rerolled: [1, 2] })).toBe(
      '5, rerolled from 1, 2',
    );
    expect(dieDescription({ value: 3, kept: true, exploded: true })).toBe('3, extra die');
  });
});

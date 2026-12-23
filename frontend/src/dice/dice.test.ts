import { describe, expect, it } from 'vitest';
import { barIndexOf, labelEvery, percentTicks } from './chart-scale';
import { barLabel, chance, dieDescription } from './labels';

describe('dice labels', () => {
  it('describes each die', () => {
    expect(dieDescription({ value: 6, kept: true })).toBe('6');
    expect(dieDescription({ value: 1, kept: false })).toBe('1, dropped');
    expect(dieDescription({ value: 5, kept: true, rerolled: [1, 2] })).toBe(
      '5, rerolled from 1, 2',
    );
    expect(dieDescription({ value: 3, kept: true, exploded: true })).toBe('3, extra die');
  });

  it('writes chances and bars', () => {
    expect(chance(1 / 6)).toBe('16.7%');
    expect(chance(0.0004)).toBe('< 0.1%');
    expect(chance(0)).toBe('0%');
    expect(barLabel({ from: 7, to: 7, probability: 0.1 })).toBe('7');
    expect(barLabel({ from: 10, to: 14, probability: 0.1 })).toBe('10–14');
  });
});

describe('chances chart scale', () => {
  it('picks round gridlines just above the highest bar', () => {
    expect(percentTicks(1 / 6)).toEqual([0, 0.05, 0.1, 0.15, 0.2]);
    expect(percentTicks(0.05)).toEqual([0, 0.02, 0.04, 0.06]);
    expect(percentTicks(0.5)).toEqual([0, 0.2, 0.4, 0.6]);
    expect(percentTicks(1)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });

  it('finds the bar of a total, and spaces the axis labels', () => {
    const bars = [
      { from: 2, to: 4, probability: 0.5 },
      { from: 5, to: 7, probability: 0.5 },
    ];
    expect(barIndexOf(bars, 6)).toBe(1);
    expect(barIndexOf(bars, 9)).toBe(-1);
    expect(labelEvery(11, 20)).toBe(1);
    expect(labelEvery(117, 20)).toBe(6);
  });
});

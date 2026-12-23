import type { DiceProbabilities, RolledDie } from 'juanderer-shared';

// One bar of the chances chart: the totals from `from` to `to`
export type DistributionBar = DiceProbabilities['distribution'][number];

// One die, read aloud and in its tooltip: "1, dropped", "6, rerolled from 1, 2"
export function dieDescription(die: RolledDie): string {
  const parts = [String(die.value)];
  if (die.rerolled?.length) parts.push(`rerolled from ${die.rerolled.join(', ')}`);
  if (die.exploded) parts.push('extra die');
  if (!die.kept) parts.push('dropped');
  return parts.join(', ');
}

const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

// "16.7%", and "< 0.1%" rather than a 0% that is not impossible
export function chance(probability: number): string {
  if (probability > 0 && probability < 0.001) return '< 0.1%';
  return percent.format(probability);
}

// "7", or "10–14" for a bar grouping several totals
export function barLabel(bar: DistributionBar): string {
  return bar.from === bar.to ? String(bar.from) : `${bar.from}–${bar.to}`;
}

const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });

export function average(mean: number): string {
  return decimal.format(mean);
}

import type { DiceProbabilities, RedactedRoll, RolledDie, RollVisibility } from 'juanderer-shared';
import type { DieDesign } from './DieIcon';

// Both looks of the dice are shown, one line each, until the reviewers pick one
export const dieDesigns: { id: DieDesign; name: string }[] = [
  { id: 'faceted', name: 'Faceted' },
  { id: 'set', name: 'Dice set' },
];

// One bar of the chances chart: the totals from `from` to `to`
export type DistributionBar = DiceProbabilities['distribution'][number];

export interface VisibilityChoice {
  value: RollVisibility;
  label: string;
  hint: string;
}

// What a roll's visibility means for the person rolling. The GM's private roll would be seen by
// the GM alone, like a hidden one, so the GM chooses between public and hidden only.
export function visibilityChoices(isGm: boolean): VisibilityChoice[] {
  const everyone = {
    value: 'public',
    label: 'Everyone',
    hint: 'The whole table sees it.',
  } as const;
  return isGm
    ? [everyone, { value: 'hidden', label: 'Hidden', hint: 'Only you see it.' }]
    : [everyone, { value: 'private', label: 'Me and the GM', hint: 'The other players do not.' }];
}

// The badge next to a roll in the history
export function visibilityLabel(visibility: RollVisibility): string {
  return { public: 'Public', private: 'Private', hidden: 'Hidden' }[visibility];
}

// A roll the viewer may not see: who rolled, not what
export function redactedText(roll: RedactedRoll, name: string): string {
  return roll.visibility === 'hidden' ? `${name} rolled in secret` : `${name} rolled privately`;
}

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

import type { RolledDie } from 'juanderer-shared';

// One die, read aloud and in its tooltip: "1, dropped", "6, rerolled from 1, 2"
export function dieDescription(die: RolledDie): string {
  const parts = [String(die.value)];
  if (die.rerolled?.length) parts.push(`rerolled from ${die.rerolled.join(', ')}`);
  if (die.exploded) parts.push('extra die');
  if (!die.kept) parts.push('dropped');
  return parts.join(', ');
}

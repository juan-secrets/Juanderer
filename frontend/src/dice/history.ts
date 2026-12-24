import type { RollEntry } from 'juanderer-shared';

// The history is newest first. A refresh brings the latest rolls: the new ones go on top.
export function withNewer(shown: RollEntry[], latest: RollEntry[]): RollEntry[] {
  const known = new Set(shown.map((roll) => roll.id));
  return [...latest.filter((roll) => !known.has(roll.id)), ...shown];
}

// "Show older rolls": the next page goes at the bottom
export function withOlder(shown: RollEntry[], older: RollEntry[]): RollEntry[] {
  const known = new Set(shown.map((roll) => roll.id));
  return [...shown, ...older.filter((roll) => !known.has(roll.id))];
}

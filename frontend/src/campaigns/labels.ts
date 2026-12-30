import type { CampaignRole } from 'juanderer-shared';

// Words shown for campaigns, in one place so every page says the same thing

export function roleLabel(role: CampaignRole): string {
  return role === 'gm' ? 'Game Master' : 'Player';
}

export function playersLabel(players: number): string {
  if (players === 0) return 'No players yet';
  return players === 1 ? '1 player' : `${players} players`;
}

// "K7P-Q2M" read out one character at a time, for screen readers: "K 7 P, Q 2 M"
export function spokenJoinCode(code: string): string {
  const spell = (part: string) => [...part].join(' ');
  return `${spell(code.slice(0, 3))}, ${spell(code.slice(3))}`;
}

import { describe, expect, it } from 'vitest';
import { playersLabel, roleLabel, spokenJoinCode } from './labels';

describe('campaign labels', () => {
  it('names the roles', () => {
    expect(roleLabel('gm')).toBe('Game Master');
    expect(roleLabel('player')).toBe('Player');
  });

  it('counts the players', () => {
    expect(playersLabel(0)).toBe('No players yet');
    expect(playersLabel(1)).toBe('1 player');
    expect(playersLabel(4)).toBe('4 players');
  });

  it('spells the join code out for screen readers', () => {
    expect(spokenJoinCode('K7PQ2M')).toBe('K 7 P, Q 2 M');
  });
});

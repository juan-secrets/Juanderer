import { JOIN_CODE_ALPHABET, JoinCampaignInput } from 'juanderer-shared';
import { describe, expect, it } from 'vitest';
import { newJoinCode } from './join-codes';

describe('join codes', () => {
  it('draws 6 characters from the readable alphabet, which players can type back', () => {
    for (let i = 0; i < 200; i++) {
      const code = newJoinCode();
      expect(code).toHaveLength(6);
      expect([...code].every((char) => JOIN_CODE_ALPHABET.includes(char))).toBe(true);
      expect(JoinCampaignInput.parse({ code }).code).toBe(code);
    }
  });

  it('can use every character', () => {
    const all = newJoinCode(() => 0) + newJoinCode(() => JOIN_CODE_ALPHABET.length - 1);
    expect(all).toBe('AAAAAA999999');
  });
});

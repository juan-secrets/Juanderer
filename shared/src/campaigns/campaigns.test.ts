import { describe, expect, it } from 'vitest';
import { fieldErrors } from '../errors';
import { CampaignName, formatJoinCode, JoinCampaignInput } from './index';

function codeError(code: string): string | undefined {
  const result = JoinCampaignInput.safeParse({ code });
  return result.success ? undefined : fieldErrors(result.error).code;
}

describe('join codes', () => {
  it('accepts the code however it is typed', () => {
    for (const typed of ['K7PQ2M', 'k7pq2m', 'K7P-Q2M', ' k7p q2m ']) {
      expect(JoinCampaignInput.parse({ code: typed })).toEqual({ code: 'K7PQ2M' });
    }
  });

  it('explains a wrong code', () => {
    expect(codeError('')).toBe('Enter the code your GM shows.');
    expect(codeError('K7PQ2')).toBe('A code has 6 letters and digits, like K7P-Q2M.');
    // 0, O, 1, I and L are never used, so a code containing them is a typo
    expect(codeError('K7PQ20')).toBe('A code has 6 letters and digits, like K7P-Q2M.');
  });

  it('is shown in two halves', () => {
    expect(formatJoinCode('K7PQ2M')).toBe('K7P-Q2M');
  });
});

describe('campaign names', () => {
  it('trims the name and refuses an empty or long one', () => {
    expect(CampaignName.parse('  The Forgotten Crypt ')).toBe('The Forgotten Crypt');
    expect(CampaignName.safeParse('   ').success).toBe(false);
    expect(CampaignName.safeParse('x'.repeat(61)).success).toBe(false);
  });
});

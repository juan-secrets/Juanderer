import type { StoredRoll } from 'juanderer-shared';
import { describe, expect, it } from 'vitest';
import { canKnowOf, canSeeRoll, shownTo } from './visibility';

const roller = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';

function roll(visibility: StoredRoll['visibility']): StoredRoll {
  return {
    shown: true,
    id: '00000000-0000-4000-8000-0000000000aa',
    userId: roller,
    campaignId: null,
    label: null,
    visibility,
    expression: '1d20',
    total: 14,
    detail: '[14]',
    groups: [{ text: '1d20', faces: 20, dice: [{ value: 14, kept: true }], subtotal: 14 }],
    createdAt: new Date(0).toISOString(),
  };
}

describe('who sees a roll', () => {
  // Rows: visibility. Columns: the roller, another player, the GM. Only the GM makes hidden
  // rolls, so the roller of one is the GM: here it checks the rule, not who can roll it.
  it.each([
    ['public', true, true, true],
    ['private', true, false, true],
    ['hidden', true, false, true],
  ] as const)('%s roll', (visibility, byRoller, byOther, byGm) => {
    expect(canSeeRoll(roll(visibility), { userId: roller, isGm: false })).toBe(byRoller);
    expect(canSeeRoll(roll(visibility), { userId: other, isGm: false })).toBe(byOther);
    expect(canSeeRoll(roll(visibility), { userId: other, isGm: true })).toBe(byGm);
  });

  // The others learn that a private roll happened, never that a hidden one did (subject, block 03)
  it.each([
    ['public', true, true, true],
    ['private', true, true, true],
    ['hidden', true, false, true],
  ] as const)('who knows of a %s roll', (visibility, byRoller, byOther, byGm) => {
    expect(canKnowOf(roll(visibility), { userId: roller, isGm: false })).toBe(byRoller);
    expect(canKnowOf(roll(visibility), { userId: other, isGm: false })).toBe(byOther);
    expect(canKnowOf(roll(visibility), { userId: other, isGm: true })).toBe(byGm);
  });

  it('keeps only who rolled and when of a private roll for the others', () => {
    expect(shownTo(roll('private'), { userId: other, isGm: false })).toEqual({
      shown: false,
      id: roll('private').id,
      userId: roller,
      campaignId: null,
      visibility: 'private',
      createdAt: roll('private').createdAt,
    });
  });

  it('refuses to redact a hidden roll: it must not reach the players at all', () => {
    expect(() => shownTo(roll('hidden'), { userId: other, isGm: false })).toThrow(
      'must not reach this viewer',
    );
  });
});

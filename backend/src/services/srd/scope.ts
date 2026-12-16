// What part of the SRD Juanderer imports. Change a value and re-run `npm run srd:import`.
// Levels 6 to 20 are a bonus in the subject: raise maxCharacterLevel to support them.
// The Scope type and the list of rarities come from juanderer-shared.
import { Rarity, type Scope } from 'juanderer-shared';

export const scope: Scope = {
  maxCharacterLevel: 5,
  // Common, Uncommon and Rare items fit characters up to level 5
  maxMagicItemRarity: 'rare',
  // Up to CR 8: room for boss fights against a level 5 party
  maxChallengeRating: 8,
};

// From the most common to the rarest
export const rarities = Rarity.options;

export function rarityInScope(rarity: Rarity, s: Scope): boolean {
  return rarities.indexOf(rarity) <= rarities.indexOf(s.maxMagicItemRarity);
}

// Highest spell level a full caster (Wizard, Cleric...) can cast at that character level:
// 1st level spells at level 1, 2nd at 3, 3rd at 5... up to 9th at 17
export function maxSpellLevel(s: Scope): number {
  return Math.min(9, Math.ceil(s.maxCharacterLevel / 2));
}

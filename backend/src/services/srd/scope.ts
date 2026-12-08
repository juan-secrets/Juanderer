// What part of the SRD Juanderer imports. Change a value and re-run `npm run srd:import`.
// Levels 6 to 20 are a bonus in the subject: raise maxCharacterLevel to support them.
export const scope = {
  maxCharacterLevel: 5,
};

export type Scope = typeof scope;

// Highest spell level a full caster (Wizard, Cleric...) can cast at that character level:
// 1st level spells at level 1, 2nd at 3, 3rd at 5... up to 9th at 17
export function maxSpellLevel(s: Scope): number {
  return Math.min(9, Math.ceil(s.maxCharacterLevel / 2));
}

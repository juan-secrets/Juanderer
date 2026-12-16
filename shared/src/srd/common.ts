import { z } from 'zod';

// Small pieces shared by several SRD entry types

export const AbilityScore = z.enum(['str', 'dex', 'con', 'int', 'wis', 'cha']);
export type AbilityScore = z.infer<typeof AbilityScore>;

// SRD text, one paragraph per rule: { title: "Speed 0", text: "Your Speed is 0..." }
export const Rule = z.strictObject({ title: z.string(), text: z.string() });
export type Rule = z.infer<typeof Rule>;

export const Rarity = z.enum(['common', 'uncommon', 'rare', 'very-rare', 'legendary', 'artifact']);
export type Rarity = z.infer<typeof Rarity>;

// What part of the SRD is imported (set in backend/src/services/srd/scope.ts)
export const Scope = z.strictObject({
  maxCharacterLevel: z.number().int().min(1).max(20),
  maxMagicItemRarity: Rarity,
  maxChallengeRating: z.number().min(0),
});
export type Scope = z.infer<typeof Scope>;

// Every entry has at least these two fields; `index` is its slug in the API
export const SrdEntry = z.object({ index: z.string().min(1), name: z.string().min(1) });
export type SrdEntry = z.infer<typeof SrdEntry>;

// "1d8", "8d6", "1d4+1", or a flat number like "1" (Blowgun)
export const dicePattern = /^\d+(d\d+)?([+-]\d+)?$/;
export const Dice = z.string().regex(dicePattern, 'dice like "2d6+3"');

export const positiveInt = () => z.number().int().positive();
export const count = () => z.number().int().nonnegative();

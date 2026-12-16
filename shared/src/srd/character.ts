import { z } from 'zod';
import { Action } from './actions';
import { AbilityScore, count, positiveInt, Rule } from './common';
import { Effect, FeatCategory } from './effects';

// Entries used to build a character: backgrounds, feats, species and classes

const Ref = z.strictObject({ index: z.string(), name: z.string() });

// One thing in an equipment package
export const EquipmentEntry = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('item'),
    index: z.string(),
    name: z.string(),
    count: positiveInt(),
    note: z.string().optional(),
  }),
  // "any Holy Symbol", "one Gaming Set": the player picks one item of the category
  z.strictObject({
    kind: z.literal('category'),
    index: z.string(),
    name: z.string(),
    count: positiveInt(),
  }),
  // One item from any of these categories (Monk: an Artisan's Tool or a Musical Instrument)
  z.strictObject({
    kind: z.literal('any-category'),
    categories: z.array(Ref),
    count: positiveInt(),
  }),
]);
export type EquipmentEntry = z.infer<typeof EquipmentEntry>;

export const EquipmentPackage = z.strictObject({ items: z.array(EquipmentEntry), gp: count() });
export type EquipmentPackage = z.infer<typeof EquipmentPackage>;

// "Choose A or B": the player takes exactly one package
const StartingEquipment = z.strictObject({
  description: z.string(),
  packages: z.array(EquipmentPackage),
});

export const Background = z.strictObject({
  index: z.string(),
  name: z.string(),
  // The three abilities the player can raise (+2/+1 or +1/+1/+1)
  abilityScores: z.array(AbilityScore),
  feat: z.strictObject({ index: z.string(), name: z.string(), note: z.string().optional() }),
  skillProficiencies: z.array(z.string()),
  toolProficiencies: z.array(z.string()),
  // Tool proficiency the player chooses, for example Soldier's gaming set
  toolProficiencyChoices: z.array(
    z.strictObject({
      choose: positiveInt(),
      description: z.string(),
      options: z.array(z.string()),
    }),
  ),
  equipment: StartingEquipment,
});
export type Background = z.infer<typeof Background>;

export const Feat = z.strictObject({
  index: z.string(),
  name: z.string(),
  // origin: from a background at level 1; general: from level 4; fighting-style: from a class
  // feature; epic-boon: level 19
  category: FeatCategory,
  prerequisites: z.strictObject({
    minLevel: positiveInt().optional(),
    // At least one of these scores must be reached ("Strength or Dexterity 13+")
    abilityScores: z
      .array(z.strictObject({ ability: AbilityScore, min: positiveInt() }))
      .optional(),
    // A class feature the character must have ("Fighting Style")
    feature: z.string().optional(),
  }),
  repeatable: z.boolean(),
  repeatableRule: z.string().optional(), // "...you must choose a different spell list each time."
  rules: z.array(Rule),
  effects: z.array(Effect),
});
export type Feat = z.infer<typeof Feat>;

export const Size = z.enum(['Small', 'Medium']);
export type Size = z.infer<typeof Size>;

export const Species = z.strictObject({
  index: z.string(),
  name: z.string(),
  creatureType: z.string(), // "Humanoid"
  // More than one: the player chooses (Human, Tiefling)
  sizes: z.array(Size).min(1),
  speed: positiveInt(),
  traits: z.array(z.string()),
  subspecies: z.array(z.string()),
});
export type Species = z.infer<typeof Species>;

export const Subspecies = z.strictObject({
  index: z.string(),
  name: z.string(),
  species: z.string(),
  // Dragonborn ancestors: damage type of the Breath Weapon and resistance
  damageType: z.string().optional(),
  // `level`: character level at which the trait is gained (lineage spells at 3 and 5)
  traits: z.array(z.strictObject({ index: z.string(), level: positiveInt() })),
});
export type Subspecies = z.infer<typeof Subspecies>;

export const Trait = z.strictObject({
  index: z.string(),
  name: z.string(),
  rules: z.array(Rule),
  // Passive mechanics; empty for traits only described in text
  effects: z.array(Effect),
  // Something the character does that needs rolls (Breath Weapon)
  action: Action.optional(),
});
export type Trait = z.infer<typeof Trait>;

const ProficiencyChoice = z.strictObject({
  choose: positiveInt(),
  description: z.string(),
  from: z.array(z.string()),
});

// `all`: every listed ability matters (Monk: Dexterity and Wisdom); `one`: either (Fighter)
const Need = z.enum(['all', 'one']);

export const ClassEntry = z.strictObject({
  index: z.string(),
  name: z.string(),
  hitDie: positiveInt(), // 12 for d12
  primaryAbilities: z.strictObject({ abilities: z.array(AbilityScore).min(1), need: Need }),
  savingThrows: z.array(AbilityScore),
  proficiencies: z.array(z.string()), // proficiency indexes, saving throws excluded
  proficiencyChoices: z.array(ProficiencyChoice),
  startingEquipment: StartingEquipment,
  multiclass: z.strictObject({
    prerequisites: z.array(z.strictObject({ ability: AbilityScore, min: positiveInt() })),
    need: Need,
    proficiencies: z.array(z.string()),
    proficiencyChoices: z.array(ProficiencyChoice),
  }),
  // full: Wizard, Cleric...; half: Paladin, Ranger; pact: Warlock (Pact Magic)
  spellcasting: z
    .strictObject({
      ability: AbilityScore,
      kind: z.enum(['full', 'half', 'pact']),
      fromLevel: positiveInt(),
    })
    .optional(),
  subclasses: z.array(z.string()),
});
export type ClassEntry = z.infer<typeof ClassEntry>;

export const Subclass = z.strictObject({
  index: z.string(),
  name: z.string(),
  class: z.string(),
  summary: z.string(),
  description: z.string(),
});
export type Subclass = z.infer<typeof Subclass>;

export const ClassLevel = z.strictObject({
  index: z.string(), // "wizard-3", or "champion-3" for subclass levels
  name: z.string(), // "Wizard 3"
  class: z.string(),
  subclass: z.string().optional(),
  level: positiveInt(),
  proficiencyBonus: positiveInt().optional(), // absent on subclass levels
  features: z.array(z.string()),
  // slots[0]: level 1 slots
  spellcasting: z
    .strictObject({ cantrips: count(), prepared: count(), slots: z.array(count()) })
    .optional(),
  // Class columns: { rageCount: 3, sneakAttack: "2d6", martialArtsDie: "1d6", ... }
  columns: z.record(z.string(), z.union([z.number(), z.string()])),
});
export type ClassLevel = z.infer<typeof ClassLevel>;

export const ClassFeature = z.strictObject({
  index: z.string(),
  name: z.string(),
  class: z.string(),
  subclass: z.string().optional(),
  level: positiveInt(),
  rules: z.array(Rule),
  effects: z.array(Effect),
});
export type ClassFeature = z.infer<typeof ClassFeature>;

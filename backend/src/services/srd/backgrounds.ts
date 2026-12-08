// Turns the raw SRD 5.2 backgrounds (5e-bits/5e-database format) into Juanderer's own shape.
// Pure functions only: no file or database access, so it is easy to test.

export type AbilityScore = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

// One thing in an equipment package
export type EquipmentEntry =
  | { kind: 'item'; index: string; name: string; count: number; note?: string }
  // "any Holy Symbol", "one Gaming Set": the player picks one item of the category
  | { kind: 'category'; index: string; name: string; count: number }
  // One item from any of these categories (Monk: an Artisan's Tool or a Musical Instrument)
  | { kind: 'any-category'; categories: { index: string; name: string }[]; count: number };

export interface EquipmentPackage {
  items: EquipmentEntry[];
  gp: number;
}

export interface Background {
  index: string;
  name: string;
  // The three abilities the player can raise (+2/+1 or +1/+1/+1)
  abilityScores: AbilityScore[];
  feat: { index: string; name: string; note?: string };
  skillProficiencies: string[];
  toolProficiencies: string[];
  // Tool proficiency the player chooses, for example Soldier's gaming set
  toolProficiencyChoices: { choose: number; description: string; options: string[] }[];
  // "Choose A or B": the player takes exactly one package
  equipment: { description: string; packages: EquipmentPackage[] };
}

// --- Raw format, only the fields we read ---

interface RawRef {
  index: string;
  name: string;
  url: string;
  note?: string;
}

export type RawEquipmentOption =
  | { option_type: 'counted_reference'; count: number; of: RawRef }
  | { option_type: 'money'; count: number; unit: string }
  | {
      option_type: 'choice';
      choice: {
        choose: number;
        from:
          | { option_set_type: 'equipment_category'; equipment_category: RawRef }
          | { option_set_type: 'options_array'; options: RawEquipmentOption[] };
      };
    }
  | { option_type: 'multiple'; items: RawEquipmentOption[] };

interface RawBackground {
  index: string;
  name: string;
  ability_scores: RawRef[];
  feat: RawRef;
  proficiencies: RawRef[];
  proficiency_choices?: {
    desc: string;
    choose: number;
    from: { options: { item: RawRef }[] };
  }[];
  equipment_options: {
    desc: string;
    choose: number;
    from: { options: RawEquipmentOption[] };
  }[];
}

// Gaps in the source data, checked against the SRD 5.2 text
const featNoteFixes: Record<string, string> = {
  sage: 'Wizard', // "Magic Initiate (Wizard)", the source only has the note on Acolyte
};

export const abilityScoreIndexes: AbilityScore[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

function toAbilityScore(ref: RawRef): AbilityScore {
  const value = ref.index as AbilityScore;
  if (!abilityScoreIndexes.includes(value)) throw new Error(`unknown ability score "${ref.index}"`);
  return value;
}

// "skill-insight" -> "insight", "tool-thieves-tools" -> "thieves-tools"
function stripPrefix(index: string, prefix: string): string {
  return index.slice(prefix.length);
}

export function toPackage(option: RawEquipmentOption): EquipmentPackage {
  const result: EquipmentPackage = { items: [], gp: 0 };
  const entries = option.option_type === 'multiple' ? option.items : [option];

  for (const entry of entries) {
    switch (entry.option_type) {
      case 'money':
        if (entry.unit !== 'gp') throw new Error(`unsupported currency "${entry.unit}"`);
        result.gp += entry.count;
        break;
      case 'counted_reference': {
        const { index, name, url, note } = entry.of;
        // The source points some entries at a category instead of an item (Holy Symbols)
        if (url.includes('/equipment-categories/')) {
          result.items.push({ kind: 'category', index, name, count: entry.count });
        } else {
          result.items.push({
            kind: 'item',
            index,
            name,
            count: entry.count,
            ...(note && { note }),
          });
        }
        break;
      }
      case 'choice': {
        const { from } = entry.choice;
        if (from.option_set_type === 'equipment_category') {
          const { index, name } = from.equipment_category;
          result.items.push({ kind: 'category', index, name, count: entry.choice.choose });
        } else {
          // A choice between categories: each option is itself a category choice
          const categories = from.options.map((o) => {
            if (
              o.option_type !== 'choice' ||
              o.choice.from.option_set_type !== 'equipment_category'
            ) {
              throw new Error('unsupported equipment choice');
            }
            const { index, name } = o.choice.from.equipment_category;
            return { index, name };
          });
          result.items.push({ kind: 'any-category', categories, count: entry.choice.choose });
        }
        break;
      }
      case 'multiple':
        throw new Error('nested equipment packages are not supported');
    }
  }
  return result;
}

export function parseBackground(raw: RawBackground): Background {
  const skills = raw.proficiencies.filter((p) => p.index.startsWith('skill-'));
  const tools = raw.proficiencies.filter((p) => p.index.startsWith('tool-'));
  if (skills.length + tools.length !== raw.proficiencies.length) {
    throw new Error(`${raw.index}: proficiency that is neither a skill nor a tool`);
  }
  if (raw.equipment_options.length !== 1) {
    throw new Error(`${raw.index}: expected exactly one equipment choice`);
  }
  const [equipment] = raw.equipment_options;
  const featNote = raw.feat.note ?? featNoteFixes[raw.index];

  return {
    index: raw.index,
    name: raw.name,
    abilityScores: raw.ability_scores.map(toAbilityScore),
    feat: { index: raw.feat.index, name: raw.feat.name, ...(featNote && { note: featNote }) },
    skillProficiencies: skills.map((p) => stripPrefix(p.index, 'skill-')),
    toolProficiencies: tools.map((p) => stripPrefix(p.index, 'tool-')),
    toolProficiencyChoices: (raw.proficiency_choices ?? []).map((choice) => ({
      choose: choice.choose,
      description: choice.desc,
      options: choice.from.options.map((o) => stripPrefix(o.item.index, 'tool-')),
    })),
    equipment: {
      description: equipment.desc,
      packages: equipment.from.options.map(toPackage),
    },
  };
}

export function parseBackgrounds(raw: unknown): Background[] {
  if (!Array.isArray(raw)) throw new Error('backgrounds file must contain an array');
  return (raw as RawBackground[]).map(parseBackground);
}

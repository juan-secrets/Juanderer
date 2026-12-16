// What the glossary shows for each category: menu group, list subtitle and quick filters
import { challengeRating, humanize, spellLevel } from './format';
import type { ClassEntry, Entry, Equipment, MagicItem, Monster, Spell } from './types';

export interface Filter {
  label: string;
  matches: (entry: Entry) => boolean;
}

export interface GlossaryCategory {
  name: string; // /api/srd/<name>
  label: string;
  // Short line under each entry in the results list
  subtitle?: (entry: Entry) => string;
  filters?: Filter[];
}

const levelFilter = (level: number): Filter => ({
  label: level === 0 ? 'Cantrips' : spellLevel(level),
  matches: (e) => (e as unknown as Spell).level === level,
});

const crFilter = (label: string, min: number, max: number): Filter => ({
  label,
  matches: (e) => {
    const cr = (e as unknown as Monster).challengeRating;
    return cr >= min && cr <= max;
  },
});

const rarityFilter = (label: string): Filter => ({
  label,
  matches: (e) => (e as unknown as MagicItem).rarity === label.toLowerCase(),
});

export const groups: { label: string; categories: GlossaryCategory[] }[] = [
  {
    label: 'Your character',
    categories: [
      {
        name: 'species',
        label: 'Species',
        subtitle: (e) => `${(e.sizes as string[]).join(' or ')} · ${e.speed} ft`,
      },
      {
        name: 'classes',
        label: 'Classes',
        subtitle: (e) => `d${(e as unknown as ClassEntry).hitDie}`,
      },
      { name: 'subclasses', label: 'Subclasses', subtitle: (e) => humanize(String(e.class)) },
      { name: 'backgrounds', label: 'Backgrounds' },
      { name: 'feats', label: 'Feats', subtitle: (e) => String(e.category).replace('-', ' ') },
    ],
  },
  {
    label: 'Magic & gear',
    categories: [
      {
        name: 'spells',
        label: 'Spells',
        subtitle: (e) => {
          const s = e as unknown as Spell;
          return `${spellLevel(s.level)} · ${s.school}${s.monsterOnly ? ' · monsters' : ''}`;
        },
        filters: [0, 1, 2, 3].map(levelFilter),
      },
      {
        name: 'equipment',
        label: 'Equipment',
        subtitle: (e) => {
          const item = e as unknown as Equipment;
          return `${item.cost.amount} ${item.cost.unit}`;
        },
        filters: [
          { label: 'Weapons', matches: (e) => Boolean((e as unknown as Equipment).weapon) },
          { label: 'Armor', matches: (e) => Boolean((e as unknown as Equipment).armor) },
          { label: 'Tools', matches: (e) => Boolean((e as unknown as Equipment).tool) },
        ],
      },
      {
        name: 'magic-items',
        label: 'Magic items',
        subtitle: (e) => String(e.rarity).replace('-', ' '),
        filters: ['Common', 'Uncommon', 'Rare', 'Varies'].map(rarityFilter),
      },
    ],
  },
  {
    label: 'Rules',
    categories: [
      { name: 'conditions', label: 'Conditions' },
      {
        name: 'monsters',
        label: 'Monsters',
        subtitle: (e) => `CR ${challengeRating((e as unknown as Monster).challengeRating)}`,
        filters: [crFilter('CR 0–1', 0, 1), crFilter('CR 2–4', 2, 4), crFilter('CR 5–8', 5, 8)],
      },
      { name: 'skills', label: 'Skills', subtitle: (e) => String(e.ability).toUpperCase() },
      { name: 'ability-scores', label: 'Ability scores' },
      { name: 'damage-types', label: 'Damage types' },
      { name: 'weapon-properties', label: 'Weapon properties' },
      { name: 'weapon-masteries', label: 'Weapon masteries' },
      { name: 'languages', label: 'Languages', subtitle: (e) => (e.rare ? 'Rare' : 'Standard') },
    ],
  },
];

export const glossaryCategories = groups.flatMap((g) => g.categories);

export function findGlossaryCategory(name: string | undefined): GlossaryCategory {
  return glossaryCategories.find((c) => c.name === name) ?? glossaryCategories[0];
}

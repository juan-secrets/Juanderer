import { describe, expect, it } from 'vitest';
import type {
  AbilityScoreEntry,
  Action,
  Background,
  ClassEntry,
  ClassFeature,
  ClassLevel,
  Effect,
  Equipment,
  EquipmentCategory,
  EquipmentPackage,
  Feat,
  MagicItem,
  Monster,
  MonsterAction,
  Proficiency,
  Skill,
  Species,
  Spell,
  Subclass,
  Subspecies,
} from 'juanderer-shared';
import { categories } from './categories';
import { checkEntries, parseAll } from './importer';

const all = parseAll();
const parsed = Object.fromEntries(all.map((c) => [c.name, c.entries]));
const indexes = (category: string) => new Set(parsed[category].map((e) => e.index));

// Every item and category of starting equipment exists
function checkPackages(packages: EquipmentPackage[]) {
  for (const entry of packages.flatMap((p) => p.items)) {
    if (entry.kind === 'item') expect(indexes('equipment')).toContain(entry.index);
    else if (entry.kind === 'category')
      expect(indexes('equipment-categories')).toContain(entry.index);
    else
      for (const c of entry.categories) expect(indexes('equipment-categories')).toContain(c.index);
  }
}

// Every effect, including those inside option choices (Divine Order: Protector...)
function allEffects(effects: Effect[]): Effect[] {
  return effects.flatMap((e) =>
    e.type === 'option-choice' ? [e, ...e.options.flatMap((o) => allEffects(o.effects))] : [e],
  );
}

describe('every SRD data file', () => {
  it('leaves out only what is above level 5, Rare or CR 8, and the magic item categories', () => {
    const skipped = Object.fromEntries(
      all.filter((c) => c.skipped).map((c) => [c.name, c.skipped]),
    );
    expect(skipped).toEqual({
      feats: 7,
      'equipment-categories': 5,
      spells: 142,
      'class-levels': 215,
      'class-features': 111,
      'magic-items': 87,
      monsters: 63,
    });
  });

  it('parses, with one file per category', () => {
    expect(Object.keys(parsed)).toEqual(categories.map((c) => c.name));
    for (const entries of Object.values(parsed)) expect(entries.length).toBeGreaterThan(0);
  });

  // Entries point to each other by index: a typo would break the rules engine silently
  it('only points to entries that exist', () => {
    const skills = indexes('skills');
    const abilities = indexes('ability-scores');

    for (const a of parsed['ability-scores'] as AbilityScoreEntry[]) {
      for (const skill of a.skills) expect(skills).toContain(skill);
    }
    for (const s of parsed.skills as Skill[]) expect(abilities).toContain(s.ability);
    const feats = new Map((parsed.feats as Feat[]).map((f) => [f.index, f]));
    for (const b of parsed.backgrounds as Background[]) {
      for (const ability of b.abilityScores) expect(abilities).toContain(ability);
      for (const skill of b.skillProficiencies) expect(skills).toContain(skill);

      // A background gives an origin feat; Magic Initiate (Cleric) must offer the Cleric list
      const feat = feats.get(b.feat.index);
      expect(feat?.category).toBe('origin');
      if (b.feat.note) {
        const spells = feat?.effects.find((e) => e.type === 'learn-spells');
        expect(spells?.lists).toContain(b.feat.note.toLowerCase());
      }
    }
  });

  it('links species, subspecies and traits both ways', () => {
    const traits = indexes('traits');
    const used = new Set<string>();
    const speciesList = parsed.species as Species[];

    for (const s of speciesList) {
      for (const t of s.traits) {
        expect(traits).toContain(t);
        used.add(t);
      }
    }
    for (const sub of parsed.subspecies as Subspecies[]) {
      const species = speciesList.find((s) => s.index === sub.species);
      expect(species?.subspecies).toContain(sub.index);
      if (sub.damageType) expect(indexes('damage-types')).toContain(sub.damageType);
      for (const t of sub.traits) {
        expect(traits).toContain(t.index);
        used.add(t.index);
      }
    }
    // No trait is left unused
    expect([...traits].filter((t) => !used.has(t))).toEqual([]);
  });

  it('only has effects that point to existing entries', () => {
    const effects = Object.values(parsed)
      .flat()
      .flatMap((e) => ('effects' in e ? (e.effects as Effect[]) : []));
    const conditions = indexes('conditions');
    const damageTypes = indexes('damage-types');
    const skills = indexes('skills');

    for (const e of effects) {
      if (e.type === 'includes' || e.type === 'condition-immunity') {
        expect(conditions).toContain(e.condition);
      }
      if (e.type === 'roll-mode' && e.condition) expect(conditions).toContain(e.condition);
      if (e.type === 'resistance' && e.damage !== 'all') expect(damageTypes).toContain(e.damage);
      if (e.type === 'proficiency-choice' && e.from) {
        for (const skill of e.from) expect(skills).toContain(skill);
      }
    }
  });

  it('links equipment to its categories, properties and other items', () => {
    const items = indexes('equipment');
    const categories = parsed['equipment-categories'] as EquipmentCategory[];
    const categoryIndexes = indexes('equipment-categories');

    for (const c of categories) {
      for (const i of c.items) expect(items).toContain(i);
    }
    for (const e of parsed.equipment as Equipment[]) {
      for (const c of e.categories) {
        expect(categoryIndexes).toContain(c);
        expect(categories.find((x) => x.index === c)?.items).toContain(e.index);
      }
      if (e.weapon) {
        expect(indexes('damage-types')).toContain(e.weapon.damage.type);
        expect(indexes('weapon-masteries')).toContain(e.weapon.mastery);
        for (const p of e.weapon.properties) expect(indexes('weapon-properties')).toContain(p);
        if (e.weapon.ammunition) expect(items).toContain(e.weapon.ammunition);
      }
      for (const c of e.contents ?? []) expect(items).toContain(c.item);
      for (const c of e.tool?.crafts ?? []) expect(items).toContain(c);
      if (e.storage) expect(items).toContain(e.storage);
    }
  });

  it('only has proficiencies for things that exist', () => {
    for (const p of parsed.proficiencies as Proficiency[]) {
      expect(indexes(p.grants.category)).toContain(p.grants.index);
    }
  });

  it('only gives backgrounds equipment and tools that exist', () => {
    const items = indexes('equipment');
    for (const b of parsed.backgrounds as Background[]) {
      for (const tool of b.toolProficiencies) expect(items).toContain(tool);
      for (const choice of b.toolProficiencyChoices) {
        for (const tool of choice.options) expect(items).toContain(tool);
      }
      checkPackages(b.equipment.packages);
    }
  });

  it('only has actions that point to existing entries', () => {
    const actions = Object.values(parsed)
      .flat()
      .flatMap((e) => ('action' in e && e.action ? [e.action as Action] : []));
    expect(actions.length).toBeGreaterThan(100);
    for (const a of actions) {
      for (const d of a.damage ?? []) {
        for (const type of d.typeChoices ?? [d.type])
          expect(indexes('damage-types')).toContain(type);
      }
      for (const c of a.conditions ?? []) expect(indexes('conditions')).toContain(c);
    }
  });

  it('only gives lineage spells that exist, in a known school', () => {
    const spells = indexes('spells');
    for (const e of Object.values(parsed).flat()) {
      for (const effect of 'effects' in e ? (e.effects as Effect[]) : []) {
        if (effect.type === 'innate-spell') expect(spells).toContain(effect.spell);
      }
    }
    for (const s of parsed.spells as Spell[]) {
      expect(indexes('magic-schools')).toContain(s.school);
    }
  });

  it('links classes, subclasses, levels and features both ways', () => {
    const classes = parsed.classes as ClassEntry[];
    const subclasses = parsed.subclasses as Subclass[];
    const levels = parsed['class-levels'] as ClassLevel[];
    const features = parsed['class-features'] as ClassFeature[];
    const proficiencies = indexes('proficiencies');

    for (const c of classes) {
      for (const p of [...c.proficiencies, ...c.multiclass.proficiencies])
        expect(proficiencies).toContain(p);
      for (const choice of [...c.proficiencyChoices, ...c.multiclass.proficiencyChoices]) {
        for (const p of choice.from) expect(proficiencies).toContain(p);
      }
      checkPackages(c.startingEquipment.packages);
      for (const s of c.subclasses)
        expect(subclasses.find((x) => x.index === s)?.class).toBe(c.index);
    }
    for (const s of subclasses)
      expect(classes.find((c) => c.index === s.class)?.subclasses).toContain(s.index);

    // Every feature is listed by the level row of its class (or subclass) and level, once
    const listed = levels.flatMap((l) => l.features.map((f) => ({ feature: f, level: l })));
    for (const f of features) {
      const rows = listed.filter((x) => x.feature === f.index);
      expect(rows, f.index).toHaveLength(1);
      expect(rows[0].level).toMatchObject({ class: f.class, level: f.level });
      expect(rows[0].level.subclass).toBe(f.subclass);
    }
    for (const { feature } of listed) expect(indexes('class-features')).toContain(feature);
  });

  it('only has spells, feats and choices that point to existing classes', () => {
    const classes = indexes('classes');
    for (const s of parsed.spells as Spell[])
      for (const c of s.classes) expect(classes).toContain(c);
    for (const f of parsed.feats as Feat[]) {
      for (const e of f.effects) {
        if (e.type === 'learn-spells') for (const c of e.lists) expect(classes).toContain(c);
      }
    }
  });

  it('only has class feature effects that point to existing entries', () => {
    const levels = parsed['class-levels'] as ClassLevel[];
    for (const f of parsed['class-features'] as ClassFeature[]) {
      for (const e of allEffects(f.effects)) {
        if (e.type === 'always-prepared') {
          for (const s of e.spells) expect(indexes('spells')).toContain(s);
        }
        if (e.type === 'proficiency') expect(indexes('proficiencies')).toContain(e.proficiency);
        if (e.type === 'language') expect(indexes('languages')).toContain(e.language);
        const skills =
          e.type === 'roll-mode'
            ? e.skills
            : e.type === 'expertise-choice' || e.type === 'proficiency-choice'
              ? e.from
              : undefined;
        for (const s of skills ?? []) expect(indexes('skills')).toContain(s);

        // A value read from the class table must name one of its columns
        const value =
          e.type === 'speed-bonus'
            ? e.value
            : e.type === 'weapon-mastery-choice'
              ? e.count
              : undefined;
        if (typeof value === 'object') {
          const row = levels.find((l) => l.class === f.class && !l.subclass && l.level === f.level);
          expect(row?.columns, `${f.index}: ${value.column}`).toHaveProperty(value.column);
        }
      }
    }
  });

  it('links magic items and their variants both ways', () => {
    const items = parsed['magic-items'] as MagicItem[];
    for (const i of items) {
      for (const v of i.variants ?? []) {
        expect(items.find((x) => x.index === v)?.variantOf).toBe(i.index);
      }
      if (i.variantOf)
        expect(items.find((x) => x.index === i.variantOf)?.variants).toContain(i.index);
      // Rarity varies: either forms to choose from, or variants, or text for the GM
      if (i.rarity !== 'varies') expect(i.forms).toBeUndefined();
    }
  });

  it('only has monsters that point to existing entries', () => {
    const monsters = parsed.monsters as Monster[];
    const spells = parsed.spells as Spell[];
    const damageTypes = indexes('damage-types');
    for (const m of monsters) {
      const all: MonsterAction[] = [
        ...m.traits,
        ...m.actions,
        ...m.bonusActions,
        ...m.reactions,
        ...m.legendaryActions,
      ];
      for (const a of all) {
        for (const d of a.damage ?? []) expect(damageTypes).toContain(d.type);
        for (const c of a.conditions ?? []) expect(indexes('conditions')).toContain(c);
        for (const s of a.spellcasting?.spells ?? []) expect(indexes('spells')).toContain(s.spell);
        // A multiattack names actions of the same monster, or a spell it casts (the Dryad's
        // includes casting Charm Monster)
        const m3 = a.multiattack;
        const named = !m3
          ? []
          : 'attacks' in m3
            ? m3.attacks.map((x) => x.action)
            : 'from' in m3
              ? m3.from
              : m3.routines.flat().map((x) => x.action);
        const spellsCast = all.flatMap((x) => x.spellcasting?.spells.map((sp) => sp.spell) ?? []);
        for (const name of named) {
          const known =
            all.some((x) => x.name.toLowerCase() === name.toLowerCase()) ||
            spellsCast.includes(name.toLowerCase().replace(/ /g, '-'));
          expect(known, `${m.index}: ${name}`).toBe(true);
        }
      }
      for (const c of m.conditionImmunities) expect(indexes('conditions')).toContain(c);
      for (const a of m.armor ?? []) expect(indexes('equipment')).toContain(a);
      for (const f of m.forms ?? []) expect(indexes('monsters')).toContain(f);
      for (const t of [...m.damageResistances, ...m.damageVulnerabilities, ...m.damageImmunities]) {
        // Only exception: the Half-Dragon's type chosen by the GM
        if (!t.startsWith('damage type chosen')) expect(damageTypes).toContain(t);
      }
    }
    // Spells above 3rd level are only there for monsters
    const monsterSpells = new Set(
      monsters.flatMap((m) =>
        [...m.traits, ...m.actions, ...m.bonusActions].flatMap(
          (a) => a.spellcasting?.spells.map((s) => s.spell) ?? [],
        ),
      ),
    );
    for (const s of spells.filter((x) => x.monsterOnly)) expect(monsterSpells).toContain(s.index);
    expect(spells.filter((x) => x.monsterOnly)).toHaveLength(14);
  });
});

describe('shared schemas', () => {
  it('checks every entry against the shape the API promises', () => {
    const goblin = parsed.monsters.find((m) => m.index === 'goblin-warrior')!;
    expect(() => checkEntries('monsters', [goblin])).not.toThrow();
    expect(() => checkEntries('monsters', [{ ...goblin, hitPoints: '7' } as never])).toThrow(
      'monsters: "goblin-warrior" does not match its shared schema (hitPoints)',
    );
    expect(() =>
      checkEntries('skills', [{ index: 'luck', name: 'Luck', extra: 1 } as never]),
    ).toThrow(/"luck" does not match its shared schema/);
  });
});

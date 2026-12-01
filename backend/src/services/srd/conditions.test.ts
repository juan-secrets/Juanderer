import { describe, expect, it } from 'vitest';
import { parseConditions, parseRules, type Condition } from './conditions';
import { readDataFile } from './importer';

const raw = readDataFile('conditions.json');
const effects = readDataFile('condition-effects.json');
const conditions = parseConditions(raw, effects);
const byIndex = Object.fromEntries(conditions.map((c) => [c.index, c])) as Record<
  string,
  Condition
>;

describe('SRD conditions', () => {
  it('has the 15 conditions, each with rules text and mechanical effects', () => {
    expect(conditions).toHaveLength(15);
    for (const c of conditions) {
      expect(c.rules.length).toBeGreaterThan(0);
      expect(c.effects.length).toBeGreaterThan(0);
    }
  });

  it('splits the text into titled rules', () => {
    expect(byIndex.grappled.rules.map((r) => r.title)).toEqual([
      'Speed 0',
      'Attacks Affected',
      'Movable',
    ]);
  });

  it('removes the paragraphs the source repeats (Petrified)', () => {
    const titles = byIndex.petrified.rules.map((r) => r.title);
    expect(titles).toHaveLength(new Set(titles).size);
  });

  it('repairs the broken paragraph of Unconscious', () => {
    const inert = byIndex.unconscious.rules.find((r) => r.title === 'Inert');
    expect(inert?.text).toMatch(
      /drop whatever you're holding\. When this condition ends, you remain Prone\.$/,
    );
    expect(byIndex.unconscious.rules.every((r) => !r.text.includes('**'))).toBe(true);
  });

  it('describes Prone attacks by distance', () => {
    expect(byIndex.prone.effects).toContainEqual({
      type: 'roll-mode',
      roll: 'attack',
      mode: 'advantage',
      who: 'attackers',
      when: 'attacker-within-5ft',
    });
  });

  it('lets Exhaustion stack up to death at level 6', () => {
    expect(byIndex.exhaustion.levels).toEqual({ max: 6, deathAt: 6, longRestRemoves: 1 });
  });

  it('only includes conditions that exist', () => {
    const included = conditions.flatMap((c) =>
      c.effects.flatMap((e) => (e.type === 'includes' ? [e.condition] : [])),
    );
    expect(included.sort()).toEqual([
      'incapacitated',
      'incapacitated',
      'incapacitated',
      'incapacitated',
      'prone',
    ]);
  });
});

describe('condition effects file (bad input)', () => {
  const one = [
    { index: 'dazed', name: 'Dazed', description: 'While dazed:\n**Slow.** You are slow.' },
  ];

  it('rejects an unknown effect type', () => {
    expect(() => parseConditions(one, { dazed: { effects: [{ type: 'fly' }] } })).toThrow(
      'dazed: invalid effect',
    );
  });

  it('rejects a roll-mode with a typo', () => {
    const effect = { type: 'roll-mode', roll: 'atack', mode: 'advantage', who: 'self' };
    expect(() => parseConditions(one, { dazed: { effects: [effect] } })).toThrow('invalid effect');
  });

  it('rejects a condition without effects, and effects without a condition', () => {
    expect(() => parseConditions(one, {})).toThrow('no entry in condition-effects.json');
    expect(() =>
      parseConditions(one, { dazed: { effects: [] }, confused: { effects: [] } }),
    ).toThrow('unknown condition "confused"');
  });

  it('rejects an included condition that does not exist', () => {
    const effect = { type: 'includes', condition: 'asleep' };
    expect(() => parseConditions(one, { dazed: { effects: [effect] } })).toThrow(
      'refers to unknown condition "asleep"',
    );
  });

  it('rejects text it cannot split into rules', () => {
    expect(() => parseRules('Intro\nno bold title here')).toThrow('cannot read condition rule');
  });
});

import { describe, expect, it } from 'vitest';
import type { Feat } from 'juanderer-shared';
import { parseFeats } from './feats';
import { readDataFile } from './importer';
import { scope } from './scope';

const raw = readDataFile('feats.json');
const effects = readDataFile('feat-effects.json');
const feats = parseFeats(raw, effects, scope);
const byIndex = Object.fromEntries(feats.map((f) => [f.index, f])) as Record<string, Feat>;

describe('SRD feats (levels 1 to 5)', () => {
  it('keeps the 10 feats available up to level 5 and leaves out the Epic Boons', () => {
    expect(feats).toHaveLength(10);
    expect(feats.some((f) => f.category === 'epic-boon')).toBe(false);
  });

  it('imports the Epic Boons too once the scope reaches level 20', () => {
    const epicEffects = Object.fromEntries(
      (raw as { index: string }[]).map((f) => [f.index, { effects: [] }]),
    );
    expect(parseFeats(raw, epicEffects, { ...scope, maxCharacterLevel: 20 })).toHaveLength(17);
  });

  it('reads the prerequisites', () => {
    expect(byIndex.alert.prerequisites).toEqual({});
    expect(byIndex['ability-score-improvement'].prerequisites).toEqual({ minLevel: 4 });
    expect(byIndex.archery.prerequisites).toEqual({ feature: 'Fighting Style' });
    expect(byIndex.grappler.prerequisites).toEqual({
      minLevel: 4,
      abilityScores: [
        { ability: 'str', min: 13 },
        { ability: 'dex', min: 13 },
      ],
    });
  });

  it('knows which feats can be taken more than once', () => {
    expect(byIndex.skilled).toMatchObject({ repeatable: true });
    expect(byIndex.skilled).not.toHaveProperty('repeatableRule');
    expect(byIndex['magic-initiate'].repeatableRule).toBe(
      'you must choose a different spell list each time.',
    );
    expect(byIndex.alert.repeatable).toBe(false);
  });

  it('splits the text into rules, or keeps a single rule when it has no titles', () => {
    expect(byIndex.alert.rules.map((r) => r.title)).toEqual([
      'Initiative Proficiency',
      'Initiative Swap',
    ]);
    expect(byIndex['savage-attacker'].rules).toEqual([
      { title: 'Savage Attacker', text: expect.stringMatching(/^You've trained/) },
    ]);
  });

  it('describes the choices a player makes', () => {
    expect(byIndex['ability-score-improvement'].effects).toEqual([
      { type: 'ability-increase', amounts: [[2], [1, 1]], max: 20 },
    ]);
    expect(byIndex.skilled.effects).toEqual([
      { type: 'proficiency-choice', count: 3, kinds: ['skill', 'tool'] },
    ]);
  });
});

describe('feat effects file (bad input)', () => {
  const one = [{ index: 'lucky', name: 'Lucky', type: 'origin', description: 'Be lucky.' }];

  it('rejects a feat without effects, and effects for a feat that is not imported', () => {
    expect(() => parseFeats(one, {}, scope)).toThrow('no entry in feat-effects.json');
    expect(() =>
      parseFeats(one, { lucky: { effects: [] }, tough: { effects: [] } }, scope),
    ).toThrow('"tough" is not an imported feat');
  });

  it('rejects an invalid choice', () => {
    const effect = { type: 'ability-increase', amounts: [[]], max: 20 };
    expect(() => parseFeats(one, { lucky: { effects: [effect] } }, scope)).toThrow(
      'lucky: invalid effect',
    );
  });

  it('rejects an unknown feat type', () => {
    const odd = [{ ...one[0], type: 'mythic' }];
    expect(() => parseFeats(odd, { lucky: { effects: [] } }, scope)).toThrow(
      'unknown feat type "mythic"',
    );
  });
});

import { describe, expect, it } from 'vitest';
import { buildTermIndex, splitLinks, type TextPart } from './links';

const terms = buildTermIndex([
  { category: 'magic-items', entries: [{ index: 'ammunition', name: 'Ammunition' }] },
  {
    category: 'conditions',
    entries: [
      { index: 'prone', name: 'Prone' },
      { index: 'charmed', name: 'Charmed' },
    ],
  },
  {
    category: 'spells',
    entries: [
      { index: 'sleep', name: 'Sleep' },
      { index: 'magic-missile', name: 'Magic Missile' },
      { index: 'light', name: 'Light' },
    ],
  },
  { category: 'feats', entries: [{ index: 'defense', name: 'Defense' }] },
  { category: 'classes', entries: [{ index: 'bard', name: 'Bard' }] },
]);

// Writes links as [name](category/index) to compare whole texts at once
function show(parts: TextPart[]): string {
  return parts
    .map((p) => (typeof p === 'string' ? p : `[${p.text}](${p.target.category}/${p.target.index})`))
    .join('');
}

describe('links between glossary entries', () => {
  it('links the names of other entries in a text', () => {
    expect(show(splitLinks('The target has the Prone condition.', terms))).toBe(
      'The target has the [Prone](conditions/prone) condition.',
    );
  });

  it('matches longer names and whole capitalized words only', () => {
    expect(show(splitLinks('Magic Missile hits. A prone target, Proneness, Sleepy.', terms))).toBe(
      '[Magic Missile](spells/magic-missile) hits. A prone target, Proneness, Sleepy.',
    );
  });

  it('links each entry once per text, and never to itself', () => {
    const text = 'Prone again and Prone.';
    expect(show(splitLinks(text, terms))).toBe('[Prone](conditions/prone) again and Prone.');
    expect(splitLinks(text, terms, { category: 'conditions', index: 'prone' })).toEqual([text]);
  });

  it('skips a one-word name that is part of a longer one', () => {
    expect(show(splitLinks('It uses Sleep Breath. Patient Defense.', terms))).toBe(
      'It uses Sleep Breath. Patient Defense.',
    );
    expect(show(splitLinks('While Charmed, at Bard level 3.', terms))).toBe(
      'While [Charmed](conditions/charmed), at [Bard](classes/bard) level 3.',
    );
  });

  it('ignores names that are also everyday rules words', () => {
    expect(show(splitLinks('Bright Light. Light. Ammunition.', terms))).toBe(
      'Bright Light. Light. Ammunition.',
    );
  });

  it('keeps the text as it is when nothing can be linked', () => {
    expect(splitLinks('Nothing here.', buildTermIndex([]))).toEqual(['Nothing here.']);
  });
});

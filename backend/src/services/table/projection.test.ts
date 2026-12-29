import { Scene } from 'juanderer-shared';
import { describe, expect, it } from 'vitest';
import { projectForPlayers } from './projection';

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

function element(id: number, layer: 'background' | 'decor' | 'gm') {
  return { id: uuid(id), layer, imageUrl: `/${layer}.png`, x: 0, y: 0, width: 70, height: 70 };
}

function token(id: number, extra: Record<string, unknown> = {}) {
  return {
    id: uuid(id),
    name: 'Vampire (disguised)',
    imageUrl: null,
    source: { kind: 'monster', monsterId: 'vampire' },
    side: 'enemy',
    cell: { col: 3, row: 2 },
    ...extra,
  };
}

// A full scene, as the GM sees it, with one piece of every kind of hidden data
function gmScene(): Scene {
  return Scene.parse({
    id: uuid(1),
    campaignId: uuid(2),
    map: {
      id: uuid(3),
      campaignId: uuid(2),
      name: 'Crypt',
      width: 1400,
      height: 1000,
      grid: { type: 'square', cellSize: 70 },
      background: { url: '/maps/crypt.png', width: 1400, height: 1000 },
      elements: [element(10, 'background'), element(11, 'decor'), element(12, 'gm')],
      walls: [{ id: uuid(20), a: { x: 0, y: 0 }, b: { x: 700, y: 0 } }],
      doors: [{ id: uuid(21), a: { x: 700, y: 0 }, b: { x: 700, y: 70 } }],
    },
    tokens: [
      token(30, { playerName: 'Old woman' }),
      token(31, { hidden: true, name: 'Assassin in ambush' }),
    ],
    fog: { explored: [{ col: 3, row: 2 }] },
  });
}

const visible = [{ col: 3, row: 2 }];

describe('projectForPlayers', () => {
  it('keeps what the players may see of the map', () => {
    const { map } = projectForPlayers(gmScene(), visible);
    expect(map).toMatchObject({
      name: 'Crypt',
      width: 1400,
      height: 1000,
      grid: { type: 'square', cellSize: 70 },
      background: { url: '/maps/crypt.png' },
    });
  });

  it('removes the gm layer and keeps the background and decor', () => {
    const { map } = projectForPlayers(gmScene(), visible);
    expect(map.elements.map((e) => e.layer)).toEqual(['background', 'decor']);
  });

  it('sends no walls or doors', () => {
    const { map } = projectForPlayers(gmScene(), visible);
    expect(map).not.toHaveProperty('walls');
    expect(map).not.toHaveProperty('doors');
  });

  it('removes the tokens hidden by the gm', () => {
    const { tokens } = projectForPlayers(gmScene(), visible);
    expect(tokens.map((t) => t.id)).toEqual([uuid(30)]);
  });

  it('removes the private fields of the tokens', () => {
    const [shown] = projectForPlayers(gmScene(), visible).tokens;
    expect(shown).toEqual({
      id: uuid(30),
      name: 'Old woman',
      imageUrl: null,
      side: 'enemy',
      size: 'medium',
      cell: { col: 3, row: 2 },
    });
  });

  it('sends the fog without the autoReveal setting, with the visible cells', () => {
    const { fog } = projectForPlayers(gmScene(), visible);
    expect(fog).toEqual({ enabled: true, explored: [{ col: 3, row: 2 }], visible });
  });

  it('sends nothing of the campaign or of the map ids', () => {
    const projected = projectForPlayers(gmScene(), visible);
    expect(projected).not.toHaveProperty('campaignId');
    expect(projected.map).not.toHaveProperty('id');
    expect(projected.map).not.toHaveProperty('campaignId');
  });

  it('leaks no hidden text anywhere in the data sent', () => {
    const sent = JSON.stringify(projectForPlayers(gmScene(), visible));
    for (const secret of ['Vampire', 'Assassin', 'vampire', '/gm.png', uuid(31), uuid(2)]) {
      expect(sent).not.toContain(secret);
    }
  });
});

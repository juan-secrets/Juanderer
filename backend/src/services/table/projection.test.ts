import { PlayerScene, Scene } from 'juanderer-shared';
import { describe, expect, it } from 'vitest';
import { projectForPlayers } from './projection';

function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

// A 70 px picture on the cell (3, 2) of the 70 px grid, the cell explored in gmScene
function element(id: number, layer: 'background' | 'decor' | 'gm', extra = {}) {
  const box = { x: 210, y: 140, width: 70, height: 70 };
  return { id: uuid(id), layer, imageUrl: `/${layer}.png`, ...box, ...extra };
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
const input = { visible, characterNames: new Map<string, string>() };

describe('projectForPlayers', () => {
  it('keeps what the players may see of the map', () => {
    const { map } = projectForPlayers(gmScene(), input);
    expect(map).toMatchObject({
      name: 'Crypt',
      width: 1400,
      height: 1000,
      grid: { type: 'square', cellSize: 70 },
      background: { url: '/maps/crypt.png' },
    });
  });

  it('removes the gm layer and keeps the background and decor', () => {
    const { map } = projectForPlayers(gmScene(), input);
    expect(map.elements.map((e) => e.layer)).toEqual(['background', 'decor']);
  });

  it('sends no walls or doors', () => {
    const { map } = projectForPlayers(gmScene(), input);
    expect(map).not.toHaveProperty('walls');
    expect(map).not.toHaveProperty('doors');
  });

  it('removes the tokens hidden by the gm', () => {
    const { tokens } = projectForPlayers(gmScene(), input);
    expect(tokens.map((t) => t.id)).toEqual([uuid(30)]);
  });

  it('removes the private fields of the tokens', () => {
    const [shown] = projectForPlayers(gmScene(), input).tokens;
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
    const { fog } = projectForPlayers(gmScene(), input);
    expect(fog).toEqual({ enabled: true, explored: [{ col: 3, row: 2 }], visible });
  });

  it('sends nothing of the campaign or of the map ids', () => {
    const projected = projectForPlayers(gmScene(), input);
    expect(projected).not.toHaveProperty('campaignId');
    expect(projected.map).not.toHaveProperty('id');
    expect(projected.map).not.toHaveProperty('campaignId');
  });

  it('leaks no hidden text anywhere in the data sent', () => {
    const sent = JSON.stringify(projectForPlayers(gmScene(), input));
    for (const secret of ['Vampire', 'Assassin', 'vampire', '/gm.png', uuid(31), uuid(2)]) {
      expect(sent).not.toContain(secret);
    }
  });
});

describe('projectForPlayers names', () => {
  const aria = { kind: 'character', characterId: uuid(40) };
  const characterNames = new Map([[uuid(40), 'Aria']]);

  // The name the players read under a token alone on the scene
  function nameShown(extra: Record<string, unknown>, names = characterNames) {
    const scene = Scene.parse({ ...gmScene(), tokens: [token(30, extra)] });
    return projectForPlayers(scene, { visible, characterNames: names }).tokens[0].name;
  }

  it('shows the name the gm chose for the players', () => {
    expect(nameShown({ playerName: 'Old woman' })).toBe('Old woman');
  });

  it('shows a player character under its own name', () => {
    expect(nameShown({ name: 'Aria (cursed)', source: aria })).toBe('Aria');
  });

  it('prefers the name the gm chose to the character name', () => {
    expect(nameShown({ source: aria, playerName: 'Hooded figure' })).toBe('Hooded figure');
  });

  it('shows no name for a monster the gm gave no player name', () => {
    expect(nameShown({})).toBeNull();
  });

  it('shows no name for a custom token the gm gave no player name', () => {
    expect(nameShown({ source: { kind: 'custom' } })).toBeNull();
  });

  it('shows no name for a character whose name is unknown, never the gm name', () => {
    expect(nameShown({ name: 'Aria (cursed)', source: aria }, new Map())).toBeNull();
  });
});

describe('projectForPlayers disguises', () => {
  // What the players get of a token alone on the scene
  function shown(extra: Record<string, unknown>) {
    const scene = Scene.parse({ ...gmScene(), tokens: [token(30, extra)] });
    return projectForPlayers(scene, input).tokens[0];
  }

  it('shows the image and the side the gm chose for the players', () => {
    const disguised = shown({
      imageUrl: '/vampire.png',
      playerImageUrl: '/old-woman.png',
      playerSide: 'neutral',
    });
    expect(disguised).toMatchObject({ imageUrl: '/old-woman.png', side: 'neutral' });
    expect(JSON.stringify(disguised)).not.toContain('vampire');
  });

  it('shows the real image and side when the gm chose no others', () => {
    expect(shown({ imageUrl: '/goblin.png' })).toMatchObject({
      imageUrl: '/goblin.png',
      side: 'enemy',
    });
  });

  it('can replace the side alone', () => {
    expect(shown({ imageUrl: '/guard.png', playerSide: 'ally' })).toMatchObject({
      imageUrl: '/guard.png',
      side: 'ally',
    });
  });
});

describe('projectForPlayers fog', () => {
  // The ids of the tokens sent to the players, for tokens alone on the scene
  function idsShown(tokens: unknown[], seen: { col: number; row: number }[], enabled = true) {
    const base = gmScene();
    const scene = Scene.parse({ ...base, tokens, fog: { ...base.fog, enabled } });
    const projected = projectForPlayers(scene, { visible: seen, characterNames: new Map() });
    return projected.tokens.map((t) => t.id);
  }

  it('sends a token on a visible cell', () => {
    expect(idsShown([token(30, { cell: { col: 5, row: 5 } })], [{ col: 5, row: 5 }])).toEqual([
      uuid(30),
    ]);
  });

  it('leaves out a token under the fog', () => {
    expect(idsShown([token(30, { cell: { col: 5, row: 5 } })], [{ col: 6, row: 5 }])).toEqual([]);
  });

  it('leaves out a token on a cell explored but not visible right now', () => {
    // gmScene explores (3, 2), where the token stands, but nothing is visible
    expect(idsShown([token(30)], [])).toEqual([]);
  });

  it('sends a large token when only one of its cells is visible', () => {
    // A large token at (5, 5) covers (5, 5), (6, 5), (5, 6) and (6, 6)
    const ogre = token(30, { size: 'large', cell: { col: 5, row: 5 } });
    expect(idsShown([ogre], [{ col: 6, row: 6 }])).toEqual([uuid(30)]);
    expect(idsShown([ogre], [{ col: 7, row: 7 }])).toEqual([]);
  });

  it('counts the cells covered by each size', () => {
    // Visible: only the bottom-right cell of a gargantuan token at (0, 0)
    const corner = [{ col: 3, row: 3 }];
    const at = (size: string) => token(30, { size, cell: { col: 0, row: 0 } });
    expect(idsShown([at('huge')], corner)).toEqual([]);
    expect(idsShown([at('gargantuan')], corner)).toEqual([uuid(30)]);
  });

  it('sends every token when the fog is off', () => {
    const far = token(30, { cell: { col: 9, row: 9 } });
    expect(idsShown([far], [], false)).toEqual([uuid(30)]);
  });

  it('never sends a hidden token, even when the fog is off', () => {
    const ambush = token(30, { hidden: true });
    expect(idsShown([ambush], [{ col: 3, row: 2 }], false)).toEqual([]);
  });
});

// Safety net: PlayerScene is strict, so a field the players must not get (hidden, source,
// walls, the gm layer...) fails validation. Every kind of scene below must pass it.
describe('projectForPlayers output', () => {
  const sizes = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'];
  const sources = [
    { kind: 'character', characterId: uuid(40) },
    { kind: 'monster', monsterId: 'goblin' },
    { kind: 'custom' },
  ];

  // One token per size and source, all on visible cells, plus hidden ones
  function crowdedScene(fogEnabled: boolean): Scene {
    const base = gmScene();
    const tokens = sizes.flatMap((size, i) =>
      sources.map((source, j) =>
        token(100 + i * 10 + j, {
          size,
          source,
          cell: { col: i * 4, row: j * 4 },
          playerName: j === 1 ? null : 'Someone',
          hidden: i === j,
          providesVision: source.kind === 'character',
        }),
      ),
    );
    return Scene.parse({ ...base, tokens, fog: { ...base.fog, enabled: fogEnabled } });
  }

  const everyCell = Array.from({ length: 30 }, (_, col) =>
    Array.from({ length: 30 }, (_, row) => ({ col, row })),
  ).flat();
  const characterNames = new Map([[uuid(40), 'Aria']]);

  it.each([
    ['the sample scene', gmScene(), visible],
    ['a crowded scene with the fog on', crowdedScene(true), everyCell],
    ['a crowded scene with the fog off', crowdedScene(false), []],
    ['a scene where nothing is visible', crowdedScene(true), []],
  ])('matches the strict players schema for %s', (_label, scene, seen) => {
    const projected = projectForPlayers(scene, { visible: seen, characterNames });
    const result = PlayerScene.safeParse(projected);
    expect(result.success ? [] : result.error.issues).toEqual([]);
  });

  it('would catch a leak: the gm scene itself fails the players schema', () => {
    expect(PlayerScene.safeParse(gmScene()).success).toBe(false);
  });
});

describe('projectForPlayers decor', () => {
  // The ids of the pictures sent to the players, for pictures alone on the map.
  // Explored: the cell (3, 2) only, as in gmScene.
  function idsShown(elements: unknown[], enabled = true) {
    const base = gmScene();
    const scene = Scene.parse({
      ...base,
      map: { ...base.map, elements },
      fog: { ...base.fog, enabled },
    });
    return projectForPlayers(scene, { visible: [], characterNames: new Map() }).map.elements.map(
      (e) => e.id,
    );
  }

  it('sends a picture on an explored cell, even when not visible right now', () => {
    expect(idsShown([element(10, 'decor')])).toEqual([uuid(10)]);
  });

  it('leaves out a picture in a room never explored', () => {
    expect(idsShown([element(10, 'decor', { x: 700, y: 700 })])).toEqual([]);
  });

  it('sends a picture when only a corner of it is on an explored cell', () => {
    // From (2, 1) to (3, 2): its last cell is the explored one
    const table = element(10, 'decor', { x: 140, y: 70, width: 140, height: 140 });
    expect(idsShown([table])).toEqual([uuid(10)]);
  });

  it('does not count a cell the picture only touches by its edge', () => {
    // Ends exactly where the explored cell (3, 2) begins
    const rug = element(10, 'background', { x: 140, y: 140, width: 70, height: 70 });
    expect(idsShown([rug])).toEqual([]);
  });

  it('sends every picture but the gm layer when the fog is off', () => {
    const far = element(10, 'decor', { x: 700, y: 700 });
    expect(idsShown([far, element(11, 'gm')], false)).toEqual([uuid(10)]);
  });
});

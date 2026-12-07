// Valid sample data for the contract tests. Each test copies a sample and breaks one field.

// A valid UUID per number, so ids stay readable in failing tests: uuid(1), uuid(2)...
export function uuid(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

export function sampleMap() {
  return {
    id: uuid(1),
    campaignId: uuid(2),
    name: 'Crypt',
    width: 1400,
    height: 1000,
    grid: { type: 'square', cellSize: 70 },
    background: { url: '/maps/crypt.png', width: 1400, height: 1000 },
    elements: [
      {
        id: uuid(3),
        layer: 'decor',
        imageUrl: '/decor/table.png',
        x: 140,
        y: 70,
        width: 70,
        height: 70,
      },
    ],
    walls: [{ id: uuid(4), a: { x: 0, y: 0 }, b: { x: 700, y: 0 } }],
    doors: [{ id: uuid(5), a: { x: 700, y: 0 }, b: { x: 700, y: 70 } }],
  };
}

export function sampleToken() {
  return {
    id: uuid(10),
    name: 'Aria',
    imageUrl: null,
    source: { kind: 'character', characterId: uuid(11) },
    side: 'ally',
    cell: { col: 3, row: 2 },
  };
}

export function sampleScene() {
  return {
    id: uuid(20),
    campaignId: uuid(2),
    map: sampleMap(),
    tokens: [sampleToken()],
    fog: { explored: [{ col: 3, row: 2 }] },
  };
}

export function samplePlayerScene() {
  const { name, width, height, grid, background, elements } = sampleMap();
  const { id, imageUrl, side, cell } = sampleToken();
  return {
    id: uuid(20),
    map: { name, width, height, grid, background, elements },
    tokens: [{ id, name: 'Aria', imageUrl, side, size: 'medium', cell }],
    fog: { enabled: true, explored: [{ col: 3, row: 2 }], visible: [{ col: 3, row: 2 }] },
  };
}

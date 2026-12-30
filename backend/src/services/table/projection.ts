import type {
  Cell,
  Grid,
  MapElement,
  PlayerMapElement,
  PlayerScene,
  PlayerToken,
  Scene,
  Token,
  TokenSize,
} from 'juanderer-shared';

// The only way a scene reaches the players view (subject, block 03-B): everything hidden
// is removed here, on the server, so it is never in the data the browser receives.
// Copies the fields the players may see one by one instead of deleting the others,
// so a field added to the contracts later stays out until it is listed here.

export interface ProjectionInput {
  // The cells the characters see right now
  visible: Cell[];
  // Name of each player character, by character id
  characterNames: ReadonlyMap<string, string>;
}

export function projectForPlayers(
  scene: Scene,
  { visible, characterNames }: ProjectionInput,
): PlayerScene {
  const { map, fog } = scene;
  const seen = new Set(visible.map(cellKey));
  // A token under the fog is left out entirely, so its position never reaches the browser.
  // Explored but not visible right now is still fog: the players see the room, not who is in it.
  const isSeen = (token: Token) =>
    !fog.enabled || coveredCells(token).some((c) => seen.has(cellKey(c)));
  // A picture in a room never explored would give the room away: it is sent once one of the
  // cells under it has been seen. The background image is sent whole.
  const known = new Set([...fog.explored, ...visible].map(cellKey));
  const isKnown = (element: MapElement) =>
    !fog.enabled || cellsUnder(element, map.grid).some((c) => known.has(cellKey(c)));
  return {
    id: scene.id,
    // No walls or doors (map.walls, map.doors): they are not copied, as they would give away
    // the layout of rooms not seen yet
    map: {
      name: map.name,
      width: map.width,
      height: map.height,
      grid: map.grid,
      background: map.background,
      // Pictures of the background and decor layers, without the gm layer
      elements: map.elements.filter(isPlayerElement).filter(isKnown),
    },
    tokens: scene.tokens
      .filter((token) => !token.hidden && isSeen(token))
      .map((token) => projectToken(token, characterNames)),
    fog: { enabled: fog.enabled, explored: fog.explored, visible },
  };
}

// Cells per side of a token, by 5e creature size
const SIDE_IN_CELLS: Record<TokenSize, number> = {
  tiny: 1,
  small: 1,
  medium: 1,
  large: 2,
  huge: 3,
  gargantuan: 4,
};

// The cells a token covers, from its top-left cell: a square block, as on a square grid
function coveredCells(token: Token): Cell[] {
  const side = SIDE_IN_CELLS[token.size];
  const cells: Cell[] = [];
  for (let row = 0; row < side; row++) {
    for (let col = 0; col < side; col++) {
      cells.push({ col: token.cell.col + col, row: token.cell.row + row });
    }
  }
  return cells;
}

// The cells under a picture, from its box in pixels, on a square grid and without its rotation
function cellsUnder(element: MapElement, grid: Grid): Cell[] {
  // First and last cell of a span of pixels. A box ending on a grid line does not reach
  // the next cell.
  const span = (from: number, size: number, offset: number) => ({
    first: Math.max(0, Math.floor((from - offset) / grid.cellSize)),
    last: Math.ceil((from + size - offset) / grid.cellSize) - 1,
  });
  const cols = span(element.x, element.width, grid.offsetX);
  const rows = span(element.y, element.height, grid.offsetY);
  const cells: Cell[] = [];
  for (let row = rows.first; row <= rows.last; row++) {
    for (let col = cols.first; col <= cols.last; col++) cells.push({ col, row });
  }
  return cells;
}

function cellKey(cell: Cell): string {
  return `${cell.col},${cell.row}`;
}

function isPlayerElement(element: MapElement): element is PlayerMapElement {
  return element.layer !== 'gm';
}

function projectToken(
  token: Token,
  characterNames: ProjectionInput['characterNames'],
): PlayerToken {
  return {
    id: token.id,
    name: playerNameOf(token, characterNames),
    // What the GM chose for the players comes first: the real ones can give a disguise away
    imageUrl: token.playerImageUrl ?? token.imageUrl,
    side: token.playerSide ?? token.side,
    size: token.size,
    cell: token.cell,
  };
}

// Never the GM name, which can give the monster away ("Vampire (disguised)").
// The name the GM chose for the players comes first, then the character's own name.
// null: the players view shows the side only ("Enemy").
function playerNameOf(
  token: Token,
  characterNames: ProjectionInput['characterNames'],
): string | null {
  if (token.playerName !== null) return token.playerName;
  if (token.source.kind === 'character') {
    return characterNames.get(token.source.characterId) ?? null;
  }
  return null;
}

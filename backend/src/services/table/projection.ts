import type {
  Cell,
  PlayerMapElement,
  PlayerScene,
  PlayerToken,
  Scene,
  Token,
} from 'juanderer-shared';

// The only way a scene reaches the players view (subject, block 03-B): everything hidden
// is removed here, on the server, so it is never in the data the browser receives.
// Copies the fields the players may see one by one instead of deleting the others,
// so a field added to the contracts later stays out until it is listed here.

// visible: the cells the characters see right now, computed from line of sight
export function projectForPlayers(scene: Scene, visible: Cell[]): PlayerScene {
  const { map, fog } = scene;
  return {
    id: scene.id,
    map: {
      name: map.name,
      width: map.width,
      height: map.height,
      grid: map.grid,
      background: map.background,
      // Walls and doors stay out: they would give away the layout of rooms not seen yet
      elements: map.elements.filter(isPlayerElement),
    },
    tokens: scene.tokens.filter((token) => !token.hidden).map(projectToken),
    fog: { enabled: fog.enabled, explored: fog.explored, visible },
  };
}

function isPlayerElement(element: Scene['map']['elements'][number]): element is PlayerMapElement {
  return element.layer !== 'gm';
}

function projectToken(token: Token): PlayerToken {
  return {
    id: token.id,
    // Never the GM name, which can give the monster away
    name: token.playerName,
    imageUrl: token.imageUrl,
    side: token.side,
    size: token.size,
    cell: token.cell,
  };
}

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

export interface ProjectionInput {
  // The cells the characters see right now, computed from line of sight
  visible: Cell[];
  // Name of each player character, by character id, read from the characters service
  characterNames: ReadonlyMap<string, string>;
}

export function projectForPlayers(
  scene: Scene,
  { visible, characterNames }: ProjectionInput,
): PlayerScene {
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
    tokens: scene.tokens
      .filter((token) => !token.hidden)
      .map((token) => projectToken(token, characterNames)),
    fog: { enabled: fog.enabled, explored: fog.explored, visible },
  };
}

function isPlayerElement(element: Scene['map']['elements'][number]): element is PlayerMapElement {
  return element.layer !== 'gm';
}

function projectToken(
  token: Token,
  characterNames: ProjectionInput['characterNames'],
): PlayerToken {
  return {
    id: token.id,
    name: playerNameOf(token, characterNames),
    imageUrl: token.imageUrl,
    side: token.side,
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

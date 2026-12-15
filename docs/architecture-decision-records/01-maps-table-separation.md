# ADR 01: Separate the drawn map from the scene being played

## Context

A map is used in two different ways:

- **In the editor**, before the session. The GM draws the grid, background, decor, walls and doors. The map is reused from one session to the next.
- **At the table**, during the session. Tokens move, doors are opened, fog is revealed. This state changes many times per minute and only matters for that game.

If both use the same record, an opened door, or a wall fixed in the editor, changes the other one at the same time.

## Decision

Two services, each owning its own data:

| Service             | Owns                                                                                                            | Changes            |
| ------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------ |
| `maps` (REST)       | The **map** as drawn: grid, background, decor and GM layers, walls, doors with their starting state (`GameMap`) | Only in the editor |
| `table` (Socket.IO) | The **scene**: a copy of the map, plus tokens, fog and the current state of doors (`Scene`)                     | Only during play   |

- **Starting a scene** copies the map: `table` asks `maps` for it over HTTP and stores the copy in its own table. After that, the scene never reads the map again.
- **Editing the map during a game** does not change the scene in progress. It is used the next time a scene starts from that map.
- **Tokens only exist in scenes.** A map has no tokens: the `tokens` layer is not allowed for map elements (`ElementLayer`).
- **Doors** keep their starting state in the map. A door opened during play only changes the scene's copy.
- **Neither service reads the other's database tables.** They only talk through the `maps` HTTP API, so each can change its storage alone.

## Options considered

| Option                                                                              | Verdict                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Copy the map when a scene starts**                                                | **Chosen.** Play can never damage the drawn map, and the editor can never change a game in progress. The scene holds everything the table needs, so moving a token or computing line of sight needs no call to another service. |
| One map record, edited by both the editor and the table                             | Rejected. An opened door would stay open for the next session. Editing a wall would move it under the players' tokens in the middle of a fight.                                                                                 |
| The scene points to the map and stores only what changed (door states, tokens, fog) | Rejected. Every read of the scene needs both services, which is slower for line of sight. A door deleted in the editor would leave a "door opened" change pointing to nothing.                                                  |

**Cost of this choice:** a scene stores a full copy of its map. A map is a few hundred walls and doors, so the copy is small. To apply a fix made in the editor to a scene in progress, the GM needs a "reload the map" action. It is not planned for now.

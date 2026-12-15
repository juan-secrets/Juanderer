# ADR 02: Sync the views with diffs, and filter the players view in one function

## Context

During a game, two views show the same scene:

- the **GM view**, which shows everything;
- the **players view**, often on a second screen, which must never receive hidden data: hidden tokens, tokens under the fog, the GM layer, walls, GM token names. The subject asks for this "even in the data received by the browser", so hiding it on screen is not enough.

The scene changes many times per minute (a token moves, a door opens, the fog is revealed), and the time between an action and its display on the players view is one of the required measurements.

## Decision

**Sending the scene**

- The `table` service has two Socket.IO namespaces: `/gm` and `/players`. Each scene has a room in each namespace.
- On `scene:join`, the server checks the user's role, then sends the **whole scene** once (`scene:state`).
- After that, it only sends **diffs**: small typed events such as `token:moved`, `door:changed` or `fog:changed`.
- After a reconnection, the client sends `scene:join` again and gets the whole scene again. The server keeps no history of past diffs to replay.

**Who can change the scene**

- Clients send **intents** (`token:move`, `door:set`, `fog:reveal`). The server validates them with Zod, applies them to the scene, then broadcasts the result.
- The `/players` namespace can only send `scene:join`: in a local game, the GM enters every action.

**Filtering for the players**

- Everything sent to `/players` comes from one function, `projectForPlayers(scene)`, which turns a GM scene into a `PlayerScene`.
- Players' diffs are not written by hand: the server projects the scene **before and after** the change and sends the difference between the two projections. A token that enters the characters' sight becomes `token:shown`, one that leaves it becomes `token:removed`.
- Every players' payload is validated by a **strict** schema before it is sent. An unexpected field (`hidden`, `source`, `walls`...) makes validation fail, so a leak becomes an error instead of reaching the browser.

## Options considered

| Option                                                                | Verdict                                                                                                                                               |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Whole scene on join, then typed diffs**                             | **Chosen.** Small messages keep the sync delay low. Each event has its own schema, shared by server and clients.                                      |
| Send the whole scene after every change                               | Rejected. With hundreds of walls and thousands of fog cells, every token move would resend the whole map.                                             |
| Generic patches (JSON Patch) of the scene                             | Rejected. A patch can touch any field, so it cannot be checked with strict schemas, and the GM and players versions would need two different patches. |
| Write the players' diffs by hand, next to the GM ones                 | Rejected. Each event would need its own filtering code: forgetting a case in one of them is enough to leak a hidden token.                            |
| Send the full scene to every client and hide data in the players view | Rejected. The hidden data would still reach the browser, which the subject forbids.                                                                   |

**Cost of this choice:** computing the projection twice for every change costs some CPU on the server. It will be checked by the sync delay measurement. The fog is sent whole in each `fog:changed` (lists of cells), which can be optimized later if the measurements show a need.

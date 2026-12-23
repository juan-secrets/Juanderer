# Campaigns

- **Date:** 2026-12-23

## Context

The game is played around a real table: the GM runs it on their computer, and the player view is a second window of that same computer, shown on a second screen or a TV. Players never control the table from their own computer. They use their phones (or the website) to create and manage their characters and to roll their dice.

The subject still asks for accounts and campaigns: "a GM creates a campaign and adds their players' characters to it (by link or by code)", and "the same user can be GM of one campaign and a player in another" (issue #6). Permissions must be checked on the server: GM, player, campaign (issue #7).

## Decision

A `campaigns` service owns the campaigns and their members. A player joins by typing the code the GM shows at the table; there is no invitation link.

| Concern     | Decision                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------ |
| Roles       | `gm`: who created the campaign, exactly one. `player`: who joined with the code                                    |
| Join code   | 6 characters from 31 that cannot be mixed up when read from a screen (no `0`/`O`, `1`/`I`/`L`), shown as `K7P-Q2M` |
| Typing it   | Case, spaces and the dash do not matter: `k7p q2m` works                                                           |
| Drawing it  | Cryptographically secure generator; about 887 million codes                                                        |
| Guessing it | 10 wrong codes per user per 15 minutes, then 429                                                                   |
| New code    | The GM can replace it at any time: the old one stops working, players already in stay                              |
| Members     | Users for now. Characters will be attached to the campaign once the characters service exists                      |
| Privacy     | Someone outside a campaign gets the same 404 as for an id that does not exist, so ids cannot be confirmed          |
| Names       | The campaigns service only knows user ids; it asks the auth service for the display names (`/internal/users`)      |

### Routes (`/api/campaigns/*`)

Every route needs a signed-in user (`401 not_signed_in`).

| Route                         | Who            | Does                                                                                      |
| ----------------------------- | -------------- | ----------------------------------------------------------------------------------------- |
| `GET /`                       | anyone         | Your campaigns, newest first, with your role and the number of players                    |
| `POST /`                      | anyone         | Creates a campaign (201); you are its GM                                                  |
| `POST /join`                  | anyone         | Joins with a code: 201, or 200 if already in. `404 unknown_code`, `429 too_many_attempts` |
| `GET /:id`                    | members        | The campaign and its members (GM first). `joinCode` is `null` for players                 |
| `PATCH /:id`                  | GM             | Renames it                                                                                |
| `DELETE /:id`                 | GM             | Deletes it with its members (204)                                                         |
| `POST /:id/join-code`         | GM             | Replaces the join code                                                                    |
| `DELETE /:id/members/:userId` | GM, or oneself | Removes a player, or leaves (204). The GM cannot leave: `400 gm_cannot_leave`             |

Others' campaigns answer `404 campaign_not_found`; GM-only routes answer `403 not_gm` to players. Bodies and answers are the Zod schemas of `shared/src/campaigns`.

### Checking roles from another service

Services that store campaign data (dice, maps, table...) ask the campaigns service who the caller is:

```ts
import { createCampaignAccess } from '../../lib/campaign-access';

const roleOf = createCampaignAccess(serviceTargets.campaigns, internalToken);
const role = await roleOf(campaignId, userId); // 'gm', 'player' or null
```

It calls `GET /internal/:campaignId/members/:userId` on the campaigns service. `/internal` routes are guarded by `requireInternal()` (`lib/internal.ts`): they answer only callers with the internal token, and the gateway never forwards `/api/<service>/internal`. The auth service answers `GET /internal/users?ids=...` the same way, through `createUserDirectory()` (`lib/users.ts`).

### Web pages

| Page         | Shows                                                                                           |
| ------------ | ----------------------------------------------------------------------------------------------- |
| `/play`      | Your campaigns, a form to start one, a link to join one                                         |
| `/play/<id>` | The party. For the GM: the join code in large type, a new code, rename, remove a player, delete |
| `/join`      | The code form                                                                                   |

The join code is spelled out to screen readers one character at a time ("K 7 P, Q 2 M"). Destructive actions ask for confirmation, and their result is announced.

## Options considered

| Option                       | Verdict                                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Join code**                | **Chosen.** Shown on the TV, typed on the phone: it fits a table where everyone sits in the same room.                |
| Invitation link              | Not for now: useful to invite remote players, which this product does not have. A QR code of the code can come later. |
| GM adds players by email     | Rejected: the GM would have to know each player's email, and typos add strangers.                                     |
| Members read by each service | Rejected: services would read the campaigns schema directly, so its tables could never change without breaking them.  |

## Limits

- Characters are not attached yet: a player is in a campaign as a user. The characters service will add which character each player brings.
- Data of other services (dice rolls, maps) is not removed with a deleted campaign yet: it will be once those services listen to campaign events.
- The join limit is kept in memory: restarting the server resets it, and it is not shared between processes (there is only one in production).

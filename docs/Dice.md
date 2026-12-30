# Dice

- **Date:** 2026-12-22

## Context

Every check, attack and damage roll goes through dice. Players must not be able to cheat, so the server rolls (issue #9). The notation must cover what D&D players type (issue #8), explain mistakes in plain words, and show the chances of an expression (issue #10). Web and mobile both need to understand an expression before sending it, to preview it and to show its probabilities.

## Decision

The dice logic lives in the `rules` workspace (`rules/src/dice`), pure TypeScript with no I/O: parser, roller and probabilities. The roller takes its random source as a parameter. The `dice` service (`backend/src/services/dice`) is the only place that rolls for real, with a cryptographically secure source, and it stores every roll.

| Concern       | Decision                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Randomness    | `crypto.randomInt` (the operating system's secure generator). It draws again instead of using a modulo, so there is no bias     |
| Who rolls     | Only the server. Clients send an expression and get the result; they can parse and preview, never roll for real                 |
| Storage       | `dice.rolls`: who, campaign, label, visibility, normalized expression, every die, total, time                                   |
| Visibility    | `public`: everyone. `private`: the roller and the GM. `hidden`: made and seen by the GM only, so it needs a campaign            |
| Campaigns     | Only members roll in a campaign or read its history; their role comes from the campaigns service                                |
| Others' rolls | Private ones are listed without their result (`shown: false`). Hidden ones never reach the players, not even like that          |
| Probabilities | Exact when the work stays small (convolution, order statistics for `kh`/`kl`), otherwise estimated from up to 100,000 rolls     |
| Tests         | Seeded generator (mulberry32) for exact cases only; the secure source is checked with a chi-squared test over 100,000 d20 rolls |

### Notation

Case and spaces do not matter: `D20 + 5` is stored as `1d20+5`.

| Example               | Meaning                                                                   |
| --------------------- | ------------------------------------------------------------------------- |
| `2d6+3`, `d20`        | two d6 plus 3; a missing count means 1                                    |
| `4d6kh3`, `2d20kl1`   | keep the 3 highest, keep the lowest (`k3` is `kh3`)                       |
| `1d20 adv`, `dis`     | advantage / disadvantage: 2d20, keep the highest / lowest                 |
| `1d20+5 adv`          | `adv` or `dis` at the end applies to the only 1d20 of the expression      |
| `3d6!`                | exploding: a die on its highest face adds one more die, which can explode |
| `2d6r1`, `2d6r<2`     | reroll 1s (or results up to 2) until the die shows something else         |
| `2d6ro1`, `2d6ro<2`   | reroll once, and keep the new result whatever it is                       |
| `1d8+2d6+5`           | several dice groups                                                       |
| `(1d4+1)*3`, `10-1d6` | parentheses, subtraction and multiplication (`*` before `+` and `-`)      |

Errors say what is wrong and where (`position` counts from 1): `4d6kh5` gives "You can't keep 5 dice out of 4.", `2d` gives 'Missing number of faces after "d" (e.g. 2d6).', `1d20++3` gives 'Unexpected "+" at position 6.'

**Limits**, so a roll stays quick and its total stays a normal integer: 100 dice per expression, 1000 faces per die, 100 extra dice per exploding group, numbers up to 999,999, totals within ±1,000,000,000, 100 characters. `r` on every face (`1d6r<6`) is refused because it would never end; `ro` on every face is allowed.

### Routes (`/api/dice/*`)

Every route needs a signed-in user (`401 not_signed_in`).

| Route                             | Does                                                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `POST /rolls`                     | Rolls and stores (201). Body: `expression`, `visibility` (default `public`), `campaignId?`, `label?`                   |
| `GET /rolls`                      | Your own rolls, newest first. `limit` (1 to 100, default 50), `before` (a roll id, for the next page)                  |
| `GET /rolls?campaignId=…`         | The rolls of a campaign; players get others' private ones without result, never hidden ones. `userId`: one person      |
| `GET /probabilities?expression=…` | `min`, `max` (`null` when exploding dice have no limit), `mean`, `exact`, `samples`, `distribution` (bars `from`–`to`) |

An invalid expression answers `400 invalid_expression`, with the explanation in `message` and in `fields.expression`, so a form can show it under the input. In a campaign you are not part of, both `/rolls` routes answer `404 campaign_not_found`, as the campaigns service does. A player asking for a hidden roll gets `403 not_gm`, also in `fields.visibility`. Bodies and answers are the Zod schemas of `shared/src/dice`. In a URL, `+` must be written `%2B` (`encodeURIComponent` does it).

A roll answer looks like this (`detail` writes dropped dice in parentheses):

```json
{
  "shown": true,
  "expression": "4d6kh3+2",
  "total": 13,
  "detail": "[4, 1, 6, (1)]+2",
  "groups": [
    {
      "text": "4d6kh3",
      "faces": 6,
      "subtotal": 11,
      "dice": [
        { "value": 4, "kept": true },
        { "value": 1, "kept": true },
        { "value": 6, "kept": true },
        { "value": 1, "kept": false }
      ]
    }
  ],
  "visibility": "public",
  "label": "Strength"
}
```

### Using the rules package

```ts
import { DiceError, diceProbabilities, parseDice, rollDice, seededRandom } from 'juanderer-rules';

const parsed = parseDice('1d20+5 adv'); // throws DiceError with message and position
diceProbabilities(parsed).mean; // 18.825
rollDice(parsed, seededRandom(42)); // tests only: real rolls go through the dice service
```

### On the web

The tray (`frontend/src/dice/DiceTray.tsx`) is on two pages:

| Page         | Rolls                                                                                                    |
| ------------ | -------------------------------------------------------------------------------------------------------- |
| `/dice`      | Your own, outside campaigns, with the chances open. The history lists your rolls from every campaign     |
| `/play/<id>` | For the campaign. The GM chooses public or hidden, a player public or "me and the GM"; the history polls |

- **Typing:** the expression is checked in the browser with `parseDice()`, the server's parser, so a mistake is explained under the field without a request. Quick buttons add dice (`d6` twice then `d8` twice gives `2d6+2d8`) and toggle advantage on the d20, or add a d20 with advantage when there is none. Once a roll succeeds, the expression and its reason are emptied for the next one; a roll that fails keeps what was typed. "Keep what I typed after a roll" leaves both in place, to roll them again.
- **Dice drawn as typed:** each die appears under the field as a faceted solid: pyramid d4, cube d6, octahedron d8, d10, two d10 for a d100 (tens and units), dodecahedron d12, icosahedron d20, any other die as its polygon cut like a gem, a d2 as a coin. A tag at the corner of each die names it ("d6"), in the same size on every die. Plain numbers ("+ 3") are drawn as thin blocks shaded like the cube, and rules are written centred under their dice ("keep the 3 highest"). Past 8 dice of one kind, one die is drawn with "×20". Screen readers get a sentence instead ("2 6-sided dice plus 3"). The result shows its total alone; "Details" unfolds the expression and the same dice with the value rolled in the middle of the main face, the same size on every die, after a short tumble that is skipped when the system asks for reduced motion. Each kind of die has its own colour, like a set of resin dice; plain numbers are a neutral brown.
- **Chances:** asked to the server (`GET /probabilities`) 0.3 s after the last keystroke. Estimating a large expression takes up to 0.3 s, which would freeze typing if done in the browser. The previous chart stays, dimmed, while the next one loads. After a roll, the chart stays on that roll until another expression is typed.
- **The chart:** one column per total, the total just rolled in crimson and named below the chart, the average as a dashed line. It is drawn at the width of its box, so its labels keep their size on a phone. Hovering a column, or the arrow keys once the chart has focus, read its chance aloud; the same numbers are in a table under it.
- **History:** newest first. Only the 5 latest show, so a long session keeps the page short; "Show 10 more" reveals more (loading older ones 20 at a time) and "Show fewer" folds it back. Clicking a roll puts its expression back in the dice field. On a campaign page it asks for the latest rolls every 5 seconds while the page is visible. Others' private rolls show who rolled and when ("Lyra rolled privately"); players get nothing of the GM's hidden rolls.

## Options considered

| Option                              | Verdict                                                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| **Rules package + dice service**    | **Chosen.** One parser for server, web and mobile; the server alone rolls; the logic is tested without a database.             |
| Dice logic inside the service only  | Rejected: web and mobile would need a request for every keystroke to check an expression or show its chances.                  |
| Rolling on the client               | Rejected: a player could send any result.                                                                                      |
| An existing dice library            | Rejected: we would still write the explained errors, the exact probabilities and the visibility; the parser is the small part. |
| Always simulating the probabilities | Rejected: simulated values are only approximate; exact values are cheap for nearly every expression a player types (a few ms). |

## Limits

- Rolls are not deleted with a deleted campaign yet (see `Campaigns.md`).
- The service only knows user ids: showing names next to rolls is up to the web and mobile apps, from the campaign's members.
- Rolls are not sent live to the table yet: the table PR will broadcast them (a `roll.created` event) to the campaign's room, filtered per viewer with the same rules: `canKnowOf()` leaves the hidden rolls out for the players, then `shownTo()` redacts the private ones. Until then, a campaign page polls for new rolls every 5 seconds.
- Estimated probabilities are seeded, so the same expression always gets the same estimate. Expressions with many dice get fewer rolls (10,000 at least) to answer within about 0.3 seconds, so their estimate is rougher.

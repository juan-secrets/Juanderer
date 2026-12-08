# SRD data files

Raw SRD 5.2 entries from [5e-bits/5e-database](https://github.com/5e-bits/5e-database), copied unchanged and committed so the import works offline and always gives the same result.

| File                        | Source file (in `src/2024/en/`)         |
| --------------------------- | --------------------------------------- |
| `ability-scores.json`       | `5e-SRD-Ability-Scores.json`            |
| `skills.json`               | `5e-SRD-Skills.json`                    |
| `damage-types.json`         | `5e-SRD-Damage-Types.json`              |
| `magic-schools.json`        | `5e-SRD-Magic-Schools.json`             |
| `languages.json`            | `5e-SRD-Languages.json`                 |
| `alignments.json`           | `5e-SRD-Alignments.json`                |
| `feats.json`                | `5e-SRD-Feats.json`                     |
| `conditions.json`           | `5e-SRD-Conditions.json`                |
| `species.json`              | `5e-SRD-Species.json`                   |
| `subspecies.json`           | `5e-SRD-Subspecies.json`                |
| `traits.json`               | `5e-SRD-Traits.json`                    |
| `weapon-properties.json`    | `5e-SRD-Weapon-Properties.json`         |
| `weapon-masteries.json`     | `5e-SRD-Weapon-Mastery-Properties.json` |
| `equipment-categories.json` | `5e-SRD-Equipment-Categories.json`      |
| `proficiencies.json`        | `5e-SRD-Proficiencies.json`             |
| `equipment.json`            | `5e-SRD-Equipment.json`                 |
| `spells.json`               | `5e-SRD-Spells.json`                    |
| `classes.json`              | `5e-SRD-Classes.json`                   |
| `subclasses.json`           | `5e-SRD-Subclasses.json`                |
| `class-levels.json`         | `5e-SRD-Levels.json`                    |
| `class-features.json`       | `5e-SRD-Features.json`                  |
| `magic-items.json`          | `5e-SRD-Magic-Items.json`               |
| `monsters.json`             | `5e-SRD-Monsters.json`                  |
| `backgrounds.json`          | `5e-SRD-Backgrounds.json`               |

`condition-effects.json`, `feat-effects.json`, `trait-effects.json`, `class-feature-effects.json` and `magic-item-effects.json` are **ours**, not from the source: the mechanical effects (and player choices) of each entry, in the structured format the rules engine reads (see the `Effect` type in `../effects.ts`, and `Action` in `../actions.ts` for things like Breath Weapon). They were written by hand from the SRD text; the import checks them against that format.

`spell-actions.json` is ours too. The source gives spell mechanics only as text, so the import reads them with fixed patterns (save, area, damage, healing, conditions, scaling: see `../spells.ts`). This file corrects what the patterns get wrong: fields replace the extracted ones, `null` removes one, and a spell set to `null` stays text only.

Entries outside the scope set in `../scope.ts` (for now: levels 1 to 5) are left out by the import, for example the Epic Boon feats, spells above 3rd level, class levels and features above level 5, magic items above Rare and monsters above CR 8. Spells above 3rd level are still imported when a monster in scope casts them (flagged `monsterOnly`). The magic item categories of `equipment-categories.json` are left out: magic items store their kind themselves.

`manifest.json` records the SRD version and the exact source commit. Every import stores it in the `srd_imports` table (served at `/api/srd/version`), so you can tell which data a database holds.

To update the data: copy the new files from the same paths, update `sourceCommit` (and `srdVersion` if it changed) in `manifest.json`, run `npm test`, then `npm run srd:import`.

Known gaps in the source are fixed in the parsers (for example `featNoteFixes` in `../backgrounds.ts`), never in these files.

To add a category: copy its file here, write a parser, and register it in `../categories.ts`.

## License

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

The JSON structure comes from 5e-bits/5e-database (MIT License).

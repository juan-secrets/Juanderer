# SRD data files

The SRD itself is **not** in the repository. Its 24 source files (raw SRD 5.2 entries from [5e-bits/5e-database](https://github.com/5e-bits/5e-database), folder `src/2024/en/`) are downloaded once, from the exact commit pinned in `manifest.json`, and kept in `backend/.srd-cache/<commit>/` (ignored by git). Each download is checked against the SHA-256 recorded in `manifest.json`, so every machine gets exactly the same data.

- `npm run setup`, `npm run srd:import` and `npm test` download the missing files on their own; `npm run srd:fetch` does only that, to get the data ahead of time.
- After the first download everything works offline: the import reads the cache, never the network.
- A file changed in the cache is downloaded again; a download with the wrong checksum is refused.
- `SRD_CACHE_DIR` moves the cache elsewhere if needed.

`manifest.json` maps each local name (`spells.json`, `monsters.json`...) to its path in the source repository and its checksum.

This folder only holds **our** files:

`condition-effects.json`, `feat-effects.json`, `trait-effects.json`, `class-feature-effects.json` and `magic-item-effects.json` are **ours**, not from the source: the mechanical effects (and player choices) of each entry, in the structured format the rules engine reads (the `Effect` schema in `shared/src/srd/effects.ts`, and `Action` in `shared/src/srd/actions.ts` for things like Breath Weapon). They were written by hand from the SRD text; the import checks them against that format.

`spell-actions.json` is ours too. The source gives spell mechanics only as text, so the import reads them with fixed patterns (save, area, damage, healing, conditions, scaling: see `../spells.ts`). This file corrects what the patterns get wrong: fields replace the extracted ones, `null` removes one, and a spell set to `null` stays text only.

Entries outside the scope set in `../scope.ts` (for now: levels 1 to 5) are left out by the import, for example the Epic Boon feats, spells above 3rd level, class levels and features above level 5, magic items above Rare and monsters above CR 8. Spells above 3rd level are still imported when a monster in scope casts them (flagged `monsterOnly`). The magic item categories of `equipment-categories.json` are left out: magic items store their kind themselves.

Every parsed entry is also checked against its schema in `shared/src/srd/` (see `srdSchemas`), so the API always serves exactly the shapes the frontend expects.

`manifest.json` records the SRD version and the exact source commit. Every import stores it in the `srd_imports` table (served at `/api/srd/version`), so you can tell which data a database holds.

To update the data: change `sourceCommit` (and `srdVersion` if it changed) in `manifest.json`, update each file's `sha256` (`sha256sum` of the file at the new commit), run `npm test`, then `npm run srd:import`.

Known gaps in the source are fixed in the parsers (for example `featNoteFixes` in `../backgrounds.ts`), never in the downloaded files.

To add a category: add its source file to `manifest.json` (path and checksum), write a parser, and register it in `../categories.ts`.

## License

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

The JSON structure comes from 5e-bits/5e-database (MIT License).

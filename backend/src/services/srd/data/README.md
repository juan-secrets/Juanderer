# SRD data files

Raw SRD 5.2 entries, copied unchanged and committed so the import works offline and always gives the same result.

| File               | Source                                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `backgrounds.json` | [5e-bits/5e-database](https://github.com/5e-bits/5e-database) `src/2024/en/5e-SRD-Backgrounds.json`, commit `a6212beb4b27` |

`manifest.json` records the SRD version and the exact source commit. Every import stores it in the `srd_imports` table (served at `/api/srd/version`), so you can tell which data a database holds.

To update the data: copy the new files from the same paths, update `sourceCommit` (and `srdVersion` if it changed) in `manifest.json`, run `npm test`, then `npm run srd:import`.

Known gaps in the source are fixed in the parser (see `featNoteFixes` in `../backgrounds.ts`), never in these files.

## License

This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.

The JSON structure comes from 5e-bits/5e-database (MIT License).

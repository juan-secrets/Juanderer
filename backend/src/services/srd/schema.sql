-- SRD tables, filled by `npm run setup` or `npm run srd:import`.
-- Safe to run several times. To be moved into migrations once the team picks a migration tool.

-- One row per import: which SRD version and which source files are in the database
CREATE TABLE IF NOT EXISTS srd_imports (
  id             serial PRIMARY KEY,
  srd_version    text NOT NULL,                -- "5.2.1"
  source         text NOT NULL,                -- where the data files come from
  source_commit  text NOT NULL,                -- exact version of those files
  counts         jsonb NOT NULL,               -- {"backgrounds": 4}
  imported_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS srd_backgrounds (
  slug        text PRIMARY KEY,               -- "acolyte"
  name        text NOT NULL,                  -- "Acolyte"
  data        jsonb NOT NULL,                 -- Juanderer's shape (see backgrounds.ts)
  raw         jsonb NOT NULL,                 -- untouched source entry, for debugging and re-parsing
  import_id   integer NOT NULL REFERENCES srd_imports (id)
);

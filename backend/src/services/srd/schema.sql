-- SRD tables, filled by `npm run setup` or `npm run srd:import`.
-- Safe to run several times. To be moved into migrations once the team picks a migration tool.

-- One row per import: which SRD version and which source files are in the database
CREATE TABLE IF NOT EXISTS srd_imports (
  id             serial PRIMARY KEY,
  srd_version    text NOT NULL,                -- "5.2.1"
  source         text NOT NULL,                -- where the data files come from
  source_commit  text NOT NULL,                -- exact version of those files
  counts         jsonb NOT NULL,               -- {"skills": 18, "backgrounds": 4, ...}
  imported_at    timestamptz NOT NULL DEFAULT now()
);

-- What part of the SRD was imported (see scope.ts), null for imports made before it existed
ALTER TABLE srd_imports ADD COLUMN IF NOT EXISTS scope jsonb;

-- Every SRD entry, all categories together: rules are data, read by the rules engine
CREATE TABLE IF NOT EXISTS srd_entries (
  category   text NOT NULL,                    -- "backgrounds" (see categories.ts)
  slug       text NOT NULL,                    -- "acolyte"
  name       text NOT NULL,                    -- "Acolyte"
  data       jsonb NOT NULL,                   -- Juanderer's shape (see the category's parser)
  raw        jsonb NOT NULL,                   -- untouched source entry, for debugging and re-parsing
  import_id  integer NOT NULL REFERENCES srd_imports (id),
  PRIMARY KEY (category, slug)
);

-- Replaced by srd_entries (only existed on the impl-srd-import branch)
DROP TABLE IF EXISTS srd_backgrounds;

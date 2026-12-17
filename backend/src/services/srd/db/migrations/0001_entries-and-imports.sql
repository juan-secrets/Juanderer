-- Up Migration

-- Table names are not prefixed with the schema: the migration runs in `srd`, and the SRD test
-- runs it in a throwaway schema of its own (see store.test.ts).

-- One row per import: which SRD version and which source files are in the database
CREATE TABLE imports (
  id             serial PRIMARY KEY,
  srd_version    text NOT NULL,                -- "5.2.1"
  source         text NOT NULL,                -- where the data files come from
  source_commit  text NOT NULL,                -- exact version of those files
  counts         jsonb NOT NULL,               -- {"skills": 18, "backgrounds": 4, ...}
  scope          jsonb NOT NULL,               -- what part of the SRD was imported (see scope.ts)
  imported_at    timestamptz NOT NULL DEFAULT now()
);

-- Every SRD entry, all categories together: rules are data, read by the rules engine
CREATE TABLE entries (
  category   text NOT NULL,                    -- "backgrounds" (see categories.ts)
  slug       text NOT NULL,                    -- "acolyte"
  name       text NOT NULL,                    -- "Acolyte"
  data       jsonb NOT NULL,                   -- Juanderer's shape (see the category's parser)
  raw        jsonb NOT NULL,                   -- untouched source entry, for debugging and re-parsing
  import_id  integer NOT NULL REFERENCES imports (id),
  PRIMARY KEY (category, slug)
);

-- The tables of the first SRD import, created in `public` by schema.sql. Their content comes
-- back with the next import.
DROP TABLE IF EXISTS public.srd_entries, public.srd_imports, public.srd_backgrounds;

-- Down Migration

DROP TABLE entries;
DROP TABLE imports;

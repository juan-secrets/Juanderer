-- Up Migration

-- One row per roll, made by the server. The dice are kept with the total, so the history can
-- show every die and nobody can claim a different result afterwards.
CREATE TABLE dice.rolls (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL,                   -- who rolled (an auth.users id)
  campaign_id  uuid,                            -- null: a roll of your own, outside campaigns
  label        text,                            -- what it was for: "Perception"
  visibility   text NOT NULL CHECK (visibility IN ('public', 'private', 'hidden')),
  expression   text NOT NULL,                   -- normalized: "1d20+5"
  total        integer NOT NULL,
  detail       text NOT NULL,                   -- "[14]+5"
  groups       jsonb NOT NULL,                  -- every die (RolledGroup[] in shared/src/dice)
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- The two histories: a campaign's rolls, and one person's rolls, newest first
CREATE INDEX rolls_campaign_idx ON dice.rolls (campaign_id, created_at DESC, id DESC);
CREATE INDEX rolls_user_idx ON dice.rolls (user_id, created_at DESC, id DESC);

-- Down Migration

DROP TABLE dice.rolls;

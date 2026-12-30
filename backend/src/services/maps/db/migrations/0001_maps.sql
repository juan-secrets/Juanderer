-- Up Migration

-- One row per map, as the GM draws it. The editor and the table service always read and
-- write a map whole, so its parts are stored as JSON, validated by the GameMap contract.
CREATE TABLE maps.maps (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id  uuid NOT NULL,                   -- a campaigns.campaigns id
  name         text NOT NULL,
  width        integer NOT NULL,                -- pixels
  height       integer NOT NULL,
  grid         jsonb NOT NULL,
  background   jsonb,                           -- null: no background image
  elements     jsonb NOT NULL DEFAULT '[]',     -- decor and gm layer pictures
  walls        jsonb NOT NULL DEFAULT '[]',
  doors        jsonb NOT NULL DEFAULT '[]',
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- The maps of a campaign, last edited first
CREATE INDEX maps_campaign_idx ON maps.maps (campaign_id, updated_at DESC);

-- Down Migration

DROP TABLE maps.maps;

-- Up Migration

-- "table" is a reserved word in SQL: the schema name is always written in double quotes.

-- A map being played. Starting a scene copies the map from the maps service, so later edits
-- in the editor do not change a game in progress. The live state (tokens, fog, doors opened
-- on the copy of the map) is stored as JSON, validated by the Scene contract.
CREATE TABLE "table".scenes (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id  uuid NOT NULL,                   -- a campaigns.campaigns id
  map          jsonb NOT NULL,                  -- copy of the GameMap, doors included
  tokens       jsonb NOT NULL DEFAULT '[]',
  fog          jsonb NOT NULL,
  started_at   timestamptz NOT NULL DEFAULT now(),
  ended_at     timestamptz                      -- null: the scene being played
);

-- One scene played at a time per campaign: the one the players view shows
CREATE UNIQUE INDEX scenes_one_live_idx ON "table".scenes (campaign_id) WHERE ended_at IS NULL;

-- Down Migration

DROP TABLE "table".scenes;

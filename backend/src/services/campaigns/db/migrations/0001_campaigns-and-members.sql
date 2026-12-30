-- Up Migration

-- One row per campaign. Its GM is the member with the 'gm' role (campaigns.members).
CREATE TABLE campaigns.campaigns (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  join_code   text NOT NULL UNIQUE,             -- shown by the GM, typed by the players
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Who is in each campaign, and as what. Users join as themselves for now; their characters
-- will be attached once the characters service exists.
CREATE TABLE campaigns.members (
  campaign_id  uuid NOT NULL REFERENCES campaigns.campaigns (id) ON DELETE CASCADE,
  user_id      uuid NOT NULL,                   -- an auth.users id
  role         text NOT NULL CHECK (role IN ('gm', 'player')),
  joined_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, user_id)
);

-- Exactly one GM per campaign
CREATE UNIQUE INDEX members_one_gm_idx ON campaigns.members (campaign_id) WHERE role = 'gm';
-- "My campaigns"
CREATE INDEX members_user_idx ON campaigns.members (user_id);

-- Down Migration

DROP TABLE campaigns.members;
DROP TABLE campaigns.campaigns;

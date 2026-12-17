-- Up Migration

-- One row per account. The email is stored lowercased (see Email in shared/src/auth).
CREATE TABLE auth.users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text NOT NULL UNIQUE CHECK (email = lower(email)),
  display_name   text NOT NULL,
  password_hash  text NOT NULL,                 -- argon2id, never the password itself
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- One row per refresh token. A token works once: refreshing revokes it and issues the next
-- one of the same family (one family = one signed-in device). Only a hash is stored, so a
-- leak of this table does not leak usable tokens.
CREATE TABLE auth.refresh_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  family_id   uuid NOT NULL,
  token_hash  text NOT NULL UNIQUE,             -- sha256 of the token, in hex
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX refresh_tokens_family_id_idx ON auth.refresh_tokens (family_id);

-- Down Migration

DROP TABLE auth.refresh_tokens;
DROP TABLE auth.users;

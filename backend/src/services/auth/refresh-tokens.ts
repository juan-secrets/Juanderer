import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type pg from 'pg';
import { transaction } from '../../lib/db';

export const REFRESH_TOKEN_TTL_DAYS = 30;

// Two tabs sharing the cookie can refresh at the same moment: the second one presents a token
// the first just replaced. Within this window that is not treated as theft: the token is still
// refused, but its session stays open. The trade-off: a stolen token replayed this soon does not
// sign the thief or the user out.
const CONCURRENT_REFRESH_SECONDS = 30;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// Issues a refresh token. Without a family it starts a new session (a new device signs in).
// Returns the token for the client; only its hash is stored.
export async function issueRefreshToken(
  db: pg.Pool | pg.PoolClient,
  userId: string,
  familyId: string = randomUUID(),
): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.query(
    `INSERT INTO auth.refresh_tokens (user_id, family_id, token_hash, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(days => $4))`,
    [userId, familyId, hashToken(token), REFRESH_TOKEN_TTL_DAYS],
  );
  return token;
}

interface TokenRow {
  id: string;
  user_id: string;
  family_id: string;
  revoked: boolean;
  revoked_just_now: boolean;
  expired: boolean;
}

// Swaps a refresh token for the next one of its session. null when the token is unknown,
// expired or already used. A token used twice means someone else holds a copy (a stolen
// cookie), so the whole session is revoked and both holders have to sign in again.
export function rotateRefreshToken(
  pool: pg.Pool,
  token: string,
): Promise<{ userId: string; refreshToken: string } | null> {
  return transaction(pool, async (client) => {
    // FOR UPDATE: two refreshes of the same token run one after the other
    const { rows } = await client.query<TokenRow>(
      `SELECT id, user_id, family_id,
              revoked_at IS NOT NULL AS revoked,
              revoked_at > now() - make_interval(secs => $2) AS revoked_just_now,
              expires_at <= now() AS expired
       FROM auth.refresh_tokens WHERE token_hash = $1 FOR UPDATE`,
      [hashToken(token), CONCURRENT_REFRESH_SECONDS],
    );
    const row = rows[0];
    if (!row || row.expired) return null;
    if (row.revoked) {
      if (!row.revoked_just_now) await revokeFamily(client, row.family_id);
      return null;
    }
    await client.query('UPDATE auth.refresh_tokens SET revoked_at = now() WHERE id = $1', [row.id]);
    const refreshToken = await issueRefreshToken(client, row.user_id, row.family_id);
    return { userId: row.user_id, refreshToken };
  });
}

// Signs out the device holding this token: every token of its session stops working
export async function revokeSession(db: pg.Pool, token: string): Promise<void> {
  await db.query(
    `UPDATE auth.refresh_tokens SET revoked_at = now()
     WHERE family_id = (SELECT family_id FROM auth.refresh_tokens WHERE token_hash = $1)
       AND revoked_at IS NULL`,
    [hashToken(token)],
  );
}

async function revokeFamily(db: pg.PoolClient, familyId: string): Promise<void> {
  await db.query(
    'UPDATE auth.refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL',
    [familyId],
  );
}

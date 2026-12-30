import type { CampaignRole, CampaignSummary } from 'juanderer-shared';
import type pg from 'pg';
import { transaction } from '../../lib/db';
import { newJoinCode } from './join-codes';

export interface CampaignRow {
  id: string;
  name: string;
  joinCode: string;
  createdAt: string;
}

export interface MemberRow {
  userId: string;
  role: CampaignRole;
  joinedAt: string;
}

interface CampaignRecord {
  id: string;
  name: string;
  join_code: string;
  created_at: Date;
}

function toCampaign(row: CampaignRecord): CampaignRow {
  return {
    id: row.id,
    name: row.name,
    joinCode: row.join_code,
    createdAt: row.created_at.toISOString(),
  };
}

// Two campaigns drawing the same code is very unlikely; a few draws make it impossible in practice
const CODE_ATTEMPTS = 5;

// Inserts with a fresh join code, drawing again when it is already taken
async function withFreshCode<T>(insert: (code: string) => Promise<T | undefined>): Promise<T> {
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
    const result = await insert(newJoinCode());
    if (result !== undefined) return result;
  }
  throw new Error(`no free join code after ${CODE_ATTEMPTS} draws`);
}

// The campaign and its GM, together
export async function createCampaign(
  pool: pg.Pool,
  { name, gmId }: { name: string; gmId: string },
): Promise<CampaignRow> {
  return transaction(pool, async (client) => {
    const campaign = await withFreshCode(async (code) => {
      // ON CONFLICT instead of catching the error: an error would abort the transaction
      const { rows } = await client.query<CampaignRecord>(
        `INSERT INTO campaigns.campaigns (name, join_code) VALUES ($1, $2)
         ON CONFLICT (join_code) DO NOTHING
         RETURNING *`,
        [name, code],
      );
      return rows[0];
    });
    await client.query(
      `INSERT INTO campaigns.members (campaign_id, user_id, role) VALUES ($1, $2, 'gm')`,
      [campaign.id, gmId],
    );
    return toCampaign(campaign);
  });
}

export async function findCampaign(pool: pg.Pool, id: string): Promise<CampaignRow | null> {
  const { rows } = await pool.query<CampaignRecord>(
    'SELECT * FROM campaigns.campaigns WHERE id = $1',
    [id],
  );
  return rows[0] ? toCampaign(rows[0]) : null;
}

export async function findCampaignByCode(pool: pg.Pool, code: string): Promise<CampaignRow | null> {
  const { rows } = await pool.query<CampaignRecord>(
    'SELECT * FROM campaigns.campaigns WHERE join_code = $1',
    [code],
  );
  return rows[0] ? toCampaign(rows[0]) : null;
}

// The campaigns someone runs or plays in, newest first
export async function listCampaigns(pool: pg.Pool, userId: string): Promise<CampaignSummary[]> {
  const { rows } = await pool.query<CampaignRecord & { role: CampaignRole; players: number }>(
    `SELECT c.*, m.role,
            (SELECT count(*)::int FROM campaigns.members p
             WHERE p.campaign_id = c.id AND p.role = 'player') AS players
     FROM campaigns.campaigns c
     JOIN campaigns.members m ON m.campaign_id = c.id AND m.user_id = $1
     ORDER BY c.created_at DESC, c.id`,
    [userId],
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    role: row.role,
    players: row.players,
    createdAt: row.created_at.toISOString(),
  }));
}

// The GM first, then the players in the order they joined
export async function listMembers(pool: pg.Pool, campaignId: string): Promise<MemberRow[]> {
  const { rows } = await pool.query<{ user_id: string; role: CampaignRole; joined_at: Date }>(
    `SELECT user_id, role, joined_at FROM campaigns.members WHERE campaign_id = $1
     ORDER BY role = 'gm' DESC, joined_at, user_id`,
    [campaignId],
  );
  return rows.map((row) => ({
    userId: row.user_id,
    role: row.role,
    joinedAt: row.joined_at.toISOString(),
  }));
}

// null: not in the campaign, or no such campaign
export async function findRole(
  pool: pg.Pool,
  campaignId: string,
  userId: string,
): Promise<CampaignRole | null> {
  const { rows } = await pool.query<{ role: CampaignRole }>(
    'SELECT role FROM campaigns.members WHERE campaign_id = $1 AND user_id = $2',
    [campaignId, userId],
  );
  return rows[0]?.role ?? null;
}

// false: already in the campaign (as a player, or as its GM)
export async function addPlayer(
  pool: pg.Pool,
  campaignId: string,
  userId: string,
): Promise<boolean> {
  const { rowCount } = await pool.query(
    `INSERT INTO campaigns.members (campaign_id, user_id, role) VALUES ($1, $2, 'player')
     ON CONFLICT (campaign_id, user_id) DO NOTHING`,
    [campaignId, userId],
  );
  return rowCount === 1;
}

// Players only: the GM stays with the campaign
export async function removePlayer(
  pool: pg.Pool,
  campaignId: string,
  userId: string,
): Promise<boolean> {
  const { rowCount } = await pool.query(
    `DELETE FROM campaigns.members WHERE campaign_id = $1 AND user_id = $2 AND role = 'player'`,
    [campaignId, userId],
  );
  return rowCount === 1;
}

export async function renameCampaign(pool: pg.Pool, id: string, name: string): Promise<void> {
  await pool.query('UPDATE campaigns.campaigns SET name = $2 WHERE id = $1', [id, name]);
}

// The old code stops working at once
export async function replaceJoinCode(pool: pg.Pool, id: string): Promise<void> {
  await withFreshCode(async (code) => {
    const { rowCount } = await pool.query(
      `UPDATE campaigns.campaigns SET join_code = $2 WHERE id = $1
       AND NOT EXISTS (SELECT 1 FROM campaigns.campaigns WHERE join_code = $2)`,
      [id, code],
    );
    return rowCount === 1 ? true : undefined;
  });
}

// Its members go with it
export async function deleteCampaign(pool: pg.Pool, id: string): Promise<void> {
  await pool.query('DELETE FROM campaigns.campaigns WHERE id = $1', [id]);
}

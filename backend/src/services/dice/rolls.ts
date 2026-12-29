import type { DiceRoll } from 'juanderer-rules';
import type { RollVisibility, StoredRoll } from 'juanderer-shared';
import type pg from 'pg';
import type { Viewer } from './visibility';

interface RollRow {
  id: string;
  user_id: string;
  campaign_id: string | null;
  label: string | null;
  visibility: RollVisibility;
  expression: string;
  total: number;
  detail: string;
  groups: StoredRoll['groups'];
  created_at: Date;
}

function toRoll(row: RollRow): StoredRoll {
  return {
    shown: true,
    id: row.id,
    userId: row.user_id,
    campaignId: row.campaign_id,
    label: row.label,
    visibility: row.visibility,
    expression: row.expression,
    total: row.total,
    detail: row.detail,
    groups: row.groups,
    createdAt: row.created_at.toISOString(),
  };
}

export async function insertRoll(
  db: pg.Pool,
  roll: {
    userId: string;
    campaignId?: string;
    label?: string;
    visibility: RollVisibility;
    result: DiceRoll;
  },
): Promise<StoredRoll> {
  const { rows } = await db.query<RollRow>(
    `INSERT INTO dice.rolls (user_id, campaign_id, label, visibility, expression, total, detail, groups)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      roll.userId,
      roll.campaignId ?? null,
      roll.label ?? null,
      roll.visibility,
      roll.result.expression,
      roll.result.total,
      roll.result.detail,
      JSON.stringify(roll.result.groups),
    ],
  );
  return toRoll(rows[0]);
}

// Newest first. `before`: a roll id, to get the page after it. Asks for one roll more than
// `limit` to know whether there is a next page. `userId` keeps one person's rolls; `viewer` is
// who asks: the hidden rolls they may not know of are left out here, like canKnowOf() does,
// so a page stays full and nextBefore is never a hidden roll's id.
export async function listRolls(
  db: pg.Pool,
  filter: {
    campaignId?: string;
    userId?: string;
    before?: string;
    limit: number;
    viewer: Viewer;
  },
): Promise<{ rolls: StoredRoll[]; nextBefore: string | null }> {
  const { rows } = await db.query<RollRow>(
    `SELECT * FROM dice.rolls
     WHERE ($1::uuid IS NULL OR campaign_id = $1)
       AND ($2::uuid IS NULL OR user_id = $2)
       AND ($3::uuid IS NULL
            OR (created_at, id) < (SELECT created_at, id FROM dice.rolls WHERE id = $3))
       AND ($5::boolean OR visibility <> 'hidden' OR user_id = $6)
     ORDER BY created_at DESC, id DESC
     LIMIT $4`,
    [
      filter.campaignId ?? null,
      filter.userId ?? null,
      filter.before ?? null,
      filter.limit + 1,
      filter.viewer.isGm,
      filter.viewer.userId,
    ],
  );
  const page = rows.slice(0, filter.limit);
  return {
    rolls: page.map(toRoll),
    nextBefore: rows.length > filter.limit ? page[page.length - 1].id : null,
  };
}

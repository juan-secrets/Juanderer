import type { DiceRoll } from 'juanderer-rules';
import type { RollVisibility, StoredRoll } from 'juanderer-shared';
import type pg from 'pg';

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

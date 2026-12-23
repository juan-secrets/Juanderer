import type { User } from 'juanderer-shared';
import type pg from 'pg';

interface UserRow {
  id: string;
  email: string;
  display_name: string;
  password_hash: string;
  created_at: Date;
}

// The public shape: the password hash never leaves this file
function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    createdAt: row.created_at.toISOString(),
  };
}

// null when the email already has an account
export async function insertUser(
  db: pg.Pool,
  account: { email: string; displayName: string; passwordHash: string },
): Promise<User | null> {
  const { rows } = await db.query<UserRow>(
    `INSERT INTO auth.users (email, display_name, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING
     RETURNING *`,
    [account.email, account.displayName, account.passwordHash],
  );
  return rows[0] ? toUser(rows[0]) : null;
}

export async function findUserByEmail(
  db: pg.Pool,
  email: string,
): Promise<{ user: User; passwordHash: string } | null> {
  const { rows } = await db.query<UserRow>('SELECT * FROM auth.users WHERE email = $1', [email]);
  return rows[0] ? { user: toUser(rows[0]), passwordHash: rows[0].password_hash } : null;
}

export async function findUserById(db: pg.Pool, id: string): Promise<User | null> {
  const { rows } = await db.query<UserRow>('SELECT * FROM auth.users WHERE id = $1', [id]);
  return rows[0] ? toUser(rows[0]) : null;
}

// Display names of these accounts, for other services (see lib/users.ts)
export async function findDisplayNames(
  db: pg.Pool,
  ids: string[],
): Promise<{ id: string; displayName: string }[]> {
  const { rows } = await db.query<{ id: string; display_name: string }>(
    'SELECT id, display_name FROM auth.users WHERE id = ANY($1::uuid[])',
    [ids],
  );
  return rows.map((row) => ({ id: row.id, displayName: row.display_name }));
}

// Makes sure the local development database exists, creating it on the first run.
// Used by `npm run setup`. Does nothing when DATABASE_URL points at another database.
import readline from 'node:readline';
import { Writable } from 'node:stream';
import pg from 'pg';
import { databaseUrl, defaultDatabase } from '../config';

// PostgreSQL error codes: wrong password or unknown user, unknown database
const AUTH_FAILED = '28P01';
const UNKNOWN_DATABASE = '3D000';

function errorCode(err: unknown): string | undefined {
  return (err as { code?: string }).code;
}

// Reads a line without echoing it, so the password does not stay on screen
function askHidden(question: string): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    muted = true;
  });
}

// Git Bash's default window (mintty) gives Node no terminal, so it cannot ask questions
async function askAdminPassword(): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new Error(
      'this terminal cannot ask for the password (Git Bash does that). Either pass it directly:\n' +
        "  POSTGRES_PASSWORD='your-postgres-password' npm run setup\n" +
        'or run `npm run setup` from PowerShell or the VS Code terminal.',
    );
  }
  return askHidden('Password of the "postgres" user (chosen when installing PostgreSQL): ');
}

async function canConnect(): Promise<boolean> {
  const client = new pg.Client({ connectionString: databaseUrl });
  try {
    await client.connect();
    return true;
  } catch (err) {
    const code = errorCode(err);
    if (code === AUTH_FAILED || code === UNKNOWN_DATABASE) return false;
    if (code === 'ECONNREFUSED') {
      throw new Error('cannot reach PostgreSQL on localhost:5432: is it installed and running?', {
        cause: err,
      });
    }
    throw err;
  } finally {
    await client.end().catch(() => {});
  }
}

// Creates the juanderer user and database, logged in as the `postgres` superuser
async function createDefaultDatabase(): Promise<void> {
  const { user, password, database } = defaultDatabase;
  console.log(`First run: creating the "${database}" database. This is asked only once.`);
  const adminPassword = process.env.POSTGRES_PASSWORD ?? (await askAdminPassword());
  if (!adminPassword) throw new Error('no password given for the "postgres" user');

  const admin = new pg.Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: adminPassword,
    database: 'postgres',
  });
  await admin.connect();
  try {
    const role = await admin.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [user]);
    // Also resets the password, in case the user existed with another one
    const verb = role.rowCount === 0 ? 'CREATE' : 'ALTER';
    await admin.query(`${verb} ROLE ${user} LOGIN PASSWORD '${password}'`);

    const db = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
    if (db.rowCount === 0) await admin.query(`CREATE DATABASE ${database} OWNER ${user}`);
  } finally {
    await admin.end();
  }
  console.log(`created user "${user}" and database "${database}"`);
}

export async function ensureDatabase(): Promise<void> {
  if (await canConnect()) return;
  if (process.env.DATABASE_URL) {
    throw new Error('cannot log in with DATABASE_URL from backend/.env: check it or delete it');
  }
  await createDefaultDatabase();
}

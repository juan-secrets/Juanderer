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

// Why the app could not log in: `ok`, the password of its user was refused, or its database
// does not exist yet
type Connection = 'ok' | 'wrong-password' | 'no-database';

async function tryConnect(): Promise<Connection> {
  const client = new pg.Client({ connectionString: databaseUrl });
  try {
    await client.connect();
    return 'ok';
  } catch (err) {
    const code = errorCode(err);
    if (code === AUTH_FAILED) return 'wrong-password';
    if (code === UNKNOWN_DATABASE) return 'no-database';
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

// Creates the juanderer user and database, logged in as the `postgres` superuser.
// `connection` says why the app could not log in, so an existing user is changed only when
// its password was the problem.
async function createDefaultDatabase(connection: Connection): Promise<void> {
  const { user, password, database } = defaultDatabase;
  console.log(`Setting up the "${database}" database. This is asked only once.`);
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
    // CREATE ROLE and CREATE DATABASE take no bind parameters: names and password are quoted
    // instead, so this stays safe even if they ever come from user input
    const role = pg.escapeIdentifier(user);
    const login = `LOGIN PASSWORD ${pg.escapeLiteral(password)}`;
    const exists = await admin.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [user]);
    if (exists.rowCount === 0) {
      await admin.query(`CREATE ROLE ${role} ${login}`);
      console.log(`created user "${user}"`);
    } else if (connection === 'wrong-password') {
      // A "juanderer" user already exists with another password: this project's local user,
      // made by an earlier setup. Say so before changing it, never silently.
      console.warn(
        `The "${user}" user already exists with another password: resetting it to the default ` +
          'one from backend/src/config.ts. If another project uses this user, set DATABASE_URL instead.',
      );
      await admin.query(`ALTER ROLE ${role} ${login}`);
    }

    const db = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
    if (db.rowCount === 0) {
      await admin.query(`CREATE DATABASE ${pg.escapeIdentifier(database)} OWNER ${role}`);
      console.log(`created database "${database}"`);
    }
  } finally {
    await admin.end();
  }
}

export async function ensureDatabase(): Promise<void> {
  const connection = await tryConnect();
  if (connection === 'ok') return;
  if (process.env.DATABASE_URL) {
    throw new Error('cannot log in with DATABASE_URL from backend/.env: check it or delete it');
  }
  await createDefaultDatabase(connection);
}

import pg from 'pg';

// Connection pool to PostgreSQL; connects lazily on the first query
export function createPool(connectionString: string | undefined): pg.Pool {
  const pool = new pg.Pool({ connectionString });
  // Prevents a dropped idle connection from crashing the service
  pool.on('error', (err) => console.error('postgres error:', err.message));
  return pool;
}

// Runs `work` in a transaction: committed if it returns, rolled back if it throws
export async function transaction<T>(
  pool: pg.Pool,
  work: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

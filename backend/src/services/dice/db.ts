import { databaseUrl } from '../../config';
import { createPool } from '../../lib/db';

// Connection pool of the dice service; connects on the first query
export const pool = createPool(databaseUrl);

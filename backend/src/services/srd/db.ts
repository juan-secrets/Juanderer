import { databaseUrl } from '../../config';
import { createPool } from '../../lib/db';

// Connection pool of the srd service and its import scripts; connects on the first query
export const pool = createPool(databaseUrl);

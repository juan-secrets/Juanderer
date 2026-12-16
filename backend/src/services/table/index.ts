import express from 'express';
import { services } from '../../config';
import { pool } from './db';

// Live games: scenes copied from maps, tokens, fog, initiative, combat log
const app = express();
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ service: 'table', database: 'connected' });
  } catch {
    res.json({ service: 'table', database: 'disconnected' });
  }
});

app.listen(services.table.port, () => {
  console.log(`table service listening on http://localhost:${services.table.port}`);
});

import express from 'express';
import { services } from '../../config';
import { pool } from './db';

// Maps as the GM draws them: grid, background, layers, walls, doors
const app = express();
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ service: 'maps', database: 'connected' });
  } catch {
    res.json({ service: 'maps', database: 'disconnected' });
  }
});

app.listen(services.maps.port, () => {
  console.log(`maps service listening on http://localhost:${services.maps.port}`);
});

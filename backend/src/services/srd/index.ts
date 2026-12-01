import express from 'express';
import { services } from '../../config';
import { pool } from './db';
import { getBackground, latestImport, listBackgrounds } from './store';

const app = express();

// Read-only SRD reference data, filled by `npm run setup` / `npm run srd:import`

// Which SRD version is in the database, and when it was imported
app.get('/version', async (_req, res) => {
  const current = await latestImport(pool);
  if (!current) {
    res.status(404).json({ error: 'SRD not imported yet: run `npm run setup`' });
    return;
  }
  res.json(current);
});

app.get('/backgrounds', async (_req, res) => {
  res.json(await listBackgrounds(pool));
});

app.get('/backgrounds/:slug', async (req, res) => {
  const background = await getBackground(pool, req.params.slug);
  if (!background) {
    res.status(404).json({ error: 'background not found' });
    return;
  }
  res.json(background);
});

app.listen(services.srd.port, () => {
  console.log(`srd service listening on http://localhost:${services.srd.port}`);
});

import express from 'express';
import { services } from '../../config';
import { categories, findCategory } from './categories';
import { pool } from './db';
import { countEntries, getEntry, latestImport, listEntries } from './store';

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

// Every category with the number of entries stored in the database
app.get('/categories', async (_req, res) => {
  const counts = await countEntries(pool);
  res.json(categories.map(({ name, label }) => ({ name, label, count: counts[name] ?? 0 })));
});

app.get('/:category', async (req, res) => {
  if (!findCategory(req.params.category)) {
    res.status(404).json({ error: 'unknown SRD category' });
    return;
  }
  res.json(await listEntries(pool, req.params.category));
});

app.get('/:category/:slug', async (req, res) => {
  const entry = await getEntry(pool, req.params.category, req.params.slug);
  if (!entry) {
    res.status(404).json({ error: 'SRD entry not found' });
    return;
  }
  res.json(entry);
});

app.listen(services.srd.port, () => {
  console.log(`srd service listening on http://localhost:${services.srd.port}`);
});

import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.join(import.meta.dirname, 'data');

// Reads a JSON file of the data/ folder
export function readDataFile(file: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf8'));
}

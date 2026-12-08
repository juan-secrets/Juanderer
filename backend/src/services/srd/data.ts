// Where the SRD data comes from.
// - Source files (the SRD itself) are not in the repository: they are downloaded once from
//   the commit of 5e-bits/5e-database pinned in data/manifest.json, checked against their
//   SHA-256, and kept in backend/.srd-cache/. From then on everything works offline.
// - Our own files (hand-written effects, spell corrections, the manifest) live in data/.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.join(import.meta.dirname, 'data');

export interface SourceFile {
  path: string; // in the source repository, for example "src/2024/en/5e-SRD-Skills.json"
  sha256: string;
}

export interface Manifest {
  srdVersion: string;
  source: string;
  sourceCommit: string;
  files: Record<string, SourceFile>;
}

export const manifest = JSON.parse(
  fs.readFileSync(path.join(dataDir, 'manifest.json'), 'utf8'),
) as Manifest;

// One folder per source commit, so changing the pinned commit never mixes two versions
export function cacheDir(): string {
  const root =
    process.env.SRD_CACHE_DIR ?? path.resolve(import.meta.dirname, '../../../.srd-cache');
  return path.join(root, manifest.sourceCommit);
}

function sha256(content: Buffer): string {
  return createHash('sha256').update(content).digest('hex');
}

function rawUrl(file: SourceFile): string {
  const repo = manifest.source.replace('https://github.com/', '');
  return `https://raw.githubusercontent.com/${repo}/${manifest.sourceCommit}/${file.path}`;
}

// Downloads the source files that are missing from the cache or don't match their
// checksum. Does nothing (and needs no network) once the cache is complete.
export async function ensureSourceData(log: (message: string) => void = () => {}): Promise<void> {
  const dir = cacheDir();
  fs.mkdirSync(dir, { recursive: true });
  const missing = Object.entries(manifest.files).filter(([name, file]) => {
    const target = path.join(dir, name);
    return !fs.existsSync(target) || sha256(fs.readFileSync(target)) !== file.sha256;
  });
  if (missing.length === 0) return;

  log(`downloading ${missing.length} SRD source files from ${manifest.source}...`);
  for (const [name, file] of missing) {
    let content: Buffer;
    try {
      const res = await fetch(rawUrl(file));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      content = Buffer.from(await res.arrayBuffer());
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new Error(
        `could not download ${file.path} (${reason}). The SRD is downloaded once, then works offline: connect to the internet and run the command again.`,
        { cause: err },
      );
    }
    if (sha256(content) !== file.sha256) {
      throw new Error(`${file.path} does not match the checksum in data/manifest.json`);
    }
    // Written under another name first, so an interrupted download never leaves half a file
    const target = path.join(dir, name);
    fs.writeFileSync(`${target}.part`, content);
    fs.renameSync(`${target}.part`, target);
  }
  log(`SRD source files saved in ${dir}`);
}

// Reads a source file from the cache, or one of our files from data/
export function readDataFile(file: string): unknown {
  if (file in manifest.files) {
    const cached = path.join(cacheDir(), file);
    if (!fs.existsSync(cached)) {
      throw new Error(`${file} is not downloaded yet: run \`npm run srd:fetch\` once`);
    }
    return JSON.parse(fs.readFileSync(cached, 'utf8'));
  }
  return JSON.parse(fs.readFileSync(path.join(dataDir, file), 'utf8'));
}

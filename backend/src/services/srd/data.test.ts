import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheDir, ensureSourceData, manifest, readDataFile } from './data';

// Each test gets an empty cache folder and a fake network, serving the real cached files
const realCache = cacheDir();
let fetched: string[];

function serve(transform: (content: Buffer) => Buffer = (c) => c) {
  vi.stubGlobal('fetch', async (url: string) => {
    fetched.push(url);
    const name = Object.entries(manifest.files).find(([, f]) => url.endsWith(f.path))![0];
    const content = transform(fs.readFileSync(path.join(realCache, name)));
    return new Response(new Uint8Array(content));
  });
}

beforeEach(() => {
  fetched = [];
  process.env.SRD_CACHE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'srd-cache-'));
});

afterEach(() => {
  fs.rmSync(process.env.SRD_CACHE_DIR!, { recursive: true, force: true });
  delete process.env.SRD_CACHE_DIR;
  vi.unstubAllGlobals();
});

describe('SRD source files', () => {
  it('downloads every file once from the pinned commit, then works offline', async () => {
    serve();
    await ensureSourceData();
    expect(fetched).toHaveLength(Object.keys(manifest.files).length);
    expect(fetched[0]).toMatch(
      new RegExp(
        `^https://raw\\.githubusercontent\\.com/5e-bits/5e-database/${manifest.sourceCommit}/src/2024/en/`,
      ),
    );
    expect(readDataFile('skills.json')).toHaveLength(18);

    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    await expect(ensureSourceData()).resolves.toBeUndefined();
  });

  it('downloads again a file that was changed in the cache', async () => {
    serve();
    await ensureSourceData();
    fs.writeFileSync(path.join(cacheDir(), 'skills.json'), '[]');
    fetched = [];
    await ensureSourceData();
    expect(fetched).toEqual([expect.stringContaining('5e-SRD-Skills.json')]);
  });

  it('refuses a download that does not match its checksum', async () => {
    serve(() => Buffer.from('[]'));
    await expect(ensureSourceData()).rejects.toThrow(/does not match the checksum/);
    expect(fs.readdirSync(cacheDir())).toEqual([]);
  });

  it('explains what to do when the first download fails', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('getaddrinfo ENOTFOUND')));
    await expect(ensureSourceData()).rejects.toThrow(/connect to the internet/);
    expect(() => readDataFile('skills.json')).toThrow(/npm run srd:fetch/);
  });

  it('reads our own files from data/', () => {
    expect(readDataFile('spell-actions.json')).toBeTypeOf('object');
  });
});

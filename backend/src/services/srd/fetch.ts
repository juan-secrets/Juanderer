// Downloads the SRD source files once: `npm run srd:fetch`. Setup and import do it too when
// needed; this is for getting the data ahead of time, before going offline.
import { ensureSourceData } from './data';

try {
  await ensureSourceData(console.log);
  console.log('SRD source files are ready');
} catch (err) {
  console.error('SRD download failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
}

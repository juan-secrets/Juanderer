// Vitest global setup: makes sure the SRD source files are downloaded before any test reads
// them. Needs the internet only the first time.
import { ensureSourceData } from './data';

export default async function setup(): Promise<void> {
  await ensureSourceData(console.log);
}

// The rules engine: pure TypeScript shared by the backend (which decides), the web app and the
// mobile app (instant previews). No I/O and no hidden randomness: callers pass the random source.
export * from './dice/index';

// Zod schemas and types shared by the backend services and the frontend.
// Every REST payload and socket event is defined here once, then validated on both sides.
export * from './geometry';
export * from './maps/index';
export * from './table/index';
export * from './errors';
export * from './auth/index';
export * from './srd/index';
export * from './campaigns/index';
export * from './dice/index';

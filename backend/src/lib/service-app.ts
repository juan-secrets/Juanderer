import express, { type Express, type Router } from 'express';
import { errorHandler, notFound } from './errors';
import { identify } from './identity';

export interface ServiceAppOptions {
  // Shared secret proving a request comes from the gateway or another service
  internalToken: string;
  // Largest JSON body accepted, 413 above it. Raise it only for a service that needs more.
  bodyLimit?: string;
}

// Builds a service's Express app without listening. index.ts listens in development; tests
// (and later the single production process) use the app directly.
export function createServiceApp(
  routes: Router,
  { internalToken, bodyLimit = '100kb' }: ServiceAppOptions,
): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: bodyLimit }));
  app.use(identify(internalToken));
  app.use(routes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

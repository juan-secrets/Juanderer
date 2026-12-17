import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ApiError } from 'juanderer-shared';

// Thrown by route handlers. The error handler turns it into the shared ApiError body.
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function errorBody(code: string, message: string, fields?: Record<string, string>) {
  return { error: { code, message, ...(fields && { fields }) } } satisfies ApiError;
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json(errorBody('not_found', 'This route does not exist.'));
};

// Last middleware of every app: answers every error with the same JSON shape.
// Express 5 forwards the errors thrown by async handlers here.
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) {
    res.status(err.status).json(errorBody(err.code, err.message, err.fields));
    return;
  }
  // Rejected by express.json() before reaching any route
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json(errorBody('invalid_json', 'The request body is not valid JSON.'));
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json(errorBody('body_too_large', 'The request body is too large.'));
    return;
  }
  console.error(err);
  res.status(500).json(errorBody('internal_error', 'Something went wrong on our side.'));
};

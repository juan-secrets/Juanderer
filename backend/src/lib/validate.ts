import { fieldErrors } from 'juanderer-shared';
import type { z } from 'zod';
import { HttpError } from './errors';

// Checks a request body against a shared schema and returns the parsed (trimmed...) value.
// Fails with a 400 that lists one message per invalid field.
export function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new HttpError(
      400,
      'invalid_input',
      'Some fields are invalid.',
      fieldErrors(result.error),
    );
  }
  return result.data;
}

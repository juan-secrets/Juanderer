import { z } from 'zod';

// Body of every error a service answers: a stable code for programs, a sentence for people.
// fields: one message per invalid input, so a form can show each message next to its field.
export const ApiError = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    fields: z.record(z.string(), z.string()).optional(),
  }),
});
export type ApiError = z.infer<typeof ApiError>;

// One message per invalid field, keyed by its path ("email", "address.city"...).
// The first problem of each field wins: a form shows one message at a time.
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    // An issue on the whole body (not an object, for example) belongs to no field
    if (key) fields[key] ??= issue.message;
  }
  return fields;
}

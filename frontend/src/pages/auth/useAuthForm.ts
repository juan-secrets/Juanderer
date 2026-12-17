import { fieldErrors } from 'juanderer-shared';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import type { z } from 'zod';
import { ApiError } from '../../api/client';

// State of a sign-in or register form: checks the values with the same schema as the server,
// sends them, and shows the errors. After a failed submit, focus moves to the first invalid
// field (or to the message), so keyboard and screen reader users land on the problem.
export function useAuthForm<T extends z.ZodType>(
  schema: T,
  submit: (values: z.infer<T>) => Promise<void>,
) {
  const formRef = useRef<HTMLFormElement>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Bumped after each failed submit: the effect below then moves the focus
  const [failures, setFailures] = useState(0);

  useEffect(() => {
    if (failures === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus();
  }, [failures]);

  function fail(nextFields: Record<string, string>, nextAlert: string | null) {
    setFields(nextFields);
    setAlert(nextAlert);
    setFailures((count) => count + 1);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = schema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      fail(fieldErrors(parsed.error), null);
      return;
    }
    setPending(true);
    try {
      await submit(parsed.data);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length > 0) fail(err.fields, null);
      else fail({}, err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setPending(false);
    }
  }

  return { formRef, fields, alert, pending, onSubmit };
}

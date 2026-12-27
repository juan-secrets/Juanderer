import { fieldErrors } from 'juanderer-shared';
import { type ComponentRef, useRef, useState } from 'react';
import { AccessibilityInfo, type TextInput } from 'react-native';
import type { z } from 'zod';
import { ApiError } from '../../api';

type Input = ComponentRef<typeof TextInput>;

// State of a sign-in or register form: checks the values with the same schema as the server,
// sends them, and shows the errors. After a failed submit, the first invalid field gets the
// focus and screen readers announce its message (or the message of the whole form).
export function useAuthForm<Name extends string, Schema extends z.ZodType>(
  names: readonly Name[],
  schema: Schema,
  submit: (values: z.infer<Schema>) => Promise<void>,
) {
  const [values, setValues] = useState(
    () => Object.fromEntries(names.map((name) => [name, ''])) as Record<Name, string>,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const inputs = useRef<Partial<Record<Name, Input | null>>>({});

  function fail(nextErrors: Record<string, string>, nextAlert: string | null) {
    setErrors(nextErrors);
    setAlert(nextAlert);
    const first = names.find((name) => nextErrors[name]);
    if (first) inputs.current[first]?.focus();
    const message = first ? nextErrors[first] : nextAlert;
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }

  async function onSubmit() {
    if (pending) return;
    const parsed = schema.safeParse(values);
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

  // Props of the FormField for one input. The keyboard's return key goes to the next field,
  // and sends the form from the last one.
  function field(name: Name) {
    const index = names.indexOf(name);
    const next = names[index + 1];
    return {
      value: values[name],
      onChangeText: (text: string) => setValues((current) => ({ ...current, [name]: text })),
      error: errors[name],
      inputRef: (input: Input | null) => {
        inputs.current[name] = input;
      },
      returnKeyType: next ? ('next' as const) : ('done' as const),
      submitBehavior: next ? ('submit' as const) : ('blurAndSubmit' as const),
      onSubmitEditing: () => (next ? inputs.current[next]?.focus() : onSubmit()),
    };
  }

  return { field, alert, pending, onSubmit };
}

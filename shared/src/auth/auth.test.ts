import { describe, expect, it } from 'vitest';
import { fieldErrors } from '../errors';
import { LoginInput, RegisterInput, User } from './index';

const valid = { displayName: 'Lyra', email: 'lyra@example.com', password: 'correct horse' };

function errorsOf(input: unknown) {
  const result = RegisterInput.safeParse(input);
  return result.success ? {} : fieldErrors(result.error);
}

describe('RegisterInput', () => {
  it('accepts a valid account', () => {
    expect(RegisterInput.safeParse(valid).success).toBe(true);
  });

  it('trims and lowercases the email, and trims the name', () => {
    const input = RegisterInput.parse({
      ...valid,
      email: '  Lyra@Example.COM ',
      displayName: ' Lyra ',
    });
    expect(input.email).toBe('lyra@example.com');
    expect(input.displayName).toBe('Lyra');
  });

  it('keeps the password exactly as typed', () => {
    expect(RegisterInput.parse({ ...valid, password: ' spaces ok ' }).password).toBe(' spaces ok ');
  });

  it('explains an empty and a malformed email differently', () => {
    expect(errorsOf({ ...valid, email: '  ' }).email).toBe('Enter your email address.');
    expect(errorsOf({ ...valid, email: 'lyra' }).email).toMatch(/valid email address/);
  });

  it('rejects a password shorter than 8 or longer than 128 characters', () => {
    expect(errorsOf({ ...valid, password: 'short' }).password).toBe('Use at least 8 characters.');
    expect(errorsOf({ ...valid, password: 'x'.repeat(129) }).password).toMatch(/at most 128/);
  });

  it('rejects an empty or too long display name', () => {
    expect(errorsOf({ ...valid, displayName: '   ' }).displayName).toMatch(/Enter the name/);
    expect(errorsOf({ ...valid, displayName: 'x'.repeat(41) }).displayName).toMatch(/at most 40/);
  });

  it('reports one message per invalid field', () => {
    expect(Object.keys(errorsOf({}))).toEqual(['displayName', 'email', 'password']);
  });
});

describe('LoginInput', () => {
  it('does not apply the password rules: an old short password can still sign in', () => {
    expect(LoginInput.safeParse({ email: 'lyra@example.com', password: 'x' }).success).toBe(true);
  });

  it('requires both fields', () => {
    const result = LoginInput.safeParse({ email: ' ', password: '' });
    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    });
  });
});

describe('User', () => {
  it('never carries a password hash', () => {
    const user = User.parse({
      id: '00000000-0000-4000-8000-000000000001',
      email: 'lyra@example.com',
      displayName: 'Lyra',
      createdAt: '2026-12-15T10:00:00.000Z',
      passwordHash: '$argon2id$...',
    });
    expect(user).not.toHaveProperty('passwordHash');
  });
});

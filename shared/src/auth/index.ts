import { z } from 'zod';

// Accounts and sessions: the auth service, reached at /api/auth/*.
// The web keeps its session in HttpOnly cookies set by the server. The mobile app sends the
// BEARER_TRANSPORT header and gets the tokens in the body instead (see BearerAuthResponse).

// Stored lowercased, so "Lyra@Example.com" and "lyra@example.com" are the same account
export const Email = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .toLowerCase()
  .pipe(z.email('Enter a valid email address, like name@example.com.'));

// Length only, as NIST recommends: no forced digits or symbols
export const Password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(128, 'Use at most 128 characters.');

export const DisplayName = z
  .string()
  .trim()
  .min(1, 'Enter the name other players will see.')
  .max(40, 'Use at most 40 characters.');

export const RegisterInput = z.object({
  displayName: DisplayName,
  email: Email,
  password: Password,
});
export type RegisterInput = z.infer<typeof RegisterInput>;

// No format rules on sign in: a wrong email simply does not match any account
export const LoginInput = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').toLowerCase(),
  password: z.string().min(1, 'Enter your password.'),
});
export type LoginInput = z.infer<typeof LoginInput>;

export const User = z.object({
  id: z.uuid(),
  email: z.string(),
  displayName: z.string(),
  createdAt: z.iso.datetime(),
});
export type User = z.infer<typeof User>;

// Answer of register, login, refresh and GET /me
export const AuthResponse = z.object({ user: User });
export type AuthResponse = z.infer<typeof AuthResponse>;

// Mobile only. Requests with this header get their tokens in the body instead of cookies,
// then send the access token as "Authorization: Bearer <token>".
export const BEARER_TRANSPORT = { header: 'x-auth-transport', value: 'bearer' } as const;

export const TokenPair = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  // Lifetime of the access token, in seconds
  expiresIn: z.number().int().positive(),
});
export type TokenPair = z.infer<typeof TokenPair>;

export const BearerAuthResponse = AuthResponse.extend({ tokens: TokenPair });
export type BearerAuthResponse = z.infer<typeof BearerAuthResponse>;

// Mobile only: body of POST /refresh and POST /logout (the web sends a cookie instead)
export const RefreshInput = z.object({ refreshToken: z.string().min(1) });
export type RefreshInput = z.infer<typeof RefreshInput>;

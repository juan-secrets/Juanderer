# Authentication

- **Date:** 2026-12-15

## Context

Players and Game Masters need an account on the web and on the mobile app. The subject asks for hashed passwords, secure sessions and accessible forms (issue #5). The gateway has to know who is calling before it forwards a request, and the services must not be fooled by a client that claims to be someone else.

## Decision

An `auth` service owns the accounts and the sessions. The gateway checks who is calling; every other service only reads the result.

| Concern             | Decision                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Passwords           | argon2id, OWASP minimum settings (19 MiB, 2 passes, 1 thread). Length rules only: 8 to 128 characters                         |
| Access token        | JWT (HS256, `JWT_SECRET`), 15 minutes, holds the user id. Signed by `auth`, checked by the gateway                            |
| Refresh token       | 32 random bytes, 30 days, stored as a SHA-256 hash. Works once: each refresh replaces it (rotation)                           |
| Web transport       | Both tokens in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production). The refresh cookie only goes to `/api/auth`       |
| Mobile transport    | `X-Auth-Transport: bearer` on auth calls: tokens come back in the body, then `Authorization: Bearer <access token>`           |
| Mobile storage      | Access token in memory only; refresh token in the phone's secure storage (`expo-secure-store`), kept across restarts          |
| Identity downstream | The gateway drops any `x-user-id` sent by the client, sets the verified one and adds `x-internal-token`                       |
| Caller's IP         | The gateway sets `x-client-ip`, read from `X-Forwarded-For` only as many hops deep as `TRUST_PROXY` says                      |
| Brute force         | 10 failed sign-ins per email per 15 minutes, then 429. Unknown emails take as long as wrong passwords and get the same answer |
| Flooding            | 100 sign-ins and registrations per IP per 15 minutes, successful or not, then 429: each one costs a password hash             |

### Routes (`/api/auth/*`)

| Route            | Does                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------- |
| `POST /register` | Creates the account and signs it in (201). `409 email_taken`, `429 too_many_requests`     |
| `POST /login`    | Signs in (200). `401 invalid_credentials`, `429 too_many_attempts` or `too_many_requests` |
| `POST /refresh`  | Swaps the refresh token for new tokens. `401 session_expired`                             |
| `POST /logout`   | Revokes the session of this device and clears the cookies (204)                           |
| `GET /me`        | The signed-in user. `401 not_signed_in`                                                   |

Bodies and answers are the Zod schemas of `shared/src/auth`. Every error has the shape `{ error: { code, message, fields? } }` (`shared/src/errors.ts`): `fields` holds one message per invalid input, which the forms show next to each field.

### Sessions and stolen tokens

Each sign-in starts a _family_ of refresh tokens (one per device). Presenting a token that was already replaced means someone else has a copy, so the whole family is revoked and both holders must sign in again. Two tabs refreshing at the same moment present the same token: within 30 seconds this is not treated as theft. The frontend sends its request again after a failed refresh, because the other tab has already renewed the shared cookies.

### Using the identity in a service

`createServiceApp()` (`backend/src/lib/service-app.ts`) sets `req.userId` only when the request carries the right internal token, which only the gateway and the other services know. A route that needs a user calls `requireUserId(req)`, which answers 401 otherwise. `req.clientIp` is the caller's IP the gateway saw, or the connection's IP when the internal token is missing.

The services listen on `127.0.0.1` only, in development too: the development internal token is public, so nobody else on the network may reach them. Docker Compose publishes the site on `127.0.0.1:8080` for the same reason, since its secrets are written in `docker-compose.yml`.

## Options considered

| Option                                        | Verdict                                                                                                                                |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **JWT + rotating refresh token in cookies**   | **Chosen.** The gateway checks a token without a database call; the refresh token can still be revoked; page scripts never see either. |
| Access token in memory, refresh token cookie  | Rejected: same code path as mobile, but every page load needs a refresh before the first call, and a script can read the token.        |
| Server sessions (session id in a cookie)      | Rejected: every request through the gateway would need a database lookup, and mobile would need a second mechanism anyway.             |
| Third-party provider (Auth0, Clerk, Supabase) | Rejected: free tiers and accounts to manage, and the subject grades our own handling of passwords and sessions.                        |

## Limits

- Expired and revoked refresh tokens stay in `auth.refresh_tokens`; a cleanup job can come later.
- The per-email limit lets someone lock an account out of password sign-in for 15 minutes. Accepted: it protects against guessing, which matters more here.
- Everyone behind one network address (a school or office) shares the 100 requests per IP. Many IPs at once (a botnet) are not stopped, but only 4 passwords are hashed at a time (Node's thread pool), so memory use stays bounded.
- `TRUST_PROXY` must match the real number of proxies. Too low, every caller shares the proxy's IP and one limit; too high, a client can pick its own IP with `X-Forwarded-For`.
- In production the web host must forward `/api/*` to the server (Vercel or Netlify rewrite) so the cookies stay on the site's own domain with `SameSite=Lax`.

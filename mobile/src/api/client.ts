import {
  ApiError as ApiErrorBody,
  BEARER_TRANSPORT,
  BearerAuthResponse,
  type LoginInput,
  type RegisterInput,
  type User,
} from 'juanderer-shared';

// Calls the API through the gateway, and keeps the session of this phone.
// The app asks for its tokens in the response body (BEARER_TRANSPORT): the access token stays in
// memory and goes in the Authorization header; the refresh token is kept in a SessionStore, so
// the session survives a restart of the app.

// Error answered by the API: its code, its sentence for people, and one message per field
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;

  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

// Where the refresh token is kept between launches (the phone's secure storage in the app)
export interface SessionStore {
  load(): Promise<string | null>;
  save(refreshToken: string): Promise<void>;
  clear(): Promise<void>;
}

export interface ApiClientOptions {
  // Address of the gateway, without /api: http://192.168.1.10:3000
  baseUrl: string;
  store: SessionStore;
  fetch?: typeof fetch;
  // A phone on a bad network can wait minutes for an answer: give up after this
  timeoutMs?: number;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

// An answer read to its end: the body comes as text, parsed by whoever needs it
interface Answer {
  status: number;
  ok: boolean;
  text: string;
}

// Calls where a 401 means "wrong credentials" or "no session", not "renew the session"
const NO_REFRESH = new Set(['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']);

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function toApiError(answer: Answer): ApiError {
  const parsed = ApiErrorBody.safeParse(parseJson(answer.text));
  if (!parsed.success) {
    const message = `Something went wrong (error ${answer.status}).`;
    return new ApiError(answer.status, 'http_error', message);
  }
  const { code, message, fields } = parsed.data.error;
  return new ApiError(answer.status, code, message, fields);
}

const sessionExpired = () =>
  new ApiError(401, 'session_expired', 'Your session has ended. Sign in again.');

export function createApiClient({
  baseUrl,
  store,
  fetch: fetchImpl = globalThis.fetch,
  timeoutMs = 15_000,
}: ApiClientOptions) {
  let accessToken: string | null = null;
  let refreshing: Promise<User | null> | null = null;
  const sessionEndListeners = new Set<() => void>();

  async function send(path: string, { method = 'GET', body }: RequestOptions): Promise<Answer> {
    const headers: Record<string, string> = { [BEARER_TRANSPORT.header]: BEARER_TRANSPORT.value };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${baseUrl}/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
      // The body too before the timer stops: a server can send the headers, then stall
      const text = await res.text();
      return { status: res.status, ok: res.ok, text };
    } catch {
      throw new ApiError(
        0,
        'network_error',
        `Cannot reach the server at ${baseUrl}. Check your connection.`,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async function startSession(answer: Answer): Promise<User> {
    const { user, tokens } = BearerAuthResponse.parse(JSON.parse(answer.text));
    accessToken = tokens.accessToken;
    await store.save(tokens.refreshToken);
    return user;
  }

  async function endSession() {
    accessToken = null;
    await store.clear();
  }

  // Swaps the stored refresh token for new tokens: the user, or null when the session has ended.
  // One refresh at a time: the token works once, so requests that get a 401 together share it.
  function refresh(): Promise<User | null> {
    refreshing ??= (async () => {
      const refreshToken = await store.load();
      if (!refreshToken) return null;
      const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken } });
      if (res.status === 401) {
        await endSession();
        return null;
      }
      if (!res.ok) throw toApiError(res);
      return startSession(res);
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  // Calls /api<path>. When the access token has expired (401), renews the session once and
  // sends the request again; if the session has ended, tells the session-end listeners.
  async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    let res = await send(path, options);
    if (res.status === 401 && !NO_REFRESH.has(path)) {
      if (!(await refresh())) {
        for (const listener of sessionEndListeners) listener();
        throw sessionExpired();
      }
      res = await send(path, options);
    }
    if (!res.ok) throw toApiError(res);
    if (res.status === 204) return undefined as T;
    return JSON.parse(res.text) as T;
  }

  async function authenticate(path: string, body: LoginInput | RegisterInput): Promise<User> {
    const res = await send(path, { method: 'POST', body });
    if (!res.ok) throw toApiError(res);
    return startSession(res);
  }

  return {
    request,

    signIn: (input: LoginInput) => authenticate('/auth/login', input),

    register: (input: RegisterInput) => authenticate('/auth/register', input),

    // At launch: the user of the stored session, or null when there is none (or it has ended)
    resumeSession: refresh,

    // Revokes the session on the server when it can, and forgets it on the phone in any case
    async signOut(): Promise<void> {
      const refreshToken = await store.load();
      await endSession();
      if (!refreshToken) return;
      await send('/auth/logout', { method: 'POST', body: { refreshToken } }).catch(() => {});
    },

    // Called when a request finds that the session has ended. Returns the unsubscribe function.
    onSessionEnd(listener: () => void): () => void {
      sessionEndListeners.add(listener);
      return () => sessionEndListeners.delete(listener);
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient, type SessionStore } from './client';

const user = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'lyra@example.com',
  displayName: 'Lyra',
  createdAt: '2026-12-15T10:00:00.000Z',
};

function session(n: number) {
  return {
    user,
    tokens: { accessToken: `access-${n}`, refreshToken: `refresh-${n}`, expiresIn: 900 },
  };
}

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function memoryStore(initial: string | null = null): SessionStore & { token: string | null } {
  return {
    token: initial,
    async load() {
      return this.token;
    },
    async save(token) {
      this.token = token;
    },
    async clear() {
      this.token = null;
    },
  };
}

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

// A fake server: answers each call with the next handler, and records what was sent
function setup(handlers: ((call: Call) => Response | Promise<Response>)[], store = memoryStore()) {
  const calls: Call[] = [];
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    const call = {
      url,
      method: init.method ?? 'GET',
      headers: init.headers as Record<string, string>,
      body: init.body ? JSON.parse(init.body as string) : undefined,
    };
    calls.push(call);
    const handler = handlers.shift();
    if (!handler) throw new Error(`unexpected call to ${url}`);
    return handler(call);
  });
  const api = createApiClient({
    baseUrl: 'http://192.168.1.10:3000',
    store,
    fetch: fetch as unknown as typeof globalThis.fetch,
  });
  return { api, calls, store };
}

describe('signing in', () => {
  it('asks for bearer tokens, keeps the refresh token and sends the access token afterwards', async () => {
    const { api, calls, store } = setup([() => json(200, session(1)), () => json(200, { ok: 1 })]);

    expect(await api.signIn({ email: 'lyra@example.com', password: 'correct horse' })).toEqual(
      user,
    );
    expect(calls[0].url).toBe('http://192.168.1.10:3000/api/auth/login');
    expect(calls[0].headers['x-auth-transport']).toBe('bearer');
    expect(store.token).toBe('refresh-1');

    await api.request('/campaigns');
    expect(calls[1].headers.Authorization).toBe('Bearer access-1');
  });

  it('turns an error body into an ApiError with its field messages', async () => {
    const body = { error: { code: 'email_taken', message: 'Taken.', fields: { email: 'Taken.' } } };
    const { api, store } = setup([() => json(409, body)]);

    const error = await api
      .register({ displayName: 'Lyra', email: 'lyra@example.com', password: 'correct horse' })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, code: 'email_taken', fields: { email: 'Taken.' } });
    expect(store.token).toBeNull();
  });

  it('does not try to renew the session after wrong credentials', async () => {
    const body = { error: { code: 'invalid_credentials', message: 'Wrong email or password.' } };
    const { api, calls } = setup([() => json(401, body)]);

    await expect(api.signIn({ email: 'lyra@example.com', password: 'nope' })).rejects.toMatchObject(
      {
        code: 'invalid_credentials',
      },
    );
    expect(calls).toHaveLength(1);
  });
});

describe('an expired access token', () => {
  it('is renewed once, then the request is sent again with the new one', async () => {
    const { api, calls, store } = setup(
      [() => json(401), () => json(200, session(2)), () => json(200, { ok: 1 })],
      memoryStore('refresh-1'),
    );

    expect(await api.request('/campaigns')).toEqual({ ok: 1 });
    expect(calls[1]).toMatchObject({ url: expect.stringMatching(/\/api\/auth\/refresh$/) });
    expect(calls[1].body).toEqual({ refreshToken: 'refresh-1' });
    expect(calls[2].headers.Authorization).toBe('Bearer access-2');
    expect(store.token).toBe('refresh-2');
  });

  it('is renewed by a single refresh when several requests fail together', async () => {
    let releaseRefresh!: () => void;
    const refreshAnswered = new Promise<void>((resolve) => (releaseRefresh = resolve));
    const { api, calls } = setup(
      [
        () => json(401),
        () => json(401),
        async () => {
          await refreshAnswered;
          return json(200, session(2));
        },
        () => json(200, { n: 1 }),
        () => json(200, { n: 2 }),
      ],
      memoryStore('refresh-1'),
    );

    const both = Promise.all([api.request('/a'), api.request('/b')]);
    await vi.waitFor(() => expect(calls).toHaveLength(3));
    releaseRefresh();
    await both;

    expect(calls.filter((call) => call.url.endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('signs out when the session has ended', async () => {
    const { api, store } = setup([() => json(401), () => json(401)], memoryStore('refresh-1'));
    const onEnd = vi.fn();
    api.onSessionEnd(onEnd);

    await expect(api.request('/campaigns')).rejects.toMatchObject({ code: 'session_expired' });
    expect(store.token).toBeNull();
    expect(onEnd).toHaveBeenCalledOnce();
  });
});

describe('resuming the session at launch', () => {
  it('finds no session without asking the server when nothing is stored', async () => {
    const { api, calls } = setup([]);

    expect(await api.resumeSession()).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('renews the stored session and returns its user', async () => {
    const { api, store } = setup([() => json(200, session(2))], memoryStore('refresh-1'));

    expect(await api.resumeSession()).toEqual(user);
    expect(store.token).toBe('refresh-2');
  });

  it('keeps the stored session when the server cannot be reached', async () => {
    const store = memoryStore('refresh-1');
    const { api } = setup([() => Promise.reject(new TypeError('Network request failed'))], store);

    await expect(api.resumeSession()).rejects.toMatchObject({
      code: 'network_error',
      message: expect.stringContaining('http://192.168.1.10:3000'),
    });
    expect(store.token).toBe('refresh-1');
  });
});

describe('signing out', () => {
  it('revokes the session on the server', async () => {
    const { api, calls, store } = setup([() => json(204)], memoryStore('refresh-1'));

    await api.signOut();
    expect(calls[0]).toMatchObject({ url: expect.stringMatching(/\/api\/auth\/logout$/) });
    expect(calls[0].body).toEqual({ refreshToken: 'refresh-1' });
    expect(store.token).toBeNull();
  });

  it('forgets the session on the phone even when the server cannot be told', async () => {
    const { api, store } = setup(
      [() => Promise.reject(new TypeError('Network request failed'))],
      memoryStore('refresh-1'),
    );

    await api.signOut();
    expect(store.token).toBeNull();
  });
});

describe('a server that does not answer', () => {
  // A client that gives up after 10 ms, talking to the given server
  function impatient(
    fetch: (url: string, init: RequestInit) => Promise<Response>,
    store = memoryStore(),
  ) {
    return createApiClient({
      baseUrl: 'http://192.168.1.10:3000',
      store,
      fetch: fetch as unknown as typeof globalThis.fetch,
      timeoutMs: 10,
    });
  }

  it('gives up after the timeout with a network error', async () => {
    const api = impatient(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) =>
          init.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    );

    await expect(api.request('/campaigns')).rejects.toMatchObject({ code: 'network_error' });
  });

  it('gives up too when the headers come but the body stalls', async () => {
    // The body never ends; like a real fetch, aborting makes reading it fail
    const stalled = (_url: string, init: RequestInit) => {
      const body = new ReadableStream({
        start(controller) {
          init.signal?.addEventListener('abort', () => controller.error(new Error('aborted')));
        },
      });
      return Promise.resolve(new Response(body, { status: 200 }));
    };
    const store = memoryStore('refresh-1');

    // At launch, so the app leaves its loading screen for "server unreachable"
    await expect(impatient(stalled, store).resumeSession()).rejects.toMatchObject({
      code: 'network_error',
    });
    expect(store.token).toBe('refresh-1');
    await expect(impatient(stalled).request('/campaigns')).rejects.toMatchObject({
      code: 'network_error',
    });
  });
});

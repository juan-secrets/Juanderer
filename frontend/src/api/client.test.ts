import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from './client';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const expired = () => json(401, { error: { code: 'not_signed_in', message: 'Sign in.' } });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function calledPaths(): string[] {
  return fetchMock.mock.calls.map(([url]) => url as string);
}

describe('api', () => {
  it('sends JSON to /api with the session cookies', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));
    await expect(api('/auth/login', { method: 'POST', body: { email: 'a' } })).resolves.toEqual({
      ok: true,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/auth/login');
    expect(init).toMatchObject({
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email":"a"}',
    });
  });

  it('renews an expired session once and sends the request again', async () => {
    fetchMock
      .mockResolvedValueOnce(expired())
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(json(200, { user: 'lyra' }));
    await expect(api('/auth/me')).resolves.toEqual({ user: 'lyra' });
    expect(calledPaths()).toEqual(['/api/auth/me', '/api/auth/refresh', '/api/auth/me']);
  });

  it('fails with the API error when the session cannot be renewed', async () => {
    fetchMock
      .mockResolvedValueOnce(expired())
      .mockResolvedValueOnce(json(401, { error: { code: 'session_expired', message: 'Ended.' } }))
      .mockResolvedValueOnce(expired());
    await expect(api('/auth/me')).rejects.toMatchObject({ status: 401, code: 'not_signed_in' });
  });

  it('renews only once for requests that expire together', async () => {
    let resolveRefresh!: (res: Response) => void;
    fetchMock.mockImplementation((url: string) => {
      if (url === '/api/auth/refresh') return new Promise((resolve) => (resolveRefresh = resolve));
      return Promise.resolve(fetchMock.mock.calls.length <= 2 ? expired() : json(200, {}));
    });
    const both = Promise.all([api('/campaigns'), api('/characters')]);
    await vi.waitFor(() => expect(calledPaths()).toContain('/api/auth/refresh'));
    resolveRefresh(new Response(null, { status: 200 }));
    await both;
    expect(calledPaths().filter((path) => path === '/api/auth/refresh')).toHaveLength(1);
  });

  it('does not try to renew the session when signing in fails', async () => {
    fetchMock.mockResolvedValueOnce(
      json(401, { error: { code: 'invalid_credentials', message: 'Wrong email or password.' } }),
    );
    await expect(api('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({
      code: 'invalid_credentials',
      message: 'Wrong email or password.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('keeps the message of each invalid field', async () => {
    fetchMock.mockResolvedValueOnce(
      json(409, {
        error: { code: 'email_taken', message: 'Taken.', fields: { email: 'Taken.' } },
      }),
    );
    const error: unknown = await api('/auth/register', { method: 'POST', body: {} }).catch(
      (e) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).fields).toEqual({ email: 'Taken.' });
  });

  it('explains an answer that is not an API error', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }));
    await expect(api('/campaigns')).rejects.toMatchObject({
      status: 502,
      message: 'Something went wrong (error 502).',
    });
  });

  it('explains a network failure', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(api('/campaigns')).rejects.toMatchObject({ code: 'network_error' });
  });

  it('returns nothing for 204 answers', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api('/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  });
});

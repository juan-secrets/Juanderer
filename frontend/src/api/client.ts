import { ApiError as ApiErrorBody } from 'juanderer-shared';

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

// Calls where a 401 means "wrong credentials" or "no session", not "renew the session"
const NO_REFRESH = new Set(['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']);

let refreshing: Promise<boolean> | null = null;

// One refresh at a time: requests that get a 401 together wait for the same one
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then(
      (res) => res.ok,
      () => false,
    )
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function toApiError(res: Response): Promise<ApiError> {
  const parsed = ApiErrorBody.safeParse(await res.json().catch(() => null));
  if (!parsed.success) {
    return new ApiError(res.status, 'http_error', `Something went wrong (error ${res.status}).`);
  }
  const { code, message, fields } = parsed.data.error;
  return new ApiError(res.status, code, message, fields);
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

// Calls the API through the gateway, with the session cookies. When the access token has
// expired (401), renews the session once and sends the request again.
export async function api<T>(
  path: string,
  { method = 'GET', body }: RequestOptions = {},
): Promise<T> {
  const send = () =>
    fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  let res: Response;
  try {
    res = await send();
    if (res.status === 401 && !NO_REFRESH.has(path)) {
      await refreshSession();
      // Sent again even if this refresh failed: another tab may have renewed the cookies
      res = await send();
    }
  } catch {
    throw new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection.');
  }

  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

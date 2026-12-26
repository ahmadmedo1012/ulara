/**
 * lib/api session-boundary tests (audit P0-1 frontend half + single-
 * flight refresh pinning).
 *
 * Network responses are simulated with a transport adapter installed on
 * the `api` client's test seam (`api.defaults.adapter`) — the refresh
 * call deliberately bypasses the pipeline (no auth header, no 401
 * retry) but shares the same seam, so one handler simulates both.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { api, unwrap, restoreAuthSession, ApiError, type ApiRequestConfig, type ApiResponse } from '../../src/lib/api';
import { queryClient } from '../../src/lib/queryClient';
import { useAuthStore, type AuthUser } from '../../src/stores/auth.store';

const USER_A: AuthUser = {
  id: 'u1',
  email: 'a@zu.edu.ly',
  firstName: 'أحمد',
  lastName: 'المبروك',
  role: 'STUDENT',
};

function respond<T>(config: ApiRequestConfig, status: number, data: T): ApiResponse<T> {
  return { data, status, statusText: String(status), headers: {}, config };
}

function rejectWith(config: ApiRequestConfig, status: number, data: unknown): never {
  throw new ApiError('Request failed', config, 'ERR_BAD_REQUEST', respond(config, status, data));
}

function installAdapter(
  handler: (config: ApiRequestConfig) => ApiResponse | Promise<ApiResponse>,
): void {
  api.defaults.adapter = (config) => Promise.resolve().then(() => handler(config));
}

const authHeaderOf = (config: ApiRequestConfig): string => config.headers?.Authorization ?? '';

beforeEach(() => {
  useAuthStore.setState({ user: null, accessToken: null });
  queryClient.clear();
  localStorage.removeItem('ula-auth');
});

describe('failed refresh ends the session cleanly (P0-1)', () => {
  it('clears the auth store AND the query cache, and rejects the original request', async () => {
    let refreshCalls = 0;
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        refreshCalls += 1;
        rejectWith(config, 401, { error: { code: 'REFRESH_INVALID' } });
      }
      rejectWith(config, 401, { error: { code: 'TOKEN_EXPIRED' } });
    });

    useAuthStore.getState().setSession(USER_A, 'expired-token');
    queryClient.setQueryData(['auth', 'me'], { id: 'u1', role: 'STUDENT' });
    queryClient.setQueryData(['me', 'dashboard'], { grade: 97 });

    // The caller sees the original 401 — not the refresh failure.
    await expect(unwrap(api.get('/me/dashboard'))).rejects.toMatchObject({
      response: { status: 401, data: { error: { code: 'TOKEN_EXPIRED' } } },
    });

    expect(refreshCalls).toBe(1);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().accessToken).toBeNull();
    // The leak this test pins: the NEXT visitor on this tab must not
    // find account A's cached queries.
    expect(queryClient.getQueryData(['auth', 'me'])).toBeUndefined();
    expect(queryClient.getQueryData(['me', 'dashboard'])).toBeUndefined();
  });
});

describe('a refresh that never got an answer keeps the session', () => {
  const transient: Array<[string, (config: ApiRequestConfig) => ApiResponse]> = [
    ['a 15s timeout', (config) => { throw new ApiError('timeout of 15000ms exceeded', config, 'ECONNABORTED'); }],
    ['a network drop', (config) => { throw new ApiError('Network Error', config); }],
    ['a 429', (config) => rejectWith(config, 429, { error: { code: 'TOO_MANY_REQUESTS' } })],
    ['a 500', (config) => rejectWith(config, 500, { error: { code: 'INTERNAL' } })],
    ['a 503', (config) => rejectWith(config, 503, '<html>cold start</html>')],
    ['an HTML 200', (config) => respond(config, 200, '<html>captive portal</html>')],
  ];

  it.each(transient)('%s: stays signed in, and the next 401 refreshes again', async (_name, fail) => {
    let healthy = false;
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        if (!healthy) return fail(config);
        return respond(config, 200, { data: { accessToken: 'fresh-token', user: USER_A } });
      }
      if (authHeaderOf(config) === 'Bearer expired-token') {
        rejectWith(config, 401, { error: { code: 'TOKEN_EXPIRED' } });
      }
      return respond(config, 200, { data: { ok: true } });
    });
    useAuthStore.getState().setSession(USER_A, 'expired-token');
    queryClient.setQueryData(['me', 'dashboard'], { grade: 97 });

    await expect(unwrap(api.get('/me/dashboard'))).rejects.toMatchObject({ response: { status: 401 } });
    expect(useAuthStore.getState().user?.id).toBe('u1');
    expect(useAuthStore.getState().restoreFailed).toBe(false);
    expect(queryClient.getQueryData(['me', 'dashboard'])).toEqual({ grade: 97 });

    healthy = true;
    await expect(unwrap(api.get('/me/dashboard'))).resolves.toEqual({ ok: true });
    expect(useAuthStore.getState().accessToken).toBe('fresh-token');
  });

  it('on reload: holds the restore, flags the failure, and a retry restores', async () => {
    let healthy = false;
    installAdapter((config) => {
      if (!healthy) throw new ApiError('Network Error', config);
      return respond(config, 200, { data: { accessToken: 'fresh-token', user: USER_A } });
    });
    useAuthStore.setState({ user: USER_A, accessToken: null, isRestoringSession: true });

    await expect(restoreAuthSession()).resolves.toBeNull();
    expect(useAuthStore.getState()).toMatchObject({ user: USER_A, isRestoringSession: true, restoreFailed: true });

    healthy = true;
    await expect(restoreAuthSession()).resolves.toBe('fresh-token');
    expect(useAuthStore.getState()).toMatchObject({ isRestoringSession: false, restoreFailed: false });
  });

  it('on reload: a 401 still signs out', async () => {
    installAdapter((config) => rejectWith(config, 401, { error: { code: 'UNAUTHENTICATED' } }));
    useAuthStore.setState({ user: USER_A, accessToken: null, isRestoringSession: true });
    await restoreAuthSession();
    expect(useAuthStore.getState()).toMatchObject({ user: null, isRestoringSession: false, restoreFailed: false });
  });
});

describe('single-flight refresh', () => {
  it('refreshes once for concurrent expired requests and retries both with the new token', async () => {
    let refreshCalls = 0;
    const retriedAuthHeaders: string[] = [];
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        refreshCalls += 1;
        return new Promise<ApiResponse>((resolve) => {
          // Delay so both 401s reach the interceptor while the refresh
          // is still in flight.
          setTimeout(() => {
            resolve(respond(config, 200, { data: { accessToken: 'fresh-token', user: USER_A } }));
          }, 20);
        });
      }
      if (authHeaderOf(config) === 'Bearer expired-token') {
        rejectWith(config, 401, { error: { code: 'TOKEN_EXPIRED' } });
      }
      retriedAuthHeaders.push(authHeaderOf(config));
      return respond(config, 200, { data: { ok: true } });
    });

    useAuthStore.getState().setSession(USER_A, 'expired-token');

    const [a, b] = await Promise.all([
      unwrap<{ ok: boolean }>(api.get('/me/dashboard')),
      unwrap<{ ok: boolean }>(api.get('/notifications')),
    ]);

    expect(refreshCalls).toBe(1); // single-flight
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(retriedAuthHeaders).toHaveLength(2);
    expect(retriedAuthHeaders.every((h) => h === 'Bearer fresh-token')).toBe(true);
    expect(useAuthStore.getState().accessToken).toBe('fresh-token');
    expect(useAuthStore.getState().user?.id).toBe('u1');
  });

  it('does not refresh for non-401 errors', async () => {
    let refreshCalls = 0;
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        refreshCalls += 1;
      }
      rejectWith(config, 500, { error: { code: 'INTERNAL' } });
    });

    useAuthStore.getState().setSession(USER_A, 'tok');

    await expect(unwrap(api.get('/anything'))).rejects.toMatchObject({ response: { status: 500 } });
    expect(refreshCalls).toBe(0);
    expect(useAuthStore.getState().accessToken).toBe('tok');
  });

  it('attempts ONE refresh on any non-auth 401 (r152a A4 P3): a structurally-invalid token (UNAUTHENTICATED) used to strand the session forever', async () => {
    let refreshCalls = 0;
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        refreshCalls += 1;
      }
      rejectWith(config, 401, { error: { code: 'UNAUTHENTICATED' } });
    });

    useAuthStore.getState().setSession(USER_A, 'tok');

    // Refresh is attempted once (the __retried guard), it also 401s,
    // the session clears and the original request rejects — the user
    // is never left in a zombie-error state with a valid refresh cookie.
    await expect(unwrap(api.get('/anything'))).rejects.toMatchObject({ response: { status: 401 } });
    expect(refreshCalls).toBe(1);
  });

  it('never refreshes for auth-endpoint 401s (a wrong password is an answer, not a session failure)', async () => {
    let refreshCalls = 0;
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        refreshCalls += 1;
      }
      rejectWith(config, 401, { error: { code: 'INVALID_CREDENTIALS' } });
    });

    useAuthStore.getState().setSession(USER_A, 'tok');

    await expect(unwrap(api.post('/auth/login', {}))).rejects.toMatchObject({ response: { status: 401 } });
    expect(refreshCalls).toBe(0);
    expect(useAuthStore.getState().accessToken).toBe('tok');
  });

  it('retries a request at most once (no refresh loop)', async () => {
    let refreshCalls = 0;
    let protectedAttempts = 0;
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        refreshCalls += 1;
        return respond(config, 200, { data: { accessToken: 'fresh-token', user: USER_A } });
      }
      protectedAttempts += 1;
      // Every attempt 401s with TOKEN_EXPIRED — the __retried guard
      // must stop after one retry.
      rejectWith(config, 401, { error: { code: 'TOKEN_EXPIRED' } });
    });

    useAuthStore.getState().setSession(USER_A, 'expired-token');

    await expect(unwrap(api.get('/flaky'))).rejects.toMatchObject({ response: { status: 401 } });
    expect(protectedAttempts).toBe(2); // original + single retry
    expect(refreshCalls).toBe(1);
  });
});

describe('institution-context 403 (r431-F4 — the active-membership binding)', () => {
  /** An auth payload that re-resolves to a live institution context. */
  const extras = {
    memberships: [
      { institutionId: 'inst-1', name: 'الجامعة التجريبية', slug: 'demo', role: 'STUDENT' as const, isActive: true },
    ],
    currentInstitution: { id: 'inst-1', name: 'الجامعة التجريبية', slug: 'demo' },
    membershipRole: 'STUDENT' as const,
  };
  const withContext = (user: AuthUser) => ({ ...user, ...extras });

  it('re-resolves the context and retries the request with the fresh token', async () => {
    let refreshCalls = 0;
    const authHeaders: string[] = [];
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        refreshCalls += 1;
        return respond(config, 200, { data: { accessToken: 'fresh-token', user: withContext(USER_A) } });
      }
      authHeaders.push(authHeaderOf(config));
      if (authHeaderOf(config) === 'Bearer stale-ctx') {
        rejectWith(config, 403, { error: { code: 'INSTITUTION_CONTEXT_INVALID' } });
      }
      return respond(config, 200, { data: { ok: true } });
    });

    useAuthStore.getState().setSession(USER_A, 'stale-ctx');
    useAuthStore.getState().applySessionExtras(withContext(USER_A));

    const body = await unwrap<{ ok: boolean }>(api.get('/me/dashboard'));
    expect(body.ok).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(authHeaders).toEqual(['Bearer stale-ctx', 'Bearer fresh-token']);
    // The retry ran on a restorable context — the session survives.
    expect(useAuthStore.getState().accessToken).toBe('fresh-token');
  });

  it('ends the session at the sign-in boundary when the context cannot be restored', async () => {
    let refreshCalls = 0;
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        refreshCalls += 1;
        // The membership was revoked: the refresh answers with no context.
        return respond(config, 200, { data: { accessToken: 'fresh-token', user: USER_A } });
      }
      rejectWith(config, 403, { error: { code: 'INSTITUTION_CONTEXT_REQUIRED' } });
    });

    useAuthStore.getState().setSession(USER_A, 'stale-ctx');
    useAuthStore.getState().applySessionExtras(withContext(USER_A));
    queryClient.setQueryData(['me', 'dashboard'], { grade: 97 });

    // The caller still sees the server's own 403 (nothing is swallowed).
    await expect(unwrap(api.get('/me/dashboard'))).rejects.toMatchObject({
      response: { status: 403, data: { error: { code: 'INSTITUTION_CONTEXT_REQUIRED' } } },
    });

    expect(refreshCalls).toBe(1);
    // Clean sign-in route: no user, no token, no stale cache from the
    // account whose context just died.
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(queryClient.getQueryData(['me', 'dashboard'])).toBeUndefined();
  });

  it('leaves an ordinary permission refusal alone (no refresh, no sign-out)', async () => {
    let refreshCalls = 0;
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) refreshCalls += 1;
      rejectWith(config, 403, { error: { code: 'FORBIDDEN' } });
    });

    useAuthStore.getState().setSession(USER_A, 'good-token');

    await expect(unwrap(api.get('/owner/users'))).rejects.toMatchObject({
      response: { status: 403 },
    });
    // A per-resource refusal is the server's final word on that request —
    // the page renders its permission-denied state and the session stays.
    expect(refreshCalls).toBe(0);
    expect(useAuthStore.getState().accessToken).toBe('good-token');
    expect(useAuthStore.getState().user?.id).toBe('u1');
  });
});

describe('refresh request hardening (15-d P2-6)', () => {
  it('sends the refresh POST with an explicit 15s timeout', async () => {
    let refreshTimeout: number | undefined;
    installAdapter((config) => {
      if ((config.url ?? '').includes('/auth/refresh')) {
        refreshTimeout = config.timeout;
        return respond(config, 200, { data: { accessToken: 'fresh-token', user: USER_A } });
      }
      // The retried request 401s again; the __retried guard stops the
      // loop — what matters here is the refresh call's config.
      rejectWith(config, 401, { error: { code: 'TOKEN_EXPIRED' } });
    });

    useAuthStore.getState().setSession(USER_A, 'expired-token');

    await expect(unwrap(api.get('/anything'))).rejects.toMatchObject({ response: { status: 401 } });
    // The refresh deliberately bypasses the pipeline (and its 20s
    // timeout) — without an explicit timeout, a hung endpoint pinned
    // the refreshPromise singleton for the browser default.
    expect(refreshTimeout).toBe(15_000);
  });
});

describe('search term honours the backend q contract (≤ 120 chars)', () => {
  it('clamps an over-long q at the transport boundary without mutating the caller params', async () => {
    const seen: Array<Record<string, unknown> | undefined> = [];
    installAdapter((config) => {
      seen.push(config.params as Record<string, unknown> | undefined);
      return respond(config, 200, { data: [] });
    });

    // The unfixed path: a pasted paragraph / a deep-linked ?q= reached
    // paginationSchema's `.max(120)` and every roster page answered
    // 400 VALIDATION_ERROR — a permanently retryable error state.
    const callerParams = { page: 1, limit: 20, q: 'x'.repeat(150) };
    await api.get('/admin/users', { params: callerParams });
    expect(String(seen[0]?.q)).toHaveLength(120);
    // The caller's own object (often a literal a query key reads) stays intact.
    expect(callerParams.q).toHaveLength(150);

    // Sane terms and absent terms pass through untouched.
    await api.get('/admin/users', { params: { page: 1, limit: 20, q: 'سالم' } });
    expect(seen[1]?.q).toBe('سالم');

    await api.get('/admin/users', { params: { page: 2, limit: 20 } });
    expect(seen[2]).toEqual({ page: 2, limit: 20 });
    expect(seen[2]).not.toHaveProperty('q');
  });

  it('never rewrites non-plain params (URLSearchParams must arrive intact)', async () => {
    const seen: unknown[] = [];
    installAdapter((config) => {
      seen.push(config.params);
      return respond(config, 200, { data: [] });
    });

    // The clamp copies with `{ ...params }`, which would spread a
    // URLSearchParams into `{}` and silently drop every parameter —
    // so that shape is skipped. No current caller sends one, and none
    // sends an over-long `q` in that shape either.
    const search = new URLSearchParams({ q: 'hello' });
    await api.get('/search/global', { params: search });
    expect(seen[0]).toBe(search);
    expect((seen[0] as URLSearchParams).get('q')).toBe('hello');
  });
});

it('keeps a verified contextless multi-membership session when concurrent scoped calls fail', async () => {
  const memberships = ['one', 'two'].map(institutionId => ({
    institutionId, name: institutionId, slug: institutionId, role: 'STUDENT' as const, isActive: true,
  }));
  const contextless = { ...USER_A, memberships, currentInstitution: null, membershipRole: null };
  let finishRefresh!: () => void;
  let finishLateRefusal!: () => void;
  const refreshGate = new Promise<void>(resolve => { finishRefresh = resolve; });
  const lateRefusal = new Promise<void>(resolve => { finishLateRefusal = resolve; });
  let refreshes = 0;
  const sent: string[] = [];
  installAdapter(async (config) => {
    if (config.url === '/auth/refresh') {
      refreshes += 1;
      await refreshGate;
      return respond(config, 200, { data: { user: contextless, accessToken: 'verified-contextless' } });
    }
    sent.push(authHeaderOf(config));
    if (config.url === '/me/profile') {
      await lateRefusal;
      rejectWith(config, 403, { error: { code: 'INSTITUTION_CONTEXT_REQUIRED' } });
    }
    rejectWith(config, 401, { error: { code: 'TOKEN_EXPIRED' } });
  });
  useAuthStore.getState().setSession(USER_A, 'expired', {
    memberships, currentInstitution: { id: 'one', name: 'one', slug: 'one' }, membershipRole: 'STUDENT',
  });
  queryClient.setQueryData(['me', 'dashboard'], { source: 'old-context' });
  const first = expect(api.get('/me/dashboard')).rejects.toMatchObject({ response: { status: 401 } });
  const second = expect(api.get('/me/profile')).rejects.toMatchObject({ response: { status: 403 } });
  finishRefresh();
  try {
    await first;
  } finally {
    finishLateRefusal();
  }
  await second;
  expect(refreshes).toBe(1);
  expect(sent).toEqual(['Bearer expired', 'Bearer expired']);
  expect(useAuthStore.getState().accessToken).toBe('verified-contextless');
  expect(useAuthStore.getState().currentInstitution).toBeNull();
  expect(useAuthStore.getState().memberships).toEqual(memberships);
  expect(queryClient.getQueryData(['me', 'dashboard'])).toBeUndefined();
});

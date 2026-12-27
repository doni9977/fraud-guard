import { beforeEach, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { accountStore, authStore } from '../lib/auth';
import { mockState } from '../mocks/account';
import { server } from '../test/server';
import { signInAs } from '../test/session';
import { ApiError, followOtherTabs, getJson, restoreSession } from './client';
import type { User } from './types';

const session = (user: User, token: string, seconds = 900) =>
  HttpResponse.json({ access_token: token, token_type: 'Bearer', expires_in: seconds, user });

/** Counts the refreshes and answers every request with its Authorization header. */
function serve({ seconds = 900, rejected = [] as string[] } = {}) {
  const calls = { refresh: 0 };
  const user = signInAs();
  server.use(
    http.post('*/api/v1/auth/refresh', () => session(user, `t${++calls.refresh}`, seconds)),
    http.get('*/echo', ({ request }) => {
      const token = request.headers.get('Authorization');
      return rejected.includes(token ?? '')
        ? HttpResponse.json({ error: 'unauthorized' }, { status: 401 })
        : HttpResponse.json({ token, credentials: request.credentials });
    }),
  );
  return calls;
}

describe('access token', () => {
  it('is not used by guests, who also do not ask for a session', async () => {
    server.use(
      http.get('*/echo', ({ request }) =>
        HttpResponse.json({
          token: request.headers.get('Authorization'),
          credentials: request.credentials,
        }),
      ),
    );
    await restoreSession();
    expect(await getJson('/echo')).toEqual({ token: null, credentials: 'same-origin' });
  });

  it('is requested once for parallel requests', async () => {
    const calls = serve();
    const answers = await Promise.all([getJson('/echo'), getJson('/echo'), restoreSession()]);
    expect(answers[0]).toMatchObject({ token: 'Bearer t1' });
    expect(answers[1]).toMatchObject({ token: 'Bearer t1' });
    expect(calls.refresh).toBe(1);
  });

  it('is replaced before it expires', async () => {
    const calls = serve({ seconds: 20 });
    await getJson('/echo');
    expect(await getJson('/echo')).toMatchObject({ token: 'Bearer t2' });
    expect(calls.refresh).toBe(2);
  });

  it('is replaced once when the server rejects it', async () => {
    const calls = serve({ rejected: ['Bearer t1'] });
    expect(await getJson('/echo')).toMatchObject({ token: 'Bearer t2' });
    expect(calls.refresh).toBe(2);
  });

  it('is not requested again and again when the server rejects every token', async () => {
    const calls = serve({ rejected: ['Bearer t1', 'Bearer t2'] });
    await expect(getJson('/echo')).rejects.toMatchObject({ status: 401, code: 'unauthorized' });
    expect(calls.refresh).toBe(2);
  });
});

describe('errors', () => {
  it('carry the reason of the backend and the waiting time', async () => {
    server.use(
      http.get('*/limited', () =>
        HttpResponse.json(
          { error: 'rate_limited' },
          { status: 429, headers: { 'Retry-After': '61' } },
        ),
      ),
      http.get('*/broken', () => new HttpResponse('<html>', { status: 502 })),
    );
    await expect(getJson('/limited')).rejects.toMatchObject({
      kind: 'rate_limited',
      code: 'rate_limited',
      retryAfter: 61,
    });
    const error = await getJson('/broken').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ kind: 'server', status: 502, code: undefined });
  });
});

describe('other tabs', () => {
  beforeEach(() => followOtherTabs());

  const change = (key: string, value: string | null) => {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    window.dispatchEvent(new StorageEvent('storage', { key }));
  };

  it('sign this tab in and out', async () => {
    const user = signInAs();
    accountStore.reset();
    authStore.reset();
    change('fraudguard.account.v1', JSON.stringify(user.id));
    await expect.poll(() => authStore.get().status).toBe('signedIn');

    mockState.set((state) => ({ ...state, signedIn: false }));
    change('fraudguard.account.v1', null);
    expect(authStore.get().status).toBe('guest');
  });
});

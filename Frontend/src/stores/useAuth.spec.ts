import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';

const { post, storage } = vi.hoisted(() => ({
  post: vi.fn(),
  storage: new Map<string, unknown>(),
}));

vi.mock('src/boot/axios', () => ({
  api: { post },
  LOGIN_ATTEMPT_TIMEOUT_MS: 1_000,
  REQUEST_TIMEOUT_MS: 1_000,
}));
vi.mock('quasar', () => ({
  LocalStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    set: (key: string, value: unknown) => storage.set(key, value),
    remove: (key: string) => storage.delete(key),
  },
}));

import { useAuthStore } from './useAuth';

const NOW = Date.UTC(2026, 11, 26, 9, 0, 0);
const HOUR = 3600;

function tokenIssued(secondsAgo: number, sub = 1): string {
  const iat = NOW / 1000 - secondsAgo;
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${enc({ alg: 'HS256' })}.${enc({ sub, iat, exp: iat + 8 * HOUR })}.signature`;
}

function storeWith(token: string) {
  storage.set('token', token);
  storage.set('user', { id: 1, role: 'inspector' });
  return useAuthStore();
}

describe('staff session renewal', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    setActivePinia(createPinia());
    storage.clear();
    post.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('replaces and stores an ageing token when the user is active', async () => {
    const fresh = tokenIssued(0);
    post.mockResolvedValue({ data: { access_token: fresh, user: { id: 1, role: 'admin' } } });
    const auth = storeWith(tokenIssued(HOUR));

    await auth.renewSessionIfDue();

    expect(auth.token).toBe(fresh);
    expect(auth.user?.role).toBe('admin');
    expect(storage.get('token')).toBe(fresh);
  });

  it('leaves a recent token alone', async () => {
    await storeWith(tokenIssued(60)).renewSessionIfDue();
    expect(post).not.toHaveBeenCalled();
  });

  it('keeps the session after a failed renewal and waits before trying again', async () => {
    post.mockRejectedValue(new Error('Network Error'));
    const old = tokenIssued(HOUR);
    const auth = storeWith(old);

    await auth.renewSessionIfDue();
    await auth.renewSessionIfDue();
    expect(auth.token).toBe(old);
    expect(post).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(5 * 60_000);
    await auth.renewSessionIfDue();
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('does not sign back in when the user logs out during a renewal', async () => {
    let respond: (value: unknown) => void = () => {};
    post.mockReturnValue(new Promise((resolve) => (respond = resolve)));
    const auth = storeWith(tokenIssued(HOUR));

    const renewal = auth.renewSessionIfDue();
    auth.logout();
    respond({ data: { access_token: tokenIssued(0), user: { id: 1 } } });
    await renewal;

    expect(auth.token).toBeNull();
    expect(storage.has('token')).toBe(false);
  });

  it('takes over a token renewed in another tab instead of expiring', () => {
    const auth = storeWith(tokenIssued(7 * HOUR));
    const renewedElsewhere = tokenIssued(0);
    storage.set('token', renewedElsewhere);
    vi.advanceTimersByTime(2 * HOUR * 1000);

    auth.dropExpiredSession();

    expect(auth.token).toBe(renewedElsewhere);
    expect(auth.sessionExpired).toBe(false);
  });

  it('expires an idle session and never adopts another user', () => {
    const auth = storeWith(tokenIssued(7 * HOUR));
    storage.set('token', tokenIssued(0, 2));
    vi.advanceTimersByTime(2 * HOUR * 1000);

    auth.dropExpiredSession();

    expect(auth.token).toBeNull();
    expect(auth.sessionExpired).toBe(true);
  });
});

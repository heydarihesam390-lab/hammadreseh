import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Minimal browser stand-ins, so the cache logic runs under Node. */
function installBrowserStubs() {
  const store = new Map<string, string>();
  const listeners: Record<string, () => void> = {};
  (globalThis as any).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
  (globalThis as any).navigator = { onLine: true };
  (globalThis as any).window = {
    addEventListener: (type: string, fn: () => void) => {
      listeners[type] = fn;
    },
  };
  return { store, fire: (type: string) => listeners[type]?.() };
}

describe('remember (read cache)', () => {
  let env: ReturnType<typeof installBrowserStubs>;
  beforeEach(() => {
    vi.resetModules();
    env = installBrowserStubs();
  });

  it('returns live data and stores it', async () => {
    const { remember } = await import('../offline');
    const r = await remember('k1', async () => ({ ok: true, value: [1, 2] }));
    expect(r).toMatchObject({ ok: true, cached: false, value: [1, 2] });
    expect(env.store.has('hm-cache:k1')).toBe(true);
  });

  it('falls back to the stored value when the read fails', async () => {
    const { remember } = await import('../offline');
    await remember('k2', async () => ({ ok: true, value: 'saved' }));
    const r = await remember('k2', async () => ({ ok: false }));
    expect(r).toMatchObject({ ok: true, cached: true, value: 'saved' });
  });

  it('returns not-ok when nothing was ever stored and the read fails', async () => {
    const { remember } = await import('../offline');
    expect(await remember('k3', async () => ({ ok: false }))).toEqual({ ok: false });
  });

  it('while offline, never calls the network and uses the stored value', async () => {
    const { remember, offlineMessage } = await import('../offline');
    await remember('k4', async () => ({ ok: true, value: 'saved' }));
    env.fire('offline');
    const live = vi.fn(async () => ({ ok: true as const, value: 'live' }));
    const r = await remember('k4', live);
    expect(live).not.toHaveBeenCalled();
    expect(r).toMatchObject({ ok: true, cached: true, value: 'saved' });
    expect(offlineMessage()).not.toBeNull();
  });

  it('blocks writes with a message while offline and allows them when back online', async () => {
    const { offlineMessage } = await import('../offline');
    expect(offlineMessage()).toBeNull();
    env.fire('offline');
    expect(offlineMessage()).toContain('اینترنت');
    env.fire('online');
    expect(offlineMessage()).toBeNull();
  });

  it('clearOfflineCache removes every stored value', async () => {
    const { remember, clearOfflineCache } = await import('../offline');
    await remember('k5', async () => ({ ok: true, value: 1 }));
    clearOfflineCache();
    expect(env.store.size).toBe(0);
  });
});

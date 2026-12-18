import { useSyncExternalStore } from 'react';

/**
 * Offline support for reads and writes.
 *
 * Reads: every successful read is stored in localStorage (small JSON, one entry per query).
 * When the network is down, or a read fails, the last stored value is used and the
 * app shows a notice that the data is cached. Writes are never queued: while offline
 * they fail immediately with a clear message, so nothing is silently lost.
 */

const PREFIX = 'hm-cache:';

export type Remembered<T> =
  | { ok: true; value: T; cached: boolean; savedAt: number | null }
  | { ok: false };

type Saved = { at: number; value: unknown };

/** Keys whose current value came from the cache, with the time it was saved. */
const cachedKeys = new Map<string, number>();
const listeners = new Set<() => void>();
let onlineFlag = typeof navigator === 'undefined' ? true : navigator.onLine;

function emit() {
  listeners.forEach((l) => l());
}

function readSaved(key: string): Saved | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Saved) : null;
  } catch {
    return null;
  }
}

function writeSaved(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value } satisfies Saved));
  } catch {
    // Storage full or disabled: reads still work, they just cannot be cached.
  }
}

/** Tracks connectivity from the browser / WebView. */
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    onlineFlag = true;
    emit();
  });
  window.addEventListener('offline', () => {
    onlineFlag = false;
    emit();
  });
}

export function isOnline(): boolean {
  return onlineFlag;
}

/**
 * Runs a read. On success the value is stored; on failure (or while offline) the stored value is used.
 * `fn` returns `{ ok: true, value }` when the read worked, even if the value is empty.
 */
export async function remember<T>(key: string, fn: () => Promise<{ ok: true; value: T } | { ok: false }>): Promise<Remembered<T>> {
  if (isOnline()) {
    try {
      const res = await fn();
      if (res.ok) {
        writeSaved(key, res.value);
        if (cachedKeys.delete(key)) emit();
        return { ok: true, value: res.value, cached: false, savedAt: null };
      }
    } catch {
      // Network error: fall through to the cache.
    }
  }
  const saved = readSaved(key);
  if (saved) {
    cachedKeys.set(key, saved.at);
    emit();
    return { ok: true, value: saved.value as T, cached: true, savedAt: saved.at };
  }
  return { ok: false };
}

/** Guard for writes. Returns a message when the write cannot be sent now. */
export function offlineMessage(): string | null {
  return isOnline() ? null : 'برای ثبت یا تغییر این مورد به اینترنت نیاز است. لطفاً وقتی اتصال برقرار شد دوباره تلاش کنید.';
}

/** The newest time shown from the cache, or null when everything on screen is live. */
function snapshot(): number | null {
  let newest: number | null = null;
  cachedKeys.forEach((at) => {
    if (newest === null || at > newest) newest = at;
  });
  return newest;
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The time of the oldest cached value still on screen, or null. Drives the offline notice. */
export function useCachedSince(): number | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** Forget every cached value (used on sign-out so the next account never sees old data). */
export function clearOfflineCache() {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(PREFIX)) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
  cachedKeys.clear();
  emit();
}

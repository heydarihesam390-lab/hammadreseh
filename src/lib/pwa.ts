import { useSyncExternalStore } from 'react';

/* Install prompt (Chromium) ------------------------------------------------ */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function initPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    emit();
  });
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferred) return 'unavailable';
  const ev = deferred;
  deferred = null;
  emit();
  await ev.prompt();
  const { outcome } = await ev.userChoice;
  return outcome;
}

function snapshot() {
  return deferred ? 'available' : installed || isStandalone() ? 'installed' : 'unavailable';
}

export function useInstallState(): 'available' | 'installed' | 'unavailable' {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    snapshot,
  );
}

/* Service worker ------------------------------------------------------------ */

let waiting: ServiceWorker | null = null;
const swListeners = new Set<() => void>();

export function registerServiceWorker(onUpdate: () => void) {
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) {
    // Dev builds must never be served by a stale production worker or its caches.
    window.addEventListener('load', async () => {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('hammadreseh-')).map((k) => caches.delete(k)));
    });
    return;
  }
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      const track = (w: ServiceWorker | null) => {
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) {
            waiting = w;
            onUpdate();
            swListeners.forEach((l) => l());
          }
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) {
        waiting = reg.waiting;
        onUpdate();
      }
      reg.addEventListener('updatefound', () => track(reg.installing));
      let reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloading) return;
        reloading = true;
        location.reload();
      });
    } catch {
      /* SW is an enhancement; the app works without it */
    }
  });
}

export function applyUpdate() {
  waiting?.postMessage('SKIP_WAITING');
}

/* Connectivity -------------------------------------------------------------- */

const netListeners = new Set<() => void>();
window.addEventListener('online', () => netListeners.forEach((l) => l()));
window.addEventListener('offline', () => netListeners.forEach((l) => l()));

export function useOnline() {
  return useSyncExternalStore(
    (l) => {
      netListeners.add(l);
      return () => netListeners.delete(l);
    },
    () => navigator.onLine,
  );
}

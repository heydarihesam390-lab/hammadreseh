import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { getState, setPrefs, useStore } from '../lib/store';
import { DS_META, type DesignSystem, type DeviceKind, type DsMeta } from './registry';

export * from './registry';

/** Fallback skin while nothing is chosen yet (the chooser itself is brand-styled). */
export const DEFAULT_DS: DesignSystem = 'android';

/** The active design system. The single place screens/components read it from. */
export function useDesignSystem(): DesignSystem {
  return useStore((s) => s.prefs.designSystem) ?? DEFAULT_DS;
}

export function useDsMeta(): DsMeta {
  return DS_META[useDesignSystem()];
}

/** Writes the root attributes every token/style sheet keys off. Idempotent. */
export function applyDsAttributes(ds: DesignSystem) {
  const root = document.documentElement;
  root.dataset.ds = ds;
  root.dataset.dsFamily = DS_META[ds].family;
}

function prefersReducedMotion() {
  return getState().prefs.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Switch design system in place: no reload, the current route, scroll position,
 * open form state and all app data stay untouched. Uses a short cross-fade via
 * the View Transitions API where available.
 */
export function chooseDesignSystem(ds: DesignSystem, device: DeviceKind = DS_META[ds].device) {
  const commit = () => {
    applyDsAttributes(ds);
    flushSync(() => setPrefs({ designSystem: ds, deviceKind: device }));
  };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !prefersReducedMotion() && getState().prefs.designSystem) {
    doc.startViewTransition(commit);
  } else {
    commit();
  }
}

/* ---------------- Device chooser visibility (not persisted) ---------------- */

let chooserOpen = false;
const chooserListeners = new Set<() => void>();
const emit = () => chooserListeners.forEach((l) => l());

export const deviceChooser = {
  open() {
    chooserOpen = true;
    emit();
  },
  close() {
    chooserOpen = false;
    emit();
  },
};

export function useChooserOpen() {
  return useSyncExternalStore(
    (l) => {
      chooserListeners.add(l);
      return () => chooserListeners.delete(l);
    },
    () => chooserOpen,
  );
}

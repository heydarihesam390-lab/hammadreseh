import { useSyncExternalStore } from 'react';

/**
 * Preferences of «مشاور هم‌مدرسه» for this device only. They are kept in localStorage, never on the
 * server, and only shape how the next suggestion is written (the Edge Function reads them from the request).
 */
export type AdvisorPrefs = {
  length: 'short' | 'detailed';
  focus: 'all' | 'study' | 'grades' | 'points';
};

export const DEFAULT_ADVISOR_PREFS: AdvisorPrefs = { length: 'short', focus: 'all' };

const KEY = 'hm:advisor-prefs';
const listeners = new Set<() => void>();

function read(): AdvisorPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<AdvisorPrefs> | null;
    return {
      length: raw?.length === 'detailed' ? 'detailed' : 'short',
      focus: raw?.focus === 'study' || raw?.focus === 'grades' || raw?.focus === 'points' ? raw.focus : 'all',
    };
  } catch {
    return DEFAULT_ADVISOR_PREFS;
  }
}

let snapshot: AdvisorPrefs = read();

export function getAdvisorPrefs(): AdvisorPrefs {
  return snapshot;
}

export function setAdvisorPrefs(next: Partial<AdvisorPrefs>) {
  snapshot = { ...snapshot, ...next };
  try { localStorage.setItem(KEY, JSON.stringify(snapshot)); } catch { /* storage full or blocked: keep in memory */ }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useAdvisorPrefs(): AdvisorPrefs {
  return useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
}

export const FOCUS_LABEL: Record<AdvisorPrefs['focus'], string> = {
  all: 'همهٔ موضوع‌ها',
  study: 'فقط مطالعه',
  grades: 'فقط نمرات',
  points: 'فقط امتیازها',
};

export const LENGTH_LABEL: Record<AdvisorPrefs['length'], string> = {
  short: 'کوتاه (حداکثر ۳ نکته)',
  detailed: 'کامل (حداکثر ۶ نکته)',
};

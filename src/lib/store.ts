import { useSyncExternalStore } from 'react';
import { isDesignSystem, type DesignSystem, type DeviceKind } from '../ds/registry';

/**
 * Minimal external store with selector subscriptions.
 * Components re-render only when the slice they select changes.
 */

export type ThemePref = 'system' | 'light' | 'dark';
export type Accent =
  | 'indigo' | 'blue' | 'cyan' | 'teal' | 'green' | 'lime' | 'amber' | 'orange' | 'brown' | 'rose' | 'magenta' | 'violet' | 'slate';

export interface Prefs {
  theme: ThemePref;
  accent: Accent;
  /** true once the user picks an accent in Profile. false = the default seed (indigo), which Windows 11 renders as Windows blue. */
  accentChosen: boolean;
  textScale: 'small' | 'normal' | 'large';
  reduceMotion: boolean;
  /** Windows 11 only: show each destination's title under its icon when the navigation rail is closed. */
  railLabels: boolean;
  /** Windows 11 only: titles under the closed rail. null = not set yet, which means off. */
  winRailLabels: boolean | null;
  demoClock: boolean;
  railExpanded: boolean;
  /** Windows 11 only: the navigation pane state. null = not set yet, so it follows `railExpanded`. */
  winPaneExpanded: boolean | null;
  installDismissed: boolean;
  notify: { homework: boolean; announcements: boolean; classReminder: boolean };
  quietHours: boolean;
  haptics: boolean;
  /** Windows 11 only: user-chosen order of the main navigation items (ids). Empty = default order. */
  navOrder: string[];
  /** Chosen design language; null until the user picks one on the device chooser. */
  designSystem: DesignSystem | null;
  /** The device type the user said they are on (chooser step 1). */
  deviceKind: DeviceKind | null;
  /** iPhone only — Liquid Glass look: 0 = clear (more transparent) … 1 = tinted (more opaque). */
  glassTint: number;
  /** iPhone only — optional liquidGL (WebGL) refraction on the dock. null = automatic
   *  (on where WebGL/WebGPU works, off in Safari/WebKit because of the library's >50%-width caveat). */
  liquidGlass: boolean | null;
}

export interface PersonalTask {
  id: string;
  title: string;
  subjectId: string;
  dueOffset: number; // days from the day it was created
  createdAt: number;
}

export interface StudyEntry {
  id: string;
  date: number; // start-of-day timestamp
  subjectId: string;
  minutes: number;
  /** Set when the entry was created by ticking a planned session. */
  planId?: string;
}

/** A recurring weekly study session planned by the student. */
export interface StudyPlanItem {
  id: string;
  subjectId: string;
  days: number[]; // school-day indices, 0 = Saturday … 6 = Friday
  start: string; // "HH:MM"
  minutes: number;
}

/** Profile picture: a built-in avatar (path under /avatars) or a small square image picked from the gallery (JPEG data URL). */
export type Avatar = { kind: 'preset'; value: string } | { kind: 'image'; value: string };

export interface AppData {
  /** null = the student's initials. */
  avatar: Avatar | null;
  homeworkDone: Record<string, boolean>;
  homeworkSteps: Record<string, number[]>;
  homeworkNotes: Record<string, string>;
  personalTasks: PersonalTask[];
  announcementRead: Record<string, boolean>;
  study: StudyEntry[];
  studyPlan: StudyPlanItem[];
  /** Daily study goal in minutes; null until the student sets one. */
  studyGoal: number | null;
  lessonReminders: Record<string, boolean>;
}

export interface State {
  prefs: Prefs;
  data: AppData;
}

const PREFS_KEY = 'hm:prefs';
const DATA_KEY = 'hm:data:v2';

/** The navigation pane state for a design system. Windows 11 reads its own `winPaneExpanded` and falls back to
 *  `railExpanded` while that is unset. Every other design system keeps reading `railExpanded`. */
export const ACCENT_IDS: Accent[] = ['indigo', 'blue', 'cyan', 'teal', 'green', 'lime', 'amber', 'orange', 'brown', 'rose', 'magenta', 'violet', 'slate'];

export function paneExpanded(prefs: Prefs, ds: DesignSystem | null): boolean {
  return ds === 'windows-11' ? prefs.winPaneExpanded ?? prefs.railExpanded : prefs.railExpanded;
}

export const defaultPrefs: Prefs = {
  theme: 'system',
  accent: 'indigo',
  accentChosen: false,
  textScale: 'normal',
  reduceMotion: false,
  railLabels: true,
  winRailLabels: null,
  demoClock: false,
  railExpanded: true,
  winPaneExpanded: null,
  installDismissed: false,
  notify: { homework: true, announcements: true, classReminder: false },
  quietHours: true,
  haptics: true,
  navOrder: [],
  designSystem: null,
  deviceKind: null,
  glassTint: 0.5,
  liquidGlass: null,
};

export const defaultData: AppData = {
  avatar: null,
  homeworkDone: {},
  homeworkSteps: {},
  homeworkNotes: {},
  personalTasks: [],
  announcementRead: {},
  study: [],
  studyPlan: [],
  studyGoal: null,
  lessonReminders: {},
};

function load<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

let state: State = {
  prefs: load(PREFS_KEY, defaultPrefs),
  data: load(DATA_KEY, defaultData),
};
state.prefs.notify = { ...defaultPrefs.notify, ...state.prefs.notify };
// Guard against unknown/corrupted values: an invalid design system means "ask again".
if (!isDesignSystem(state.prefs.designSystem)) state.prefs.designSystem = null;
if (typeof state.prefs.glassTint !== 'number' || !(state.prefs.glassTint >= 0 && state.prefs.glassTint <= 1)) state.prefs.glassTint = 0.5;
if (typeof state.prefs.winPaneExpanded !== 'boolean') state.prefs.winPaneExpanded = null;
if (typeof state.prefs.winRailLabels !== 'boolean') state.prefs.winRailLabels = null;
const savedAccentChosen: unknown = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
    return raw && typeof raw.accentChosen === 'boolean' ? raw.accentChosen : undefined;
  } catch {
    return undefined;
  }
})();
// Accent: an unknown value falls back to the default. A missing accentChosen (saved before this flag) is inferred:
// any non-default accent must have been chosen; indigo cannot be told apart from the default, so it stays "default".
if (!ACCENT_IDS.includes(state.prefs.accent)) {
  state.prefs.accent = 'indigo';
  state.prefs.accentChosen = false;
} else if (savedAccentChosen === undefined) {
  // load() merges defaults first, so check the raw saved value: only a genuinely missing flag is inferred.
  state.prefs.accentChosen = state.prefs.accent !== 'indigo';
}
if (state.prefs.liquidGlass !== true && state.prefs.liquidGlass !== false) state.prefs.liquidGlass = null;
if (state.prefs.deviceKind !== 'desktop' && state.prefs.deviceKind !== 'mobile') state.prefs.deviceKind = null;
// v2: the schedule runs on the real clock by default. Older saved prefs had the demo clock on.
if ((state.prefs as Prefs & { v?: number }).v !== 2) {
  state.prefs = { ...state.prefs, demoClock: false, v: 2 } as Prefs;
}

const listeners = new Set<() => void>();
let saveTimer: number | undefined;

function persist() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
      localStorage.setItem(DATA_KEY, JSON.stringify(state.data));
    } catch {
      /* storage may be unavailable (private mode) — the prototype keeps working in memory */
    }
    saver?.(state.data);
  }, 120);
}

let saver: ((d: AppData) => void) | null = null;

/** Set by the student-data loader while a student is signed in. Null = nothing is sent to a server. */
export function setDataSaver(fn: ((d: AppData) => void) | null) {
  saver = fn;
}

/** Replaces the whole data slice (used after sign-in and sign-out). */
export function replaceData(next: AppData) {
  state = { ...state, data: { ...defaultData, ...next } };
  persist();
  listeners.forEach((l) => l());
}

export function getState() {
  return state;
}

export function setPrefs(patch: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) {
  const p = typeof patch === 'function' ? patch(state.prefs) : patch;
  state = { ...state, prefs: { ...state.prefs, ...p } };
  persist();
  listeners.forEach((l) => l());
}

export function setData(patch: (d: AppData) => Partial<AppData>) {
  state = { ...state, data: { ...state.data, ...patch(state.data) } };
  persist();
  listeners.forEach((l) => l());
}

export function resetDemoData() {
  state = { ...state, data: { ...defaultData } };
  persist();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

export const usePrefs = () => useStore((s) => s.prefs);

/** Subtle haptic tick on supported Android browsers. */
export function haptic(ms = 8) {
  // Vibration feedback is an Android convention; other design languages stay silent.
  const ds = state.prefs.designSystem;
  if (state.prefs.haptics && (ds === 'android' || ds === 'samsung') && 'vibrate' in navigator) {
    try { navigator.vibrate(ms); } catch { /* ignore */ }
  }
}
export const useData = () => useStore((s) => s.data);

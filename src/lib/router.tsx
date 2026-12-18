import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { consumeOverlaysForNavigation, handleOverlayPop } from './overlay';

/**
 * A small history-backed router designed around Android navigation semantics:
 *  • the home destination is always the root of the back stack;
 *  • switching top-level tabs never builds a deep stack (Back from a tab → Home);
 *  • detail screens push on top of their tab and pop with a mirrored transition;
 *  • overlays (sheets/dialogs) consume Back before the route changes.
 */

export type Direction = 'forward' | 'back' | 'tab' | 'none';

export type TabId = 'home' | 'schedule' | 'homework' | 'profile';

export const TAB_PATHS: Record<TabId, string> = {
  home: '/',
  schedule: '/schedule',
  homework: '/homework',
  profile: '/profile',
};

interface RouteDef {
  name: string;
  pattern: RegExp;
  keys: string[];
  tab: TabId;
  root?: boolean;
}

const ROUTES: RouteDef[] = [
  { name: 'home', pattern: /^\/$/, keys: [], tab: 'home', root: true },
  { name: 'schedule', pattern: /^\/schedule$/, keys: [], tab: 'schedule', root: true },
  { name: 'homework', pattern: /^\/homework$/, keys: [], tab: 'homework', root: true },
  { name: 'homework-detail', pattern: /^\/homework\/([^/]+)$/, keys: ['id'], tab: 'homework' },
  { name: 'profile', pattern: /^\/profile$/, keys: [], tab: 'profile', root: true },
  { name: 'grades', pattern: /^\/grades$/, keys: [], tab: 'home' },
  { name: 'admin', pattern: /^\/admin$/, keys: [], tab: 'profile' },
  { name: 'deputy', pattern: /^\/deputy$/, keys: [], tab: 'profile' },
  { name: 'deputy-grades', pattern: /^\/deputy\/grades$/, keys: [], tab: 'home' },
  { name: 'deputy-points', pattern: /^\/deputy\/points$/, keys: [], tab: 'home' },
  { name: 'deputy-attendance', pattern: /^\/deputy\/attendance$/, keys: [], tab: 'home' },
  { name: 'admin-grades', pattern: /^\/admin\/grades$/, keys: [], tab: 'home' },
  { name: 'admin-points', pattern: /^\/admin\/points$/, keys: [], tab: 'home' },
  { name: 'admin-homework', pattern: /^\/admin\/homework$/, keys: [], tab: 'home' },
  { name: 'class-report', pattern: /^\/admin\/class-report$/, keys: [], tab: 'home' },
  { name: 'exams', pattern: /^\/exams$/, keys: [], tab: 'home' },
  { name: 'admin-exams', pattern: /^\/admin\/exams$/, keys: [], tab: 'home' },
  { name: 'requests', pattern: /^\/requests$/, keys: [], tab: 'home' },
  { name: 'admin-requests', pattern: /^\/admin\/requests$/, keys: [], tab: 'home' },
  { name: 'admin-announcements', pattern: /^\/admin\/announcements$/, keys: [], tab: 'home' },
  { name: 'staff-attendance', pattern: /^\/staff\/attendance$/, keys: [], tab: 'home' },
  { name: 'my-status', pattern: /^\/status$/, keys: [], tab: 'profile' },
  { name: 'advisor', pattern: /^\/advisor$/, keys: [], tab: 'home' },
  { name: 'staff-profiles', pattern: /^\/staff\/profiles$/, keys: [], tab: 'home' },
  { name: 'student-status', pattern: /^\/admin\/students$/, keys: [], tab: 'home' },
  { name: 'student-status-detail', pattern: /^\/admin\/students\/([^/]+)$/, keys: ['id'], tab: 'home' },
  { name: 'student-report', pattern: /^\/admin\/students\/([^/]+)\/report$/, keys: ['id'], tab: 'home' },
  { name: 'attendance', pattern: /^\/attendance$/, keys: [], tab: 'home' },
  { name: 'reports', pattern: /^\/reports$/, keys: [], tab: 'home' },
  { name: 'study-report', pattern: /^\/study-report$/, keys: [], tab: 'home' },
  { name: 'study-monitor', pattern: /^\/study-monitor$/, keys: [], tab: 'home' },
  { name: 'schedule-edit', pattern: /^\/schedule\/edit$/, keys: [], tab: 'home' },
  { name: 'points', pattern: /^\/points(?:\/rank)?$/, keys: [], tab: 'home' },
  { name: 'announcements', pattern: /^\/announcements$/, keys: [], tab: 'home' },
  { name: 'announcement', pattern: /^\/announcements\/([^/]+)$/, keys: ['id'], tab: 'home' },
];

export interface Route {
  path: string;
  name: string;
  params: Record<string, string>;
  tab: TabId;
  root: boolean;
  key: string;
  idx: number;
}

export function matchRoute(path: string, key = '', idx = 0): Route {
  for (const r of ROUTES) {
    const m = path.match(r.pattern);
    if (m) {
      const params: Record<string, string> = {};
      r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
      return { path, name: r.name, params, tab: r.tab, root: !!r.root, key, idx };
    }
  }
  return { path: '/', name: 'home', params: {}, tab: 'home', root: true, key, idx };
}

export interface TabRestore {
  rootKey?: string;
  stack: { path: string; key: string }[];
}

interface HistState {
  idx: number;
  path: string;
  key: string;
  overlay?: number;
}

const newKey = () => Math.random().toString(36).slice(2, 9);

/* Scroll positions per history entry */
const scrollMemory = new Map<string, number>();
export function savedScroll(key: string) {
  return scrollMemory.get(key) ?? 0;
}

interface RouterCtx {
  route: Route;
  direction: Direction;
  navigate: (path: string) => void;
  /** `restore` (iPhone per-tab stacks): the tab root's previous history key and the screens that were
   *  open above it. Reusing the keys lets ScrollRestore put every screen back where it was. */
  goTab: (tab: TabId, restore?: TabRestore) => void;
  back: () => void;
}

const Ctx = createContext<RouterCtx | null>(null);

function seedHistory(): HistState {
  // Build a predictable back stack for deep links: Home → tab root → detail.
  const path = location.pathname || '/';
  const target = matchRoute(path);
  const homeState: HistState = { idx: 0, path: '/', key: newKey() };
  history.replaceState(homeState, '', '/' + location.search);
  if (target.name === 'home') return homeState;
  let idx = 0;
  const tabRoot = TAB_PATHS[target.tab];
  if (!target.root && tabRoot !== '/') {
    idx++;
    history.pushState({ idx, path: tabRoot, key: newKey() }, '', tabRoot);
  }
  idx++;
  const st: HistState = { idx, path, key: newKey() };
  history.pushState(st, '', path);
  return st;
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const st = seedHistory();
    return { route: matchRoute(st.path, st.key, st.idx), direction: 'none' as Direction };
  });
  const current = useRef(state.route);
  current.current = state.route;
  const pendingTab = useRef<{ path: string; dir: Direction; key?: string } | null>(null);
  const pendingRestore = useRef<TabRestore['stack'] | null>(null);

  const commit = useCallback((st: HistState, direction: Direction) => {
    let target = st;
    const stack = pendingRestore.current;
    pendingRestore.current = null;
    // Land on the tab root first, then push the remembered screens back on top of it, so Back walks
    // the same stack the person left (iOS per-tab navigation stack).
    for (const e of stack ?? []) {
      if (e.path === target.path) continue;
      target = { idx: target.idx + 1, path: e.path, key: e.key };
      history.pushState(target, '', e.path);
    }
    const route = matchRoute(target.path, target.key, target.idx);
    current.current = route; // guard against double-taps before re-render
    setState({ route, direction });
  }, []);

  const remember = () => scrollMemory.set(current.current.key, window.scrollY);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (handleOverlayPop()) return;
      const st = e.state as HistState | null;
      if (!st || typeof st.idx !== 'number') return;
      if (st.key === current.current.key) return; // overlay entry of the same screen
      remember();
      if (pendingTab.current) {
        const { path, dir, key } = pendingTab.current;
        pendingTab.current = null;
        if (path === st.path) {
          commit(st, dir);
        } else {
          const next: HistState = { idx: st.idx, path, key: key || newKey() };
          history.replaceState(next, '', path);
          commit(next, dir);
        }
        return;
      }
      commit(st, st.idx < current.current.idx ? 'back' : 'forward');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [commit]);

  const navigate = useCallback(
    (path: string) => {
      const replaceOverlay = consumeOverlaysForNavigation();
      if (path === current.current.path) return;
      remember();
      const st: HistState = { idx: current.current.idx + 1, path, key: newKey() };
      if (replaceOverlay) history.replaceState(st, '', path);
      else history.pushState(st, '', path);
      commit(st, 'forward');
    },
    [commit],
  );

  const goTab = useCallback(
    (tab: TabId, restore?: TabRestore) => {
      const replaceOverlay = consumeOverlaysForNavigation();
      const path = TAB_PATHS[tab];
      const cur = current.current;
      const valid = (restore?.stack ?? []).filter((e) => { const r = matchRoute(e.path); return r.tab === tab && !r.root; });
      const restoring = !!restore && cur.tab !== tab;
      pendingRestore.current = restoring && valid.length ? valid : null;
      const rootKey = () => (restoring && restore!.rootKey) || newKey();
      if (cur.path === path) {
        if (replaceOverlay) history.back(); // just drop the overlay entry
        else window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      remember();
      const dir: Direction = cur.tab === tab ? 'back' : 'tab';
      const extra = replaceOverlay ? 1 : 0; // an overlay history entry sits on top
      const replaceWith = (idx: number) => {
        const st = { idx, path, key: rootKey() };
        history.replaceState(st, '', path);
        commit(st, dir);
      };
      const goBackTo = (steps: number) => {
        pendingTab.current = { path, dir, key: restoring ? restore!.rootKey : undefined };
        history.go(-steps);
      };
      const depth = cur.idx;
      if (path === '/') {
        const steps = depth + extra;
        if (steps === 0) replaceWith(0);
        else goBackTo(steps);
        return;
      }
      if (depth === 0) {
        if (extra) replaceWith(1);
        else {
          const st = { idx: 1, path, key: rootKey() };
          history.pushState(st, '', path);
          commit(st, dir);
        }
        return;
      }
      const steps = depth - 1 + extra;
      if (steps === 0) replaceWith(1);
      else goBackTo(steps);
    },
    [commit],
  );

  const back = useCallback(() => {
    const cur = current.current;
    if (cur.idx > 0) history.back();
    else if (cur.path !== '/') goTab('home');
  }, [goTab]);

  const value = useMemo(
    () => ({ route: state.route, direction: state.direction, navigate, goTab, back }),
    [state, navigate, goTab, back],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRouter() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useRouter outside RouterProvider');
  return c;
}

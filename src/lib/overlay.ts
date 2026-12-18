/**
 * Android-style back handling for overlays (sheets, dialogs, menus).
 * Opening an overlay pushes a history entry so the system back gesture
 * closes it instead of leaving the screen.
 */

interface Entry {
  id: number;
  close: () => void;
  /** Optional: return true to veto a Back-driven dismissal (e.g. unsaved changes). */
  guard?: () => boolean;
}

const stack: Entry[] = [];
let seq = 0;
let ignorePops = 0;

export function pushOverlay(close: () => void, guard?: () => boolean): number {
  const id = ++seq;
  stack.push({ id, close, guard });
  history.pushState({ ...(history.state || {}), overlay: id }, '');
  return id;
}

/** Called when an overlay is dismissed by the UI rather than by Back. */
/** True when `id` is the most recently opened overlay: the only layer that Escape and Tab should act on. */
export function isTopOverlay(id: number): boolean {
  return stack[stack.length - 1]?.id === id;
}

export function releaseOverlay(id: number) {
  const i = stack.findIndex((e) => e.id === id);
  if (i < 0) return;
  stack.splice(i, 1);
  if (history.state?.overlay === id) {
    ignorePops++;
    history.back();
  }
}

/** Returns true when the popstate event was consumed by an overlay. */
export function handleOverlayPop(): boolean {
  if (ignorePops > 0) {
    ignorePops--;
    return true;
  }
  const top = stack[stack.length - 1];
  if (!top) return false;
  if (top.guard?.()) {
    // Vetoed: restore the overlay's history entry so the next Back is handled the same way.
    history.pushState({ ...(history.state || {}), overlay: top.id }, '');
    return true;
  }
  stack.pop();
  top.close();
  return true;
}

/**
 * Before navigating while an overlay is open: closes all overlays without
 * touching history and reports whether the current entry is an overlay entry
 * (which the router should then replace instead of push on top of).
 */
export function consumeOverlaysForNavigation(): boolean {
  const onOverlayEntry = !!history.state?.overlay && stack.length > 0;
  const entries = stack.splice(0, stack.length);
  entries.reverse().forEach((e) => e.close());
  return onOverlayEntry;
}

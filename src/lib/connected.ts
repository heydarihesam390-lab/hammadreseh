/**
 * Connected transitions: a web approximation of WinUI's ConnectedAnimation, used on Windows 11 only.
 * It is not a native WinUI animation.
 *
 * Lifecycle
 *  1. Click (source): `markConnectedSource` clones the source element at its measured rectangle and appends the
 *     clone to <body> immediately. The clone carries inline computed styles, so it looks the same outside its
 *     original CSS context. The source stays in the DOM. The clone is visually identical, so there is no gap.
 *  2. Mount (destination): the destination effect calls `takeConnectedSource`, then either
 *     `playConnectedFlight` (moves the clone to the destination's measured rectangle with WAAPI, transform only,
 *     hiding the real destination only during the flight) or `discardConnectedSource` (no destination).
 *  3. End: finish, cancel or unmount removes the clone and restores the destination's visibility.
 *
 * Guarantees
 *  - One pending clone at a time. A new click or a timeout (1.2 s) removes a clone that was never consumed.
 *  - Skipped on every other design system and under reduced motion. Nothing is created in those cases.
 *  - The destination is measured after the page has laid out with no transform on its ancestors. The Windows 11
 *    page transition is opacity-only, so the measured rectangle is the final one.
 */

const PENDING_MS = 1200;
const FLIGHT_MS = 300;
/** Fluent "point to point" curve (WIN11_MOTION.pointToPoint). */
const EASE = 'cubic-bezier(0.1, 0.9, 0.2, 1)';

/** Computed properties copied onto the clone so it renders the same outside its original CSS context. */
const COPIED = [
  'display', 'box-sizing', 'position', 'overflow', 'border-radius', 'background-color', 'background-image',
  'background-size', 'background-position', 'border', 'box-shadow', 'color', 'opacity', 'fill', 'stroke',
  'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align',
  'align-items', 'justify-content', 'flex-direction', 'gap', 'padding', 'margin',
];

export interface ConnectedSource {
  key: string;
  /** Path of the destination page. The record survives route changes to this path only (lazy pages mount later). */
  path: string;
  clone: HTMLElement;
  rect: DOMRect;
  timer: number;
}

let pending: ConnectedSource | null = null;

/** True only where a connected flight is allowed: Windows 11 with motion not reduced. */
export function connectedAllowed(): boolean {
  const root = document.documentElement;
  if (root.dataset.ds !== 'windows-11') return false;
  if (root.dataset.motion === 'reduced') return false;
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Copies computed styles from `source` (and its descendants) onto `clone` (same tree shape). */
function inlineComputed(clone: HTMLElement, source: Element): void {
  const src = [source, ...Array.from(source.querySelectorAll('*'))];
  const dst = [clone, ...Array.from(clone.querySelectorAll('*'))];
  src.forEach((s, i) => {
    const d = dst[i] as HTMLElement | undefined;
    if (!d) return;
    const cs = getComputedStyle(s);
    for (const prop of COPIED) d.style.setProperty(prop, cs.getPropertyValue(prop));
    d.style.width = cs.width;
    d.style.height = cs.height;
    d.removeAttribute('id');
  });
}

function removeRecord(p: ConnectedSource): void {
  window.clearTimeout(p.timer);
  p.clone.remove();
}

/** Removes the pending clone (if any). Safe to call at any time. */
export function discardPendingConnected(): void {
  if (pending) removeRecord(pending);
  pending = null;
}

/**
 * Route changed to `path`. A pending clone survives only if `path` is its destination; otherwise it is removed.
 * (Lazy destinations mount in a later commit, so the rule is path-based, not "discard on every route change".)
 */
export function discardPendingUnlessFor(path: string): void {
  if (pending && pending.path !== path) discardPendingConnected();
}

/** Call from a click handler, before navigation, with the element that should travel. */
export function markConnectedSource(key: string, path: string, el: HTMLElement | null): void {
  discardPendingConnected();
  if (!el || !connectedAllowed()) return;
  const rect = el.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const clone = el.cloneNode(true) as HTMLElement;
  inlineComputed(clone, el);
  clone.setAttribute('aria-hidden', 'true');
  clone.classList.add('connected-flight');
  Object.assign(clone.style, {
    position: 'fixed',
    left: '0px',
    top: '0px',
    margin: '0px',
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    transformOrigin: '0 0',
    transform: `translate(${rect.left}px, ${rect.top}px)`,
    pointerEvents: 'none',
    zIndex: '50',
  });
  document.body.appendChild(clone);
  const timer = window.setTimeout(discardPendingConnected, PENDING_MS);
  pending = { key, path, clone, rect, timer };
}

/** Call from the destination's effect. Returns the record only if it is fresh and matches the key. */
export function takeConnectedSource(key: string): ConnectedSource | null {
  const p = pending;
  if (!p || p.key !== key) return null;
  pending = null;
  window.clearTimeout(p.timer);
  return p;
}

/** Destination missing: remove the clone. */
export function discardConnectedSource(p: ConnectedSource): void {
  removeRecord(p);
}

/**
 * Moves the clone from the source rectangle to `target`. Returns a cancel function for effect cleanup.
 * Only transform and opacity are animated.
 */
export function playConnectedFlight(p: ConnectedSource, target: HTMLElement): () => void {
  const to = target.getBoundingClientRect();
  if (!to.width || !to.height) {
    removeRecord(p);
    return () => {};
  }
  const sx = to.width / p.rect.width;
  const sy = to.height / p.rect.height;
  const prevVisibility = target.style.visibility;
  target.style.visibility = 'hidden';

  const anim = p.clone.animate(
    [
      { transform: `translate(${p.rect.left}px, ${p.rect.top}px) scale(1, 1)` },
      { transform: `translate(${to.left}px, ${to.top}px) scale(${sx}, ${sy})` },
    ],
    { duration: FLIGHT_MS, easing: EASE, fill: 'forwards' },
  );
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    p.clone.remove();
    target.style.visibility = prevVisibility;
  };
  anim.onfinish = finish;
  anim.oncancel = finish;
  return () => anim.cancel();
}

/**
 * iPhone selected-pill Liquid Glass (theme and text-size selectors only). Same press behaviour as the
 * ToggleSwitch: the glass comes on fast on pointer-down (and stays while held), and when released it lingers
 * and then fades out slowly. A click or keyboard activation also shows it for the linger time.
 *
 * The glass itself is the vendored library's `createGlass` (MIT, liquidglass.dev) on an overlay inside the
 * button, so the pill refracts what is behind it, like the switch thumb. The library is loaded lazily, only
 * when a pill is pressed. If it cannot load, the CSS fallback in iphone.css still shows a glass look.
 */
const GLASS_LINGER_MS = 520;
const FADE_OUT_MS = 600;

type Glass = { destroy(): void };
type PillState = { overlay?: HTMLElement; glass?: Glass; hideTimer?: number; alive: boolean };
const states = new WeakMap<HTMLElement, PillState>();

function stateOf(el: HTMLElement): PillState {
  let s = states.get(el);
  if (!s) {
    s = { alive: false };
    states.set(el, s);
  }
  return s;
}

function show(el: HTMLElement) {
  const s = stateOf(el);
  window.clearTimeout(s.hideTimer);
  el.dataset.glass = 'on';
  if (s.overlay) return;
  const overlay = document.createElement('span');
  overlay.className = 'ios-pill-lg';
  overlay.setAttribute('aria-hidden', 'true');
  el.append(overlay);
  s.overlay = overlay;
  s.alive = true;
  import('../vendor/liquid-glass/components.js').then(
    (mod) => {
      // The vendored module exports `createGlass` by name (components.d.ts only types the default export).
      const { createGlass } = mod as unknown as { createGlass: (t: HTMLElement, o: Record<string, unknown>) => Glass };
      if (!s.alive || s.overlay !== overlay) return;
      s.glass = createGlass(overlay, {
        clip: true,
        refraction: 8,
        bezel: 0.9,
        curvature: 3,
        specular: 0.7,
        specularWidth: 1.5,
        chroma: 0,
      });
    },
    () => {
      /* library unavailable: the CSS fallback remains */
    },
  );
}

function hide(el: HTMLElement) {
  const s = stateOf(el);
  window.clearTimeout(s.hideTimer);
  s.hideTimer = window.setTimeout(() => {
    // Let the glass fade out, then remove the refraction layer.
    delete el.dataset.glass;
    s.hideTimer = window.setTimeout(() => {
      s.alive = false;
      s.glass?.destroy();
      s.glass = undefined;
      s.overlay?.remove();
      s.overlay = undefined;
    }, FADE_OUT_MS);
  }, GLASS_LINGER_MS);
}

export function iosPillGlassProps(enabled: boolean) {
  if (!enabled) return {};
  return {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => show(e.currentTarget),
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => hide(e.currentTarget),
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => hide(e.currentTarget),
    onPointerCancel: (e: React.PointerEvent<HTMLElement>) => hide(e.currentTarget),
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      show(e.currentTarget);
      hide(e.currentTarget);
    },
  };
}

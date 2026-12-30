/**
 * Per-part speed for Glisse's springs (iPhone). Larger = faster; the library default is 0.6.
 * Glisse reads `globalThis.__glisseTempo` when a spring is created, so a part's speed is set
 * right before its Glisse component is rendered (see GlisseTempo) or when its selection starts (kickGlisseTempo).
 */
export const GLISSE_SPEED = {
  /** The iPhone toggle: faster than the rest of the app. */
  switch: 0.95,
  /** The dock (tab bar): slower than the rest of the app. */
  dock: 0.4,
  /** Everything else. */
  default: 0.6,
} as const;

declare global {
  // eslint-disable-next-line no-var
  var __glisseTempo: number | undefined;
}

export function setGlisseTempo(value: number | undefined) {
  globalThis.__glisseTempo = value;
}

/** Renders nothing. Placed just before a Glisse component, it sets the speed that component's springs are created with. */
export function GlisseTempo({ value }: { value: number }) {
  setGlisseTempo(value);
  return null;
}

/** Use a speed for the next moment (a selection that starts an animation), then return to the default. */
export function kickGlisseTempo(value: number, ms = 1500) {
  setGlisseTempo(value);
  window.setTimeout(() => setGlisseTempo(undefined), ms);
}

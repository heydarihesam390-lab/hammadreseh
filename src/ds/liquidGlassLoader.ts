import { useEffect, useState } from 'react';

/**
 * Loads the vendored Liquid Glass web components (MIT, https://liquidglass.dev, source in src/vendor/liquid-glass).
 * Loaded only when the iPhone design is active, so other designs never download or register `lg-*` elements.
 * Resolves false if the module cannot be loaded; callers then keep their existing markup.
 */
let loading: Promise<boolean> | null = null;

export function loadLiquidGlass(): Promise<boolean> {
  if (typeof window === 'undefined' || !('customElements' in window)) return Promise.resolve(false);
  loading ??= import('../vendor/liquid-glass/components.js').then(
    () => true,
    () => false,
  );
  return loading;
}

/** True once the components are registered. Starts loading when `enabled` is true. */
export function useLiquidGlassReady(enabled: boolean): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadLiquidGlass().then((ok) => {
      if (alive && ok) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [enabled]);
  return enabled && ready;
}

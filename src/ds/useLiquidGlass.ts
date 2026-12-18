import { useEffect, useRef, useState, type RefObject } from 'react';

/**
 * Optional WebGL/WebGPU refraction for the iPhone dock, using liquidGL
 * (github.com/naughtyduk/liquidGL, npm "liquid-gl" 3.0.0, MIT © NaughtyDuk).
 *
 * Progressive enhancement only — the CSS glass in iphone.css is always the base layer:
 *  • The lens target is an EMPTY decorative element behind the real tab buttons. liquidGL sets its
 *    target to opacity:0 + pointer-events:none, so it must never be the element that holds the
 *    buttons or their text (that is why the dock itself is not the target).
 *  • The CSS glass is only made transparent (html attribute data-lgl="on" on the nav) after the
 *    library reports init; on any failure, timeout, WebGL context loss or unmount the lens is
 *    destroyed and the attribute removed, so the CSS glass returns. Navigation never depends on it.
 *  • Snapshot = #main (page content only; fixed UI is skipped by the library) at resolution 1,
 *    recaptured via the public liquidGL.registerDynamic() after route changes / content edits.
 *  • Restrained preset: no refraction offset (only the bevel bends the content at the rim), no
 *    aberration, no specular animation, no tilt, no drag, no library shadow (the CSS shadow stays),
 *    frost 1 (its frost is a 16-sample stochastic blur; higher values show visible grain). The library's tint is NOT used: it is multiplicative (mix(c, c·tint, a) in its
 *    shader), so a light tint cannot wash dark text out. Instead the CSS glass colour (theme + the
 *    Liquid Glass slider) stays on top of the canvas and alpha-composites exactly like the CSS
 *    fallback, so text contrast in light and dark is unchanged; only the CSS backdrop blur is
 *    replaced by the lens.
 *  • Strict-Mode safe: one lens per mount; a cancelled effect never initialises; cleanup destroys.
 */

type Lens = { destroy(): void };
type LiquidGL = ((o: Record<string, unknown>) => Lens | Lens[] | undefined) & { registerDynamic(e: unknown): void };

export type LiquidGlassStatus = 'off' | 'loading' | 'on' | 'failed';

/** Safari/WebKit (every iOS browser). liquidGL's README warns that lenses wider/taller than 50% of
 *  the viewport can be unstable in Safari; the dock is wider than that, so it is opt-in there. */
export function isWebKitEngine(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return true;
  return /AppleWebKit\//.test(ua) && !/(Chrome|Chromium|CriOS|Edg|EdgiOS|OPR|SamsungBrowser|Android)\//.test(ua);
}

/** Why the enhancement cannot run here (null = it can). Checked before loading the library. */
export function liquidGlassBlocker(): string | null {
  if (typeof window === 'undefined') return 'no-window';
  const mq = (q: string) => window.matchMedia?.(q).matches === true;
  if (mq('(prefers-reduced-transparency: reduce)')) return 'reduced-transparency';
  if (mq('(prefers-contrast: more)') || mq('(forced-colors: active)')) return 'contrast';
  const hasGPU = 'gpu' in navigator;
  let hasGL = false;
  try {
    const c = document.createElement('canvas');
    hasGL = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    hasGL = false;
  }
  if (!hasGPU && !hasGL) return 'no-gpu';
  return null;
}

export function useLiquidGlass(
  lensRef: RefObject<HTMLElement>,
  navRef: RefObject<HTMLElement>,
  { enabled, routeKey }: { enabled: boolean; routeKey: string },
): LiquidGlassStatus {
  const [status, setStatus] = useState<LiquidGlassStatus>('off');
  const lib = useRef<LiquidGL | null>(null);

  // Create / destroy the lens.
  useEffect(() => {
    const el = lensRef.current;
    const nav = navRef.current;
    if (!enabled || !el || !nav) {
      setStatus('off');
      return;
    }
    if (liquidGlassBlocker()) {
      setStatus('failed');
      return;
    }
    let cancelled = false;
    let watchdog = 0;
    let lens: Lens | null = null;
    let canvas: HTMLCanvasElement | null = null;
    const offContextLost = () => fail();
    const teardown = () => {
      window.clearTimeout(watchdog);
      canvas?.removeEventListener('webglcontextlost', offContextLost);
      canvas = null;
      try {
        lens?.destroy();
      } catch {
        /* already gone */
      }
      lens = null;
      delete nav.dataset.lgl;
    };
    function fail() {
      if (cancelled) return;
      teardown();
      setStatus('failed');
    }
    setStatus('loading');
    import('liquid-gl')
      .then(({ default: liquidGL }) => {
        if (cancelled || !el.isConnected) return;
        lib.current = liquidGL as unknown as LiquidGL;
        const res = (liquidGL as unknown as LiquidGL)({
          target: '.ios-dock-lens',
          snapshot: '#main',
          resolution: 1,
          refraction: 0,
          aberration: 0,
          bevelDepth: 0.052,
          bevelWidth: 0.211,
          frost: 1,
          shadow: false,
          specular: false,
          reveal: 'none',
          tilt: false,
          draggable: false,
          interaction: 'none',
          magnify: 1,
          tint: null,
          content: false,
          on: {
            init: () => {
              if (cancelled) return;
              window.clearTimeout(watchdog);
              nav.dataset.lgl = 'on';
              setStatus('on');
            },
          },
        });
        lens = Array.isArray(res) ? res[0] ?? null : res ?? null;
        if (!lens) return fail();
        canvas = nav.querySelector('canvas');
        canvas?.addEventListener('webglcontextlost', offContextLost);
        // No init within 5 s (snapshot failed, GPU stalled…) → stay on the CSS glass.
        watchdog = window.setTimeout(() => {
          if (nav.dataset.lgl !== 'on') fail();
        }, 5000);
      })
      .catch(() => fail());
    return () => {
      cancelled = true;
      teardown();
    };
  }, [enabled, lensRef, navRef]);

  // Theme flips (incl. "system") change every colour under the lens → fresh snapshot.
  useEffect(() => {
    if (status !== 'on') return;
    const mo = new MutationObserver(() => {
      try {
        lib.current?.registerDynamic([]);
      } catch {
        /* ignore */
      }
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-accent'] });
    return () => mo.disconnect();
  }, [status]);

  // Keep the snapshot current: after route changes and (debounced) content edits in #main.
  useEffect(() => {
    if (status !== 'on') return;
    const main = document.getElementById('main');
    let t = 0;
    const recapture = (delay: number) => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        try {
          lib.current?.registerDynamic([]);
        } catch {
          /* ignore */
        }
      }, delay);
    };
    recapture(450); // after the push/fade transition settles
    const mo = main ? new MutationObserver(() => recapture(900)) : null;
    mo?.observe(main!, { childList: true, subtree: true, characterData: true });
    return () => {
      window.clearTimeout(t);
      mo?.disconnect();
    };
  }, [status, routeKey]);

  return status;
}

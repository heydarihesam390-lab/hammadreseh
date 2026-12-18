import { useEffect, useState, type RefObject } from 'react';
import { liquidGlassBlocker } from './useLiquidGlass';

/**
 * Real liquidGL (npm "liquid-gl" 3.0.0, MIT © NaughtyDuk, github.com/naughtyduk/liquidGL) on ONE element, such as a text box.
 *
 * liquidGL refracts a fixed-position element and hides its target's content, so the element itself cannot be the target.
 * Instead an EMPTY pane is inserted right before the element and kept on the element's rectangle. liquidGL renders the
 * refracted page (#main) into the pane. The element stays on top (its own background is transparent once `ready`),
 * so the text the user types is never refracted.
 * If the library cannot start (no GPU, reduced transparency, timeout), `ready` stays false and the CSS glass is kept.
 */

type Lens = { destroy(): void };
type LiquidGL = (o: Record<string, unknown>) => Lens | Lens[] | undefined;

let seq = 0;

export function useGlassOver(ref: RefObject<HTMLElement | null>, active = true): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!active || !el || !el.parentElement || liquidGlassBlocker()) {
      setReady(false);
      return;
    }
    let cancelled = false;
    let lens: Lens | null = null;
    let raf = 0;
    const pane = document.createElement('div');
    seq += 1;
    pane.id = `lg-pane-${seq}`;
    pane.setAttribute('aria-hidden', 'true');
    pane.className = 'lg-pane';
    pane.style.position = 'fixed';
    pane.style.pointerEvents = 'none';
    pane.style.borderRadius = getComputedStyle(el).borderRadius;
    el.parentElement.insertBefore(pane, el);

    // Keep the pane on the element's rectangle while the page or dialog moves, scrolls or resizes.
    // A fixed pane inside a transformed ancestor (the animated dialog) is positioned relative to that ancestor.
    // Measure where the pane actually lands and correct by the difference, every frame.
    let left = 0;
    let top = 0;
    const sync = () => {
      const want = el.getBoundingClientRect();
      const have = pane.getBoundingClientRect();
      left += want.left - have.left;
      top += want.top - have.top;
      pane.style.left = `${left}px`;
      pane.style.top = `${top}px`;
      pane.style.width = `${want.width}px`;
      pane.style.height = `${want.height}px`;
      raf = requestAnimationFrame(sync);
    };
    sync();

    const timeout = window.setTimeout(() => {
      if (!cancelled) setReady(false);
    }, 5000);

    import('liquid-gl')
      .then(({ default: liquidGL }) => {
        if (cancelled) return;
        const res = (liquidGL as unknown as LiquidGL)({
          target: `#${pane.id}`,
          snapshot: '#main',
          resolution: 1,
          refraction: 0.04,
          aberration: 0,
          bevelDepth: 0.08,
          bevelWidth: 0.2,
          frost: 1,
          shadow: false,
          specular: true,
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
              window.clearTimeout(timeout);
              setReady(true);
            },
          },
        });
        lens = Array.isArray(res) ? res[0] ?? null : res ?? null;
        if (!lens) setReady(false);
      })
      .catch(() => setReady(false));

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      cancelAnimationFrame(raf);
      try {
        lens?.destroy();
      } catch {
        /* already gone */
      }
      pane.remove();
      setReady(false);
    };
  }, [active, ref]);

  return ready;
}

import { useEffect, useRef } from 'react';
import { liquidGlassBlocker } from './useLiquidGlass';

/**
 * Real liquidGL lens (npm "liquid-gl" 3.0.0, github.com/naughtyduk/liquidGL) for a blue pill button.
 * Render it as an EMPTY child of the button: liquidGL hides its target (opacity 0), so the target must
 * never hold text. The button keeps its label and its tint; the lens refracts the page behind it.
 * On any failure the CSS fallback in iphone.css stays visible.
 */
type Lens = { destroy(): void };
type LiquidGL = ((o: Record<string, unknown>) => Lens | Lens[] | undefined) & { registerDynamic(e: unknown): void };

export function LiquidPillTarget() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || liquidGlassBlocker()) return;
    let cancelled = false;
    let lens: Lens | null = null;
    import('liquid-gl')
      .then(({ default: liquidGL }) => {
        if (cancelled || !el.isConnected) return;
        const res = (liquidGL as unknown as LiquidGL)({
          target: el,
          snapshot: '#main',
          resolution: 1,
          refraction: 0.5,
          aberration: 0,
          bevelDepth: 0.2,
          bevelWidth: 0.25,
          frost: 0,
          shadow: false,
          specular: true,
          reveal: 'none',
          tilt: false,
          draggable: false,
          interaction: 'none',
          magnify: 1,
          tint: 'rgba(22, 128, 238, 0.9)', // the Plant Seed blue dyes the lens itself
          content: false,
        });
        lens = Array.isArray(res) ? res[0] ?? null : res ?? null;
      })
      .catch(() => {
        /* library unavailable: the CSS fallback remains */
      });
    return () => {
      cancelled = true;
      try {
        lens?.destroy();
      } catch {
        /* already gone */
      }
      lens = null;
    };
  }, []);

  return <span ref={ref} className="lg-pill-target" aria-hidden />;
}

import type { CSSProperties } from 'react';
import type { LucideIcon } from 'lucide-react';

/**
 * Shared machinery for icon-font glyphs (Windows 11: Segoe Fluent Icons; Windows 10: Segoe MDL2 Assets).
 *
 * - Glyph icons are text characters in a system font. They are used only when that font is genuinely
 *   installed. Fonts are never bundled: Microsoft's licence does not allow shipping them to other platforms.
 * - Detection measures real glyph widths on a canvas. A CSS font-family declaration proves nothing, so a
 *   font counts as present only when a probe string renders differently from a non-existent family, for
 *   every generic fallback. A false negative only means the lucide fallback is shown; a false positive would
 *   show tofu boxes, so the test is deliberately strict.
 */

const PROBES = ['\uE700\uE710\uE80F', '\uE73E\uE721\uE787', '\uE8BD\uE917\uE946'];
const GENERIC = ['monospace', 'serif', 'sans-serif'];
const MISSING = '"__hm_no_such_font__"';

const detected = new Map<string, boolean>();

function measure(ctx: CanvasRenderingContext2D, family: string, text: string) {
  ctx.font = `32px ${family}`;
  return ctx.measureText(text).width;
}

/** True when the named icon font is installed on this device. Cached after the first call. */
export function glyphFontReady(family: string): boolean {
  const hit = detected.get(family);
  if (hit !== undefined) return hit;
  let ok = false;
  if (typeof document !== 'undefined') {
    const ctx = document.createElement('canvas').getContext('2d');
    if (ctx) {
      ok = PROBES.every((probe) =>
        GENERIC.every((base) => {
          const withFont = measure(ctx, `"${family}", ${base}`, probe);
          const without = measure(ctx, `${MISSING}, ${base}`, probe);
          return withFont > 0 && withFont !== without;
        }),
      );
    }
  }
  detected.set(family, ok);
  return ok;
}

/** Test hook: forget a cached detection result. */
export function resetGlyphFontCache() {
  detected.clear();
}

const rawByWrapper = new WeakMap<LucideIcon, LucideIcon>();

/** Records that `wrapper` renders `raw` on platforms without a glyph font. */
export function registerWrapper(wrapper: LucideIcon, raw: LucideIcon) {
  rawByWrapper.set(wrapper, raw);
}

/** The original lucide icon behind a platform wrapper (identity for plain lucide icons). */
export function rawOf(icon: LucideIcon): LucideIcon {
  return rawByWrapper.get(icon) ?? icon;
}

const glyphCache = new WeakMap<LucideIcon, LucideIcon>();

/**
 * Builds a component with the lucide props contract that draws `raw` as a font glyph when the font is
 * installed and `codepoints` has an entry for it. Otherwise it renders the lucide icon unchanged.
 */
export function makeGlyphIcon(raw: LucideIcon, codepoints: Map<LucideIcon, number>, family: string, className: string): LucideIcon {
  const hit = glyphCache.get(raw);
  if (hit) return hit;
  const codepoint = codepoints.get(raw);
  const Raw = raw;
  function GlyphIcon(props: { size?: number; className?: string; style?: CSSProperties; strokeWidth?: number; [k: string]: unknown }) {
    // Fallback: forward every prop untouched, so the lucide markup is identical to the raw icon.
    if (codepoint === undefined || !glyphFontReady(family)) return <Raw {...(props as object)} />;
    const { size, className: cls, style, strokeWidth: _sw, ...rest } = props;
    const px = size ?? 16;
    return (
      <span className={`${className} ${cls ?? ''}`} aria-hidden {...(rest as object)} style={{ fontSize: px, width: px, height: px, ...style }}>
        {String.fromCodePoint(codepoint)}
      </span>
    );
  }
  const wrapped = GlyphIcon as unknown as LucideIcon;
  glyphCache.set(raw, wrapped);
  return wrapped;
}

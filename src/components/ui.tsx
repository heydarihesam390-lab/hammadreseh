import { Switch as FluentSwitch, Tab as FluentTab, TabList as FluentTabList, Tooltip } from '@fluentui/react-components';
import { cloneElement, forwardRef, isValidElement, useEffect, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode, type ButtonHTMLAttributes, type CSSProperties } from 'react';
import { Button as GlisseButton, Glass, Progress as GlisseProgress, SegmentedControl } from 'glisse';
import { Check, Ellipsis, EllipsisVertical } from '../ds/icons';
import type { LucideIcon } from 'lucide-react';
import { subject, subjectVars } from '../data/subjects';
import { fa } from '../lib/format';
import { haptic } from '../lib/store';
import { IosLgSwitch } from '../ds/IosLgSwitch';
import { useDesignSystem, useDsMeta, type DesignSystem } from '../ds';
import { winGlyph } from '../ds/win-glyphs';
import { mdl2Glyph } from '../ds/win10-glyphs';
import { samsungGlyph } from '../ds/samsung-icons';
import { rawOf } from '../ds/glyph-font';
import { iosIcon } from '../ds/ios-symbols';

/* ---------------- Icon button ---------------- */

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label: string;
  variant?: 'standard' | 'filled' | 'tonal' | 'outlined';
  badge?: number | boolean;
  /** iPhone: a Glisse glass Button (the default). Pass false for a plain icon in a group that has its own glass. Other designs ignore it. */
  glass?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, variant = 'standard', badge, glass = true, className = '', ...rest },
  ref,
) {
  const Icon = usePlatformIcon(icon);
  const ds = useDesignSystem();
  // Windows 11: a Fluent tooltip on hover and keyboard focus (replaces the native title tooltip).
  const win11 = ds === 'windows-11';
  const useGlass = glass && ds === 'iphone';
  const btn = useGlass ? (
    <GlisseButton
      ref={ref}
      type="button"
      aria-label={label}
      className={`ios-glass-btn ${className}`}
      size="lg"
      icon={<Icon aria-hidden strokeWidth={2} />}
      {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}
    />
  ) : (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={win11 ? undefined : label}
      className={`icon-btn ripple ${variant !== 'standard' ? `icon-btn-${variant}` : ''} ${className}`}
      {...rest}
    >
      <Icon aria-hidden strokeWidth={2} />
    </button>
  );
  const wrapped = win11 ? (
    <Tooltip content={label} relationship="label" positioning="below">
      {btn}
    </Tooltip>
  ) : btn;
  if (!badge) return wrapped;
  return (
    <span className="icon-btn-wrap">
      {wrapped}
      {typeof badge === 'number' ? <span className="badge" aria-hidden>{fa(badge)}</span> : <span className="badge dot" aria-hidden />}
    </span>
  );
});

/**
 * A few glyphs are platform conventions rather than meaning: overflow menus are
 * vertical dots on Android but horizontal on iOS/Windows; iOS navigates back
 * with a chevron. Remapped here, once, instead of in every screen.
 */
export function usePlatformIcon(icon: LucideIcon): LucideIcon {
  const { family } = useDsMeta();
  const ds = useDesignSystem();
  if (family === 'material') return icon;
  if (family === 'apple') return iosIcon(icon);
  const raw = rawOf(icon);
  // Compare raw lucide icons: `EllipsisVertical` imported here is the platform wrapper, never identical to `raw`.
  return platformGlyph(ds, raw === rawOf(EllipsisVertical) ? rawOf(Ellipsis) : raw);
}

/**
 * Windows glyphs: Windows 11 draws mapped icons with Segoe Fluent Icons, Windows 10 with Segoe MDL2 Assets.
 * Other design systems get the raw lucide icon, so their markup is unchanged. Accepts raw or wrapped icons.
 */
export function platformGlyph(ds: DesignSystem, icon: LucideIcon): LucideIcon {
  if (ds === 'windows-11') return winGlyph(icon);
  if (ds === 'windows-10') return mdl2Glyph(icon);
  if (ds === 'samsung') return samsungGlyph(rawOf(icon));
  return rawOf(icon);
}

/* ---------------- Switch ---------------- */

export function Switch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  const ds = useDesignSystem();
  const ios = ds === 'iphone';
  if (ios) return <IosLgSwitch checked={checked} onChange={onChange} label={label} id={id} />;
  if (ds === 'windows-11') {
    // Windows 11: the visible text is the on/off state, placed on the switch's right (start) side. The setting name is in the row title.
    return <FluentSwitch id={id} checked={checked} label={checked ? 'روشن' : 'خاموش'} labelPosition="before" onChange={(_, d) => { haptic(6); onChange(d.checked); }} aria-label={label} />;
  }
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={(e) => {
        e.stopPropagation();
        haptic(6);
        onChange(!checked);
      }}
    >
      <span className="switch-handle">
        <Check aria-hidden strokeWidth={3} />
      </span>
    </button>
  );
}

/* ---------------- Round completion check ---------------- */

export function CompleteCheck({ checked, onChange, label, subjectId }: { checked: boolean; onChange: (v: boolean) => void; label: string; subjectId?: string }) {
  const win11 = useDesignSystem() === 'windows-11';
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className="check ripple"
      style={subjectId ? subjectVars(subjectId) : undefined}
      onClick={(e) => {
        e.stopPropagation();
        haptic(checked ? 6 : 14);
        onChange(!checked);
      }}
    >
      <span className="check-ring">
        {/* Windows 11: the Fluent CheckMark glyph (lucide Check if the font is absent). Other designs keep their inline path. */}
        {win11 ? (
          <Check aria-hidden strokeWidth={3} />
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        )}
      </span>
    </button>
  );
}

/* ---------------- Subject tile & avatar ---------------- */

export function SubjectTile({ id, size = 'md' }: { id: string; size?: 'sm' | 'md' | 'lg' }) {
  const s = subject(id);
  const Icon = s.icon;
  return (
    <span className={`subj-tile ${size !== 'md' ? size : ''}`} style={subjectVars(id)} aria-hidden>
      <Icon strokeWidth={2} />
    </span>
  );
}

export function Avatar({ initials, color, size }: { initials: string; color: string; size?: 'lg' }) {
  const style = {
    ['--subj' as string]: `var(--subj-${color})`,
    ['--on-subj' as string]: `var(--on-subj-${color})`,
  };
  return (
    <span className={`avatar ${size ?? ''}`} style={style} aria-hidden>
      {initials}
    </span>
  );
}

/* ---------------- Button (class-based .btn markup) ----------------
 * iPhone: Glisse Button. The btn-* classes become Glisse props: btn-filled is filled, btn-sm and btn-lg set the size,
 * btn-text-danger is destructive, and btn-block spans the width. Other designs get the original <button> unchanged. */
export const IosBtn = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement>>(function IosBtn({ className = '', ...rest }, ref) {
  const { family } = useDsMeta();
  if (family !== 'apple') return <button ref={ref} className={className} {...rest} />;
  const tokens = className.split(/\s+/).filter(Boolean);
  const has = (t: string) => tokens.includes(t);
  const keep = tokens.filter((t) => !(t === 'btn' || t.startsWith('btn-')));
  if (has('btn-block')) keep.push('ios-btn-block');
  const variant = has('btn-filled') ? 'filled' : 'glass';
  const size = has('btn-sm') ? 'sm' : has('btn-lg') ? 'lg' : undefined;
  return (
    <GlisseButton
      ref={ref}
      variant={variant}
      size={size}
      destructive={has('btn-text-danger') || undefined}
      className={keep.join(' ') || undefined}
      {...rest}
    />
  );
});

/* ---------------- Filter chip ---------------- */

export function FilterChip({ selected, onClick, children, count }: { selected: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  // Windows 11 toggle buttons show the checked state through the filled style alone; the check glyph is a Material filter-chip convention.
  const win11 = useDesignSystem() === 'windows-11';
  const { family } = useDsMeta();
  // iPhone: Glisse Button. The selected chip is filled; the others are glass.
  if (family === 'apple') {
    return (
      <GlisseButton variant={selected ? 'filled' : 'glass'} aria-pressed={selected} onClick={onClick} className="ios-filter-chip">
        {children}
        {count !== undefined && <span className="chip-count num">{fa(count)}</span>}
      </GlisseButton>
    );
  }
  return (
    <button type="button" className={`chip ripple ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onClick}>
      {selected && !win11 && <Check aria-hidden strokeWidth={2.5} />}
      {children}
      {count !== undefined && <span className="chip-count num">{fa(count)}</span>}
    </button>
  );
}

/* ---------------- Connected button group (single select) ---------------- */


/**
 * iPhone segmented control. Glisse sizes each tab from `--lg-tab-width` (84px by default), so a row of
 * tabs can be wider or narrower than the glass it sits in. This measures the row and gives every tab an
 * equal share of it, so the glass, the thumb and the labels all line up.
 */
export function GlisseSegments<T extends string>({ label, items, value, onChange, wrapClass }: {
  label: string; items: { value: T; label: string }[]; value: T; onChange: (v: T) => void; wrapClass: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(0);
  const count = items.length;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setTab(Math.max(40, Math.floor(el.clientWidth / Math.max(1, count))));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [count]);
  return (
    <div ref={ref} dir="ltr" className={wrapClass}>
      {/* --lg-tab-width is set on the control itself: Glisse declares it there, which would override an inherited value. */}
      <SegmentedControl
        style={tab ? ({ '--lg-tab-width': `${tab}px` } as CSSProperties) : undefined}
        aria-label={label}
        items={[...items].reverse().map((o) => ({ value: o.value, label: o.label }))}
        value={value}
        onValueChange={(v) => onChange(v as T)}
      />
    </div>
  );
}

export function ButtonGroup<T extends string>({
  value, onChange, options, label, compact,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: LucideIcon }[];
  label: string;
  compact?: boolean;
  /** iPhone only: the selected pill takes the ToggleSwitch-style glass on press, hold and click. */
  glass?: boolean;
}) {
  // The selected-check swap is Material's connected button group; Windows segmented controls keep
  // their icon; iOS segmented controls are text-only (HIG: don't mix text and images in segments).
  const { family } = useDsMeta();
  const checkOnSelect = family === 'material';
  const showIcon = family !== 'apple';
  if (family === 'apple') {
    // iPhone: Glisse SegmentedControl. Glisse lays segments out LTR, so the options are reversed to keep the
    // first option on the right, as in the RTL app, and the control sits in an LTR wrapper.
    return (
      <GlisseSegments
        label={label}
        wrapClass="btn-group ios-glisse-group"
        items={options.map((o) => ({ value: o.value, label: o.label }))}
        value={value}
        onChange={onChange}
      />
    );
  }
  return (
    <div className={`btn-group ${compact ? 'compact' : ''}`} role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const Icon = o.icon;
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            className="ripple"
            onClick={() => {
              if (!on) haptic(5);
              onChange(o.value);
            }}
          >
            {Icon && showIcon && (on && checkOnSelect ? <Check aria-hidden strokeWidth={2.5} /> : <Icon aria-hidden />)}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Tabs with sliding indicator ---------------- */

export function Tabs<T extends string>({ value, onChange, tabs, label }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; badge?: number }[]; label: string }) {
  const ds = useDesignSystem();
  const { family } = useDsMeta();
  if (family === 'apple') {
    // iPhone: Glisse SegmentedControl in an LTR wrapper, items reversed so the first tab stays on the right.
    // A segmented control sizes itself to the label, so long tab names are not cut off (TabBar has fixed-width tabs).
    return (
      <GlisseSegments
        label={label}
        wrapClass="ios-glisse-tabs"
        items={tabs.map((t) => ({ value: t.value, label: t.badge ? `${t.label} ${fa(t.badge)}` : t.label }))}
        value={value}
        onChange={onChange}
      />
    );
  }
  if (ds === 'windows-11') {
    return (
      <FluentTabList aria-label={label} selectedValue={value} onTabSelect={(_, d) => onChange(d.value as T)}>
        {tabs.map((t) => (
          <FluentTab key={t.value} value={t.value}>
            {t.label}{!!t.badge && <span className="badge"> {fa(t.badge)}</span>}
          </FluentTab>
        ))}
      </FluentTabList>
    );
  }
  return <TabsDefault value={value} onChange={onChange} tabs={tabs} label={label} />;
}

function TabsDefault<T extends string>({ value, onChange, tabs, label }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string; badge?: number }[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<{ start: number; width: number } | null>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const measure = () => {
      const el = root.querySelector<HTMLElement>('[aria-selected="true"] .tab-text');
      if (!el) return;
      const r = root.getBoundingClientRect();
      const e = el.getBoundingClientRect();
      // logical start offset (RTL: distance from the right edge)
      const start = getComputedStyle(root).direction === 'rtl' ? r.right - e.right : e.left - r.left;
      setInd({ start: start - 4, width: e.width + 8 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
  }, [value]);
  return (
    <div className="tabs" role="tablist" aria-label={label} ref={ref}>
      {tabs.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={t.value === value} className="tab ripple" onClick={() => onChange(t.value)}>
          <span className="tab-text">{t.label}</span>
          {!!t.badge && <span className="badge">{fa(t.badge)}</span>}
        </button>
      ))}
      {ind && <span className="tab-indicator" style={{ insetInlineStart: ind.start, width: ind.width }} />}
    </div>
  );
}

/* ---------------- Progress ---------------- */

export function LinearProgress({ value, label, color, track }: { value: number; label: string; color?: string; track?: string }) {
  const v = Math.max(0, Math.min(1, value));
  const { family } = useDsMeta();
  if (family === 'apple') {
    // iPhone: Glisse Progress. Its value runs 0 to max (1 here); it fills from the right in RTL, as Glisse does.
    return <GlisseProgress value={v} max={1} aria-label={label} className="ios-lin-progress" />;
  }
  return (
    <div
      className="lin-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      style={{ ['--bar' as string]: color, ['--track' as string]: track }}
    >
      <span style={{ transform: `scaleX(${v})` }} />
    </div>
  );
}

/** M3 Expressive wavy determinate progress indicator. */
type WavyProps = { value: number; label: string; color?: string; track?: string; height?: number };
/** Wavy progress is an M3 Expressive signature; other design languages use their plain linear bar. */
export function WavyProgress(props: WavyProps) {
  const { family } = useDsMeta();
  if (family !== 'material') return <LinearProgress value={props.value} label={props.label} color={props.color === 'currentColor' ? undefined : props.color} track={props.track} />;
  return <MaterialWavyProgress {...props} />;
}

function MaterialWavyProgress({ value, label, color = 'currentColor', track, height = 14 }: WavyProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const v = Math.max(0, Math.min(1, value));
  const sw = 4;
  const amp = 3;
  const wl = 26;
  const mid = height / 2;
  const gap = 6;
  const activeEnd = Math.max(sw, v * w);
  // wave path from -wl to activeEnd + wl
  let d = '';
  for (let x = -wl; x <= activeEnd + wl; x += 2) {
    const y = mid + amp * Math.sin((x / wl) * Math.PI * 2);
    d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(2);
  }
  const id = useRef('wv' + Math.random().toString(36).slice(2, 8)).current;
  return (
    <div
      ref={ref}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v * 100)}
      style={{ height, color }}
    >
      {w > 0 && (
        <svg className="wavy" width={w} height={height} viewBox={`0 0 ${w} ${height}`} style={{ transform: 'scaleX(-1)' }} aria-hidden>
          <defs>
            <clipPath id={id}>
              <rect x={0} y={0} width={activeEnd - sw / 2} height={height} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${id})`} transform={`translate(${sw / 2} 0)`}>
            <path className="wave-path" d={d} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" style={{ ['--wl' as string]: `${wl}px` }} />
          </g>
          {activeEnd + gap < w - sw && (
            <>
              <line x1={activeEnd + gap + sw / 2} x2={w - sw / 2} y1={mid} y2={mid} stroke={track ?? 'currentColor'} strokeOpacity={track ? 1 : 0.25} strokeWidth={sw} strokeLinecap="round" />
              <circle cx={w - sw / 2} cy={mid} r={sw / 2} fill={color} />
            </>
          )}
        </svg>
      )}
    </div>
  );
}

/** Circular determinate indicator with the M3 Expressive track gap. */
export function Ring({ value, size = 64, stroke: strokeIn = 6, color = 'var(--md-sys-primary)', track = 'var(--md-sys-secondary-container)', children, label }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode; label: string }) {
  // Windows 11 determinate ring: thinner, flat-capped stroke (Fluent ProgressRing). Other designs keep round caps.
  const ds = useDesignSystem();
  const ios = ds === 'iphone';
  const win11 = ds === 'windows-11';
  // Windows 11 ring (reference): stroke about 4% of the diameter, accent colour, faint track.
  const stroke = win11 ? Math.max(2, Math.round(size * 0.04)) : strokeIn;
  const ringColor = win11 ? 'var(--md-sys-primary)' : color;
  const ringTrack = win11 ? 'rgb(255 255 255 / 0.1)' : track;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  const active = v * c;
  // Other designs keep the original markup (no linecap attribute), so their rings are unchanged.
  const cap = win11 ? 'butt' : undefined;
  // Round caps extend each arc by half a stroke, so the round-cap maths shortens the arc and widens the gap.
  const gap = win11 ? stroke * 1.2 : stroke * 1.2 + stroke;
  const a = Math.max(0.001, win11 ? active : active - stroke);
  const t = Math.max(0, win11 ? c - active - gap : c - active - gap * 2 + stroke);
  const svg = (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      {t > 0 && <circle cx={size / 2} cy={size / 2} r={r} stroke={ios ? undefined : ringTrack} style={ios ? { stroke: ringTrack } : undefined} strokeWidth={stroke} strokeLinecap={cap} strokeDasharray={`${t} ${c}`} strokeDashoffset={-(active + gap - (win11 ? 0 : stroke / 2))} />}
      <circle cx={size / 2} cy={size / 2} r={r} stroke={ios ? undefined : ringColor} style={ios ? { stroke: ringColor } : undefined} strokeWidth={stroke} strokeLinecap={cap} strokeDasharray={`${a} ${c}`} strokeDashoffset={win11 ? 0 : -stroke / 2} />
    </svg>
  );
  const centre = children && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{children}</div>;
  // iPhone: the ring sits in a Glisse Glass disc. The arcs keep their colours; the disc is the surface.
  if (ds === 'iphone') {
    return (
      <Glass className="ios-ring-glass" role="img" aria-label={label} style={{ width: size, height: size }}>
        {svg}
        {centre}
      </Glass>
    );
  }
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }} role="img" aria-label={label}>
      {svg}
      {centre}
    </div>
  );
}

/* ---------------- Expressive shapes ---------------- */

const SHAPES = {
  cookie9: { n: 9, amp: 0.07 },
  cookie12: { n: 12, amp: 0.045 },
  sunny: { n: 8, amp: 0.09 },
  clover: { n: 4, amp: 0.2 },
  burst: { n: 10, amp: 0.12 },
} as const;

export type ShapeKind = keyof typeof SHAPES;

const pathCache = new Map<string, string>();
export function shapePath(kind: ShapeKind, size = 100) {
  const key = kind + size;
  const hit = pathCache.get(key);
  if (hit) return hit;
  const { n, amp } = SHAPES[kind];
  const R = size / 2 / (1 + amp);
  const cx = size / 2;
  let d = '';
  const steps = 240;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const rr = R * (1 + amp * Math.cos(n * t));
    d += (i ? 'L' : 'M') + (cx + rr * Math.cos(t - Math.PI / 2)).toFixed(2) + ' ' + (cx + rr * Math.sin(t - Math.PI / 2)).toFixed(2);
  }
  d += 'Z';
  pathCache.set(key, d);
  return d;
}

/**
 * Expressive container shape. The cookie/burst silhouettes are a Material 3
 * Expressive signature, so other design languages get a plain circle instead.
 */
export function Shape({ kind, size, fill, children, className, spin, iosTile }: { kind: ShapeKind; size: number; fill: string; children?: ReactNode; className?: string; spin?: boolean; iosTile?: boolean }) {
  const { family } = useDsMeta();
  const ds = useDesignSystem();
  const expressive = family === 'material';
  // iPhone: icon containers are rounded-square tiles (Settings / app-icon idiom), not circles.
  // Samsung One UI: icon containers are rounded squares (approx), never Material cookies or circles.
  const samsung = family === 'samsung';
  const tile = (iosTile && family === 'apple') || samsung;
  const win11 = family === 'windows' && ds === 'windows-11';
  return (
    <div className={className} style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden style={{ position: 'absolute', inset: 0 }} className={spin && expressive ? 'shape-spin' : undefined}>
        {expressive ? <path d={shapePath(kind)} fill={fill} /> : tile ? <rect width="100" height="100" rx={samsung ? 30 : 23} fill={fill} /> : win11 ? (kind === 'cookie12' ? <circle cx="50" cy="50" r="50" fill={fill} /> : <rect width="100" height="100" rx="22" fill={fill} />) : <circle cx="50" cy="50" r="50" fill={fill} />}
      </svg>
      {children && <div style={{ position: 'relative', width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}>{children}</div>}
    </div>
  );
}

/* ---------------- Section header & empty state ---------------- */

export function SectionHead({ title, action, onAction, id }: { title: string; action?: string; onAction?: () => void; id?: string }) {
  return (
    <div className="section-head">
      <h2 id={id}>{title}</h2>
      {action && onAction && (
        <IosBtn type="button" className="btn btn-text ripple" onClick={onAction}>
          {action}
        </IosBtn>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon: LucideIcon; title: string; body: string; action?: ReactNode }) {
  const { family } = useDsMeta();
  const ds = useDesignSystem();
  const Icon = platformGlyph(ds, icon);
  if (family === 'apple')
    // iOS ContentUnavailableView idiom: a large secondary symbol, no container shape.
    return (
      <div className="empty ios-unavailable" role="status">
        <Icon aria-hidden size={48} className="ios-unavailable-icon" />
        <h3>{title}</h3>
        <p>{body}</p>
        {action}
      </div>
    );
  return (
    <div className="empty" role="status">
      <Shape kind="cookie9" size={112} fill="var(--md-sys-secondary-container)">
        <Icon aria-hidden size={40} style={{ color: 'var(--md-sys-on-secondary-container)' }} />
      </Shape>
      <h3>{title}</h3>
      <p>{body}</p>
      {action}
    </div>
  );
}

/* ---------------- Hooks ---------------- */

export function useScrolled(threshold = 4) {
  const [scrolled, setScrolled] = useState(() => window.scrollY > threshold);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setScrolled(window.scrollY > threshold));
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      window.removeEventListener('scroll', on);
      cancelAnimationFrame(raf);
    };
  }, [threshold]);
  return scrolled;
}

/** True while the user is scrolling down (used to collapse the extended FAB). */
export function useScrollingDown() {
  const [down, setDown] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 6) return;
      setDown(y > last && y > 40);
      last = y;
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return down;
}

/** Live CSS media query match (layout decisions only — never used to guess the platform). */
export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

/** Windows 11: wraps a single icon-only control in a Fluent tooltip and drops its native title. Other designs get the child unchanged. */
export function WinTip({ label, children }: { label: string; children: ReactNode }) {
  const win11 = useDesignSystem() === 'windows-11';
  if (!win11 || !isValidElement(children)) return children;
  const child = cloneElement(children as ReactElement<{ title?: string }>, { title: undefined });
  return (
    <Tooltip content={label} relationship="label" positioning="below">
      {child}
    </Tooltip>
  );
}

/* ---------------- Glass tile ----------------
 * A tappable card. iPhone: a Glisse `Glass interactive` surface (it lights, grows and stretches as one unit on press)
 * around a transparent native <button>, so the whole card is the press target and keeps button semantics.
 * Other designs: the original <button> with its classes, unchanged. */
type GlassTileProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'onClick' | 'children' | 'style'> & { className?: string; onClick?: () => void; children: ReactNode; style?: CSSProperties; 'aria-label'?: string };

export function GlassTile({ className = '', onClick, children, style, 'aria-label': ariaLabel, ...rest }: GlassTileProps) {
  const { family } = useDsMeta();
  if (family !== 'apple') {
    return <button type="button" {...rest} className={className} style={style} aria-label={ariaLabel} onClick={onClick}>{children}</button>;
  }
  // The hit button is an overlay over the whole card; the children stay direct flex items so the card's own layout is unchanged.
  return (
    <Glass interactive className={`glass-tile ${className}`} style={style}>
      <button type="button" {...rest} className="glass-tile-hit" aria-label={ariaLabel} onClick={onClick} />
      {children}
    </Glass>
  );
}

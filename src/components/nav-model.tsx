import { House, CalendarDays, NotebookPen, CircleUserRound } from '../ds/icons';
import type { LucideIcon } from 'lucide-react';
import type { TabId } from '../lib/router';
import { useHomework } from '../lib/selectors';
import { fa } from '../lib/format';
import { Shape } from './ui';
import { useDesignSystem } from '../ds';
import type { Role } from '../lib/role';

/**
 * Navigation model shared by every design language: destinations, badges and
 * accessible labels. Only the presentation differs per skin.
 */

/* ---------------- Destinations ---------------- */

export interface Dest {
  id: TabId;
  label: string;
  icon: LucideIcon;
}

export const DESTINATIONS: Dest[] = [
  { id: 'home', label: 'خانه', icon: House },
  { id: 'schedule', label: 'برنامه', icon: CalendarDays },
  { id: 'homework', label: 'تکالیف', icon: NotebookPen },
  { id: 'profile', label: 'حساب کاربری', icon: CircleUserRound },
];

/**
 * Destinations for one account. The homework tab is a student tool: staff (admin, teachers, deputies)
 * reach their own homework tools from the staff Home screen, so the tab is not shown to them.
 */
export function destinationsFor(role: Role): Dest[] {
  if (role === 'student') return DESTINATIONS;
  // Admin and deputies: no homework and no schedule tab. The weekly schedule is edited from Home.
  if (role === 'admin' || role === 'deputy') return DESTINATIONS.filter((d) => d.id === 'home' || d.id === 'profile');
  return DESTINATIONS.filter((d) => d.id !== 'homework');
}

/** Staff dock style (admin and deputies): compact two-item pill on the leading edge. */
export function isStaffDock(role: Role): boolean {
  return role === 'admin' || role === 'deputy';
}

export function useBadges(): Partial<Record<TabId, { count?: number; dot?: boolean }>> {
  const hw = useHomework();
  const dueToday = hw.filter((h) => !h.done && h.dueOffset <= 0).length;
  return {
    homework: dueToday ? { dot: true } : undefined,
  };
}

export function DestBadge({ b }: { b?: { count?: number; dot?: boolean } }) {
  if (!b) return null;
  if (b.count) return <span className="badge" aria-hidden>{fa(b.count)}</span>;
  return <span className="badge dot" aria-hidden />;
}

export function a11yLabel(d: Dest, b?: { count?: number; dot?: boolean }) {
  if (b?.count) return `${d.label}، ${fa(b.count)} مورد خوانده‌نشده`;
  if (b?.dot) return `${d.label}، مورد نیازمند توجه`;
  return d.label;
}


/** App mark. Material uses an expressive cookie shape; other languages use their own icon silhouette. */
export function BrandMark({ size = 40 }: { size?: number }) {
  const ds = useDesignSystem();
  const glyph = (
    <svg viewBox="0 0 100 100" width={size * 0.62} height={size * 0.62} aria-hidden>
      <circle cx="50" cy="30" r="12" fill="var(--md-sys-on-primary)" />
      <path d="M47 52 C37 45 24 43 13 46 L13 77 C25 75 37 77 47 85 Z" fill="var(--md-sys-on-primary)" />
      <path d="M53 52 C63 45 76 43 87 46 L87 77 C75 75 63 77 53 85 Z" fill="var(--md-sys-on-primary)" />
    </svg>
  );
  if (ds !== 'android') {
    // iOS app-icon squircle, Samsung rounded tile, Windows 11 softly rounded tile, Windows 10 square tile.
    const radius = ds === 'iphone' ? size * 0.2237 : ds === 'samsung' ? size * 0.3 : ds === 'windows-11' ? Math.max(4, size * 0.18) : 0;
    return (
      <span className="brand-tile" style={{ width: size, height: size, borderRadius: radius }} aria-hidden>
        {glyph}
      </span>
    );
  }
  return (
    <Shape kind="cookie9" size={size} fill="var(--md-sys-primary)">
      {glyph}
    </Shape>
  );
}

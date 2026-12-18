import { Breadcrumb, BreadcrumbButton, BreadcrumbDivider, BreadcrumbItem } from '@fluentui/react-components';
import { NavDrawer, NavItem } from '@fluentui/react-components';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type DragEvent as ReactDragEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useWinContextMenu, type CtxEntry } from '../../components/winContext';
import { m } from 'motion/react';
import { ArrowRight, Eye, Menu as MenuIcon, Type } from '../icons';
import { useRouter } from '../../lib/router';
import { paneExpanded, setPrefs, useStore, usePrefs } from '../../lib/store';
import { pushOverlay, releaseOverlay } from '../../lib/overlay';
import { platformGlyph, useMediaQuery, WinTip } from '../../components/ui';
import { useOverlay } from '../../components/overlays';
import { DESTINATIONS, DestBadge, a11yLabel, destinationsFor, useBadges, BrandMark, type Dest } from '../../components/nav-model';
import { useRole, type Role } from '../../lib/role';
import type { TopAppBarProps } from '../../components/shell';
import { useDesignSystem } from '../index';
import { useMotionProfile } from '../motion';

/**
 * Windows family shell — modelled on the WinUI NavigationView.
 *
 *  < 600px   "LeftMinimal": pane hidden, hamburger in the app title bar opens it as an overlay
 *  600–1199  "LeftCompact": 48px icon strip; hamburger expands it over the content
 *  ≥ 1200px  "Left": inline pane, hamburger toggles expanded ⇄ compact (persisted)
 *
 * The back button lives in the app title bar, as in Windows apps. No window
 * caption buttons are drawn — the browser owns the real window chrome.
 * Windows 11 vs 10 differences are mostly in tokens/CSS; structural ones
 * (sliding selection pill, breadcrumb header) are flagged below.
 */

type PaneMode = 'minimal' | 'compact' | 'expanded';

/** Same role rule as every other skin (admin and deputies: home and profile; teachers and students: see destinationsFor). */
function winDestinations(_ds: string, role: string): Dest[] {
  return destinationsFor(role as Role);
}

export function WinNavigation() {
  const ds = useDesignSystem();
  const { route, goTab, back } = useRouter();
  const badges = useBadges();
  const win11 = ds === 'windows-11';
  const storedPane = useStore((s) => s.prefs.winPaneExpanded);
  const storedExpanded = useStore((s) => paneExpanded(s.prefs, ds));
  // Windows 11 bands (Small ≤640px, Medium 641–1007px, Large ≥1008px); Windows 10 keeps 600px / 1200px.
  const wide = useMediaQuery(win11 ? '(min-width: 1008px)' : '(min-width: 1200px)');
  const medium = useMediaQuery(win11 ? '(min-width: 641px)' : '(min-width: 600px)');
  // Windows 11: until the user chooses, the pane opens only on wide windows so it never covers the content at medium widths.
  // Windows 11 starts with the pane open at every width where it is persistent (641px and up). Below 641px it is an overlay, closed by default.
  const expandedPref = win11 && storedPane === null ? true : storedExpanded;
  const mode: PaneMode = wide ? 'expanded' : medium ? 'compact' : 'minimal';
  const [overlay, setOverlay] = useState(false);
  const paneRef = useRef<HTMLElement>(null);
  const mp = useMotionProfile();

  useEffect(() => setOverlay(false), [route.key, mode]);

  // Windows 11 roving focus inside the nav (WinUI NavigationView): Up/Down move, Home/End jump.
  // Hidden rail items carry tabIndex -1 and are skipped. Windows 10 and other skins keep Tab-only order.
  const onNavKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!win11) return;
    const items = Array.from(paneRef.current?.querySelectorAll<HTMLElement>('.win-nav-item:not([tabindex="-1"])') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (i < 0 || !items.length) return;
    let next: number | null = null;
    if (e.key === 'ArrowDown') next = (i + 1) % items.length;
    else if (e.key === 'ArrowUp') next = (i - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    if (next === null) return;
    e.preventDefault();
    items[next].focus();
  };

  // Windows 11 routes the light-dismiss pane through the shared overlay hook: Escape, Tab trapping and
  // focus restoration to the opener (the hamburger). Windows 10 keeps its original listener.
  useOverlay(overlay && win11, () => setOverlay(false), paneRef, { lock: false, topOnly: true });

  // Light-dismiss overlay pane: Back button, Escape and focus handling.
  useEffect(() => {
    if (!overlay) return;
    if (ds === 'windows-11') {
      window.setTimeout(() => paneRef.current?.querySelector<HTMLElement>('[aria-current="page"], .win-nav-item')?.focus(), 40);
      return;
    }
    const id = pushOverlay(() => setOverlay(false));
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOverlay(false);
    document.addEventListener('keydown', onKey);
    window.setTimeout(() => paneRef.current?.querySelector<HTMLElement>('[aria-current="page"], .win-nav-item')?.focus(), 30);
    return () => {
      document.removeEventListener('keydown', onKey);
      releaseOverlay(id);
    };
  }, [overlay]);

  // Windows 11: from 641px the pane is persistent. Its open state is the stored preference, and an open pane
  // pushes the page (see windows-11.css). Only the Small band (≤640px) keeps the light-dismiss overlay.
  // Windows 10 keeps its original behaviour: overlay in compact, persistent only when expanded.
  const persistent = win11 ? mode !== 'minimal' : mode === 'expanded';
  const paneOpen = (persistent && expandedPref) || overlay;
  // Windows 11 writes only winPaneExpanded; railExpanded (Windows 10 and the other platforms) is never touched here.
  const toggle = () => {
    if (win11 ? mode === 'minimal' : mode !== 'expanded') return setOverlay((o) => !o);
    return setPrefs(win11 ? { winPaneExpanded: !expandedPref } : { railExpanded: !expandedPref });
  };
  const slidingPill = ds === 'windows-11';
  const MenuGlyph = platformGlyph(ds, MenuIcon);
  const BackGlyph = platformGlyph(ds, ArrowRight);

  const item = (d: Dest) => {
    const Icon = platformGlyph(ds, d.icon);
    const active = route.tab === d.id;
    return (
      <button
        key={d.id}
        type="button"
        className="win-nav-item"
        aria-current={active ? 'page' : undefined}
        aria-label={a11yLabel(d, badges[d.id])}
        title={paneOpen ? undefined : d.label}
        tabIndex={mode === 'minimal' && !overlay ? -1 : 0}
        onClick={() => goTab(d.id)}
      >
        {active &&
          (slidingPill ? (
            <m.span layoutId="win-pill" className="win-nav-pill" transition={mp.spring(520, 44)} aria-hidden />
          ) : (
            <span className="win-nav-pill" aria-hidden />
          ))}
        <span className="win-nav-icon">
          <Icon aria-hidden />
          <DestBadge b={badges[d.id]} />
        </span>
        <span className="win-nav-label">{d.label}</span>
      </button>
    );
  };

  const role = useRole();
  const dests = winDestinations(ds, role);
  const main = dests.filter((d) => d.id !== 'profile');
  const footer = dests.filter((d) => d.id === 'profile');

  return (
    <>
      <header className="win-titlebar">
        {(win11 || !route.root) && (
          <WinTip label={'بازگشت'}><button type="button" className="win-tb-btn" aria-label="بازگشت" title="بازگشت" disabled={win11 && route.root} onClick={back}>
            {win11 ? <span className="win-back-flip"><BackGlyph aria-hidden /></span> : <ArrowRight aria-hidden />}
          </button></WinTip>
        )}
        {mode === 'minimal' && (
          <WinTip label={'منوی ناوبری'}><button type="button" className="win-tb-btn" aria-label="منوی ناوبری" title="منوی ناوبری" aria-expanded={overlay} onClick={toggle}>
            <MenuGlyph aria-hidden />
          </button></WinTip>
        )}
        <span className="win-tb-title">
          <BrandMark size={18} />
          <span>هم‌مدرسه</span>
        </span>
      </header>
      {overlay && <div className="win-pane-scrim" onClick={() => setOverlay(false)} aria-hidden />}
      {win11 ? (
        <NavDrawer
          ref={paneRef as React.Ref<HTMLDivElement>}
          className="win-nav"
          aria-label="ناوبری اصلی"
          data-mode={mode}
          data-open={paneOpen}
          data-overlay={overlay}
          onKeyDown={onNavKeyDown}
          type="inline"
          open
          selectedValue={route.tab}
        >
          <NavWin11Body paneOpen={paneOpen} onToggle={toggle} />
        </NavDrawer>
      ) : (
      <nav ref={paneRef} className="win-nav" aria-label="ناوبری اصلی" data-mode={mode} data-open={paneOpen} data-overlay={overlay} onKeyDown={onNavKeyDown}>
        <WinTip label={paneOpen ? 'بستن منوی ناوبری' : 'بازکردن منوی ناوبری'}><button type="button" className="win-nav-item win-nav-toggle" aria-label={paneOpen ? 'بستن منوی ناوبری' : 'بازکردن منوی ناوبری'} title="منوی ناوبری" aria-expanded={paneOpen} onClick={toggle}>
          <span className="win-nav-icon">
            <MenuGlyph aria-hidden />
          </span>
        </button></WinTip>
        <div className="win-nav-items">{main.map(item)}</div>
        <div className="win-nav-footer">{footer.map(item)}</div>
      </nav>
      )}
    </>
  );
}

/** Page header: large title at the start edge, command bar at the end. Windows 11 adds a breadcrumb on sub-pages. */
export function WinPageHeader({ title, subtitle, actions, leading }: TopAppBarProps) {
  const ds = useDesignSystem();
  const { route, back } = useRouter();
  const parent = DESTINATIONS.find((d) => d.id === route.tab);
  const crumb = ds === 'windows-11' && !route.root && parent;
  return (
    <header className="win-page-header">
      <div className="win-ph-row">
        {leading}
        <div className="win-ph-text">
          {crumb ? (
            <Breadcrumb className="win-breadcrumb" aria-label="مسیر صفحه">
              <BreadcrumbItem>
                <BreadcrumbButton onClick={back}>{parent.label}</BreadcrumbButton>
              </BreadcrumbItem>
              <BreadcrumbDivider />
              <BreadcrumbItem>
                <h1 aria-current="page" className="win-crumb-title">{title}</h1>
              </BreadcrumbItem>
            </Breadcrumb>
          ) : (
            <h1>{title}</h1>
          )}
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions && <div className="win-ph-actions top-bar-actions">{actions}</div>}
      </div>
    </header>
  );
}

/** Windows 11 navigation items: Fluent 2 NavItem inside a NavDrawer (selection comes from the drawer). */
/**
 * A NavItem with a Windows 11 context menu (components/winContext) and keyboard/drag reordering.
 * Interaction model:
 *  - Alt+ArrowUp / Alt+ArrowDown move the item one place (WinUI keyboard reorder); plain arrows keep moving focus.
 *  - Drag an item onto another to place it there; the target shows a drop outline.
 *  - The footer account item is not reorderable.
 */
function CtxNavItem({
  entries, navId, canUp, canDown, onMove, onDropOn, onKeyDown, onDragStart, onDragOver, onDrop, ...props
}: ComponentProps<typeof NavItem> & {
  entries: () => CtxEntry[];
  navId?: string;
  canUp?: boolean;
  canDown?: boolean;
  onMove?: (delta: number) => void;
  onDropOn?: (fromId: string) => void;
}) {
  const cm = useWinContextMenu(entries);
  const [dropHere, setDropHere] = useState(false);
  const reorderable = Boolean(navId && onMove);
  return (
    <>
      <NavItem
        {...props}
        {...cm.bind}
        draggable={reorderable || undefined}
        data-drop-target={dropHere || undefined}
        onKeyDown={(e: ReactKeyboardEvent<HTMLElement>) => {
          if (reorderable && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            e.preventDefault();
            if (e.key === 'ArrowUp' ? canUp : canDown) onMove?.(e.key === 'ArrowUp' ? -1 : 1);
            return;
          }
          (onKeyDown as ((ev: ReactKeyboardEvent<HTMLElement>) => void) | undefined)?.(e);
          (cm.bind.onKeyDown as ((ev: ReactKeyboardEvent<HTMLElement>) => void) | undefined)?.(e);
        }}
        onDragStart={(e: ReactDragEvent<HTMLElement>) => {
          if (!reorderable) return;
          e.dataTransfer.setData('text/plain', navId!);
          e.dataTransfer.effectAllowed = 'move';
          (onDragStart as ((ev: ReactDragEvent<HTMLElement>) => void) | undefined)?.(e);
        }}
        onDragOver={(e: ReactDragEvent<HTMLElement>) => {
          if (!reorderable || !e.dataTransfer.types.includes('text/plain')) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          setDropHere(true);
          (onDragOver as ((ev: ReactDragEvent<HTMLElement>) => void) | undefined)?.(e);
        }}
        onDragLeave={() => setDropHere(false)}
        onDrop={(e: ReactDragEvent<HTMLElement>) => {
          setDropHere(false);
          const from = e.dataTransfer.getData('text/plain');
          if (!reorderable || !from || from === navId) return;
          e.preventDefault();
          onDropOn?.(from);
          (onDrop as ((ev: ReactDragEvent<HTMLElement>) => void) | undefined)?.(e);
        }}
      />
      {cm.menu}
    </>
  );
}

/** Sort items by a saved id order; unknown ids keep their default position at the end. */
function sortByOrder<T extends { id: string }>(items: T[], order: string[]): T[] {
  if (!order.length) return items;
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...items].sort((a, b) => rank(a.id) - rank(b.id));
}

function NavWin11Body({ paneOpen, onToggle }: { paneOpen: boolean; onToggle: () => void }) {
  const { goTab, route } = useRouter();
  const badges = useBadges();
  const ds = useDesignSystem();
  const role = useRole();
  const dests = winDestinations(ds, role);
  const navOrder = usePrefs().navOrder;
  const main = sortByOrder(dests.filter((d) => d.id !== 'profile'), navOrder);
  const footer = dests.filter((d) => d.id === 'profile');
  // Search box in the open pane: filters the main items by label.
  const [navQuery, setNavQuery] = useState('');
  const shownMain = navQuery.trim() ? main.filter((d) => d.label.includes(navQuery.trim())) : main;
  // Reorder helpers: menu items, Alt+Arrow keys and drag and drop all use these.
  const reorderNav = (fromId: string, toId: string) => {
    const ids: string[] = main.map((d) => d.id);
    const from = ids.indexOf(fromId);
    const to = ids.indexOf(toId);
    if (from < 0 || to < 0 || from === to) return;
    ids.splice(from, 1);
    ids.splice(to, 0, fromId);
    setPrefs({ navOrder: ids });
  };
  const moveNav = (id: string, delta: number) => {
    const ids: string[] = main.map((d) => d.id);
    const i = ids.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return;
    reorderNav(id, ids[j]);
  };
  const MenuGlyph = platformGlyph(ds, MenuIcon);
  const mp = useMotionProfile();
  // Windows 11 has its own title setting, off by default. Windows 10 keeps railLabels.
  const prefsNow = usePrefs();
  const railLabels = ds === 'windows-11' ? prefsNow.winRailLabels ?? false : prefsNow.railLabels;
  // Sliding selection indicator (WinUI NavigationView): one bar that moves between the items instead of appearing on each.
  const bodyRef = useRef<HTMLDivElement>(null);
  const [ind, setInd] = useState<{ top: number; height: number } | null>(null);
  const measure = () => {
    const root = bodyRef.current?.closest<HTMLElement>('.win-nav');
    const sel = root?.querySelector<HTMLElement>('.win-nav-items [aria-current="page"], .win-nav-footer [aria-current="page"]');
    if (!root || !sel) return setInd(null);
    const r = root.getBoundingClientRect();
    const b = sel.getBoundingClientRect();
    setInd({ top: b.top - r.top + (b.height - 16) / 2, height: 16 });
  };
  useLayoutEffect(measure, [route.tab, paneOpen]);
  // Keyboard shortcut Ctrl+K: focus the search box on the current page (when it has one).
  useEffect(() => {
    const onK = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        const input = document.querySelector<HTMLInputElement>('.float-search input, input[type="search"]');
        if (input) {
          e.preventDefault();
          input.focus();
          input.select();
        }
      }
    };
    document.addEventListener('keydown', onK);
    return () => document.removeEventListener('keydown', onK);
  }, []);
  // Windows 11 setting: hide the titles under the icons in the closed rail.
  useEffect(() => {
    bodyRef.current?.closest<HTMLElement>('.win-nav')?.classList.toggle('rail-no-labels', !railLabels);
  }, [railLabels]);
  useEffect(() => {
    const root = bodyRef.current?.closest<HTMLElement>('.win-nav');
    if (!root || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const item = (d: Dest) => {
    const Icon = platformGlyph(ds, d.icon);
    return (
      <CtxNavItem
        key={d.id}
        value={d.id}
        navId={d.id}
        canUp={main.findIndex((m) => m.id === d.id) > 0}
        canDown={main.findIndex((m) => m.id === d.id) < main.length - 1}
        onMove={(delta) => moveNav(d.id, delta)}
        onDropOn={(fromId) => reorderNav(fromId, d.id)}
        icon={<Icon aria-hidden {...(route.tab === d.id ? { style: { fill: 'currentColor' } } : {})} />}
        aria-label={a11yLabel(d, badges[d.id])}
        onClick={() => goTab(d.id)}
        entries={() => [
          { id: 'open', label: `باز کردن ${d.label}`, icon: Eye, onSelect: () => goTab(d.id) },
          { id: 'div', kind: 'divider' },
          { id: 'labels', label: railLabels ? 'پنهان‌کردن تایتل در ریل بسته' : 'نمایش تایتل در ریل بسته', icon: Type, onSelect: () => setPrefs(ds === 'windows-11' ? { winRailLabels: !railLabels } : { railLabels: !railLabels }) },
          { id: 'div2', kind: 'divider' },
          { id: 'up', label: 'انتقال به بالا', shortcut: 'Alt+↑', disabled: main.findIndex((m) => m.id === d.id) <= 0, onSelect: () => moveNav(d.id, -1) },
          { id: 'down', label: 'انتقال به پایین', shortcut: 'Alt+↓', disabled: main.findIndex((m) => m.id === d.id) >= main.length - 1, onSelect: () => moveNav(d.id, 1) },
        ]}
      >
        {d.label}
        <DestBadge b={badges[d.id]} />
      </CtxNavItem>
    );
  };
  return (
    <>
      <WinTip label={paneOpen ? 'بستن منوی ناوبری' : 'بازکردن منوی ناوبری'}><button type="button" className="win-nav-item win-nav-toggle" aria-label={paneOpen ? 'بستن منوی ناوبری' : 'بازکردن منوی ناوبری'} title="منوی ناوبری" aria-expanded={paneOpen} onClick={onToggle}>
        <span className="win-nav-icon">
          <MenuGlyph aria-hidden />
        </span>
      </button></WinTip>
      {/* Closed rail: the search box collapses to a square icon button that opens the pane and focuses the box */}
      <button
        type="button"
        className="win-nav-item win-nav-search-btn"
        aria-label="جستجو"
        title="جستجو"
        onClick={() => {
          if (!paneOpen) onToggle();
          window.setTimeout(() => bodyRef.current?.closest<HTMLElement>('.win-nav')?.querySelector<HTMLInputElement>('.win-nav-search input')?.focus(), 260);
        }}
      >
        <span className="win-nav-icon">
          <svg viewBox="0 0 16 16" aria-hidden className="win-nav-search-icon-rail">
            <circle cx="6.8" cy="6.8" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
            <path d="M10.3 10.3 14 14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        </span>
      </button>
      <div className="win-nav-search" role="search">
        <input
          type="search"
          value={navQuery}
          onChange={(e) => setNavQuery(e.target.value)}
          placeholder="جستجو"
          aria-label="جستجو در ناوبری"
        />
        <svg viewBox="0 0 16 16" aria-hidden className="win-nav-search-icon">
          <circle cx="6.8" cy="6.8" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M10.3 10.3 14 14" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </div>
      <div className="win-nav-items">{shownMain.map(item)}</div>
      <div className="win-nav-footer">{footer.map(item)}</div>
      <div ref={bodyRef} className="win-nav-body-marker" aria-hidden />
      {ind && (
        <m.span
          className="win-nav-indicator"
          aria-hidden
          initial={false}
          animate={{ top: ind.top, height: ind.height }}
          transition={mp.spring(520, 44)}
        />
      )}
    </>
  );
}

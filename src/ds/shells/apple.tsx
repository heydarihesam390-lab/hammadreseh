import { useEffect, useState } from 'react';
import { ChevronRight, PanelRight } from '../icons';
import { useRouter, type TabId, type TabRestore } from '../../lib/router';

/** Selection lens spring — the one spring the dock uses (keep in step with --ios-dur-dock). */
import { setPrefs, useStore } from '../../lib/store';
import { useScrolled } from '../../components/ui';
import { destinationsFor, isStaffDock, DestBadge, a11yLabel, useBadges, BrandMark } from '../../components/nav-model';
import { useRole } from '../../lib/role';
import type { TopAppBarProps } from '../../components/shell';
import { Button as GlisseButton, Glass, TabBar } from 'glisse';
import { GLISSE_SPEED, kickGlisseTempo } from '../glisseSpeed';

/**
 * iPhone shell — inspired by iOS 26 "Liquid Glass".
 *
 *  Phone widths: a floating glass tab bar (dock) with the 5 destinations. Scrolling
 *  down (useDockCompact) puts it in a compact state: the SAME container and the SAME
 *  five tabs, shorter and narrower in the same capsule proportion (see iphone.css)
 *  and still bottom-centred above the home indicator. Scrolling up or reaching the
 *  top expands it again. Unlike SwiftUI's tabBarMinimizeBehavior, it never collapses
 *  to the selected tab alone (follow-up 12 requirement).
 *  Each tab keeps its own navigation stack (all screens, with scroll positions):
 *  switching tabs reopens what you left; tapping the selected tab pops it to its root.
 *  The bar is monochrome: selection = lens + heavier label, no accent colour.
 *  Compact height (iPhone landscape) keeps the tab bar, not the sidebar.
 *  Iconography: Icons8 "Apple SF Symbols"-family glyphs via a sprite mask
 *  (see src/styles/ds/iphone-symbols.css and src/ds/ios-symbols.tsx).
 *  >= 600px: an iPadOS-style floating glass sidebar (a 112px text column < 1200px).
 *  The dock is a Glisse TabBar.
 *
 * Glass is used only on the navigation layer that floats above content; content
 * itself stays on opaque grouped surfaces so it remains readable.
 */

export function IosNavigation({ hidden }: { hidden: boolean }) {
  useKeyboardInset();
  return (
    <>
      <IosSidebar />
      <IosTabBar hidden={hidden} />
    </>
  );
}

const TEXT_ENTRY = /^(text|search|email|url|tel|password|number|date|time|datetime-local|month|week)$/;
function isTyping() {
  const a = document.activeElement as HTMLElement | null;
  if (!a) return false;
  if (a.isContentEditable || a.tagName === 'TEXTAREA') return true;
  return a.tagName === 'INPUT' && TEXT_ENTRY.test((a as HTMLInputElement).type || 'text');
}

/**
 * Software keyboard — web approximation (iPhone design language only).
 * iOS Safari ignores the viewport's `interactive-widget`: the keyboard overlays the page and
 * only the *visual* viewport shrinks (and may scroll). Chrome honours `resizes-content` and
 * shrinks the layout viewport instead. Both cases are reduced to two signals on <html>:
 *   --ios-kb   px of the layout viewport hidden under the keyboard (0 in Chrome's case);
 *   data-kb    "open" while a text field has focus and the keyboard takes > 120 px.
 * CSS then lifts sheets and the composer above the keyboard and hides the tab bar and the
 * bottom action bar while typing, as UIKit's keyboard covers them natively.
 */
function useKeyboardInset() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    let base = window.innerHeight;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const typing = isTyping();
        if (!typing) base = window.innerHeight;
        const covered = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
        const open = typing && (covered > 120 || base - window.innerHeight > 120);
        root.style.setProperty('--ios-kb', `${open ? covered : 0}px`);
        if (open) root.dataset.kb = 'open';
        else delete root.dataset.kb;
      });
    };
    vv?.addEventListener('resize', update);
    vv?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    return () => {
      cancelAnimationFrame(raf);
      vv?.removeEventListener('resize', update);
      vv?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', update);
      document.removeEventListener('focusout', update);
      root.style.removeProperty('--ios-kb');
      delete root.dataset.kb;
    };
  }, []);
}

/* Per-tab navigation stacks (iOS), this session: each tab's root history key (for its scroll
   position) and the screens open above the root, in order. */
const tabStacks: Partial<Record<TabId, TabRestore>> = {};

/** Tab selection with iOS semantics: other tab → restore its stack; same tab → pop to root. */
function useIosTabSelect() {
  const { route, direction, goTab } = useRouter();
  useEffect(() => {
    const mem = (tabStacks[route.tab] ??= { stack: [] });
    if (route.root) {
      mem.rootKey = route.key;
      mem.stack = [];
      return;
    }
    const entry = { path: route.path, key: route.key };
    const i = mem.stack.findIndex((e) => e.path === route.path);
    if (i >= 0) mem.stack = [...mem.stack.slice(0, i), entry];
    else if (direction === 'forward' || direction === 'tab') mem.stack = [...mem.stack, entry];
    else mem.stack = [entry];
  }, [route, direction]);
  return (tab: TabId) => {
    if (route.tab === tab) {
      tabStacks[tab] = { rootKey: tabStacks[tab]?.rootKey, stack: [] };
      goTab(tab); // root: scrolls to top; inside the stack: pops back to the tab's root
    } else {
      goTab(tab, tabStacks[tab]);
    }
  };
}

/**
 * Dock state — expanded (icons + labels) at the top of a screen, compact (icons only, narrower,
 * shorter) after scrolling down, expanded again on scrolling up or near the top.
 * One observer, one source of truth: a capture-phase `scroll` listener on the document sees the
 * window's scroll and any nested vertical scroll container's (scroll events don't bubble, but they
 * do pass through capture). Sheets, menus and the dock itself are ignored, and so are small or
 * horizontal scrollers (chip rows); typing (software keyboard) doesn't change the state.
 * The dock is never removed or reduced to one item — see `.ios-tabbar[data-compact]` in iphone.css.
 */
const DOCK_TOP = 40; // px from the top where the dock is always expanded
const DOCK_STEP = 8; // ignore jitter smaller than this
function useDockCompact(resetKey: string) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    setCompact(false);
    const last = new WeakMap<Element, number>();
    const page = document.scrollingElement ?? document.documentElement;
    last.set(page, page.scrollTop);
    // Returning to a tab restores its saved scroll position. That restore is not a user scroll, so for a short
    // settle window after each route change the position only becomes the new baseline and never sets the dock state.
    const settleUntil = performance.now() + DOCK_SETTLE_MS;
    const onScroll = (e: Event) => {
      const t = e.target;
      const el = t === document || t === window ? page : t instanceof Element ? t : null;
      if (!el) return;
      if (el !== page) {
        if (el.closest('.sheet, .menu, [role="dialog"], [role="alertdialog"], .ios-tabbar')) return;
        if (el.clientHeight < window.innerHeight * 0.5 || el.scrollHeight - el.clientHeight < DOCK_TOP) return;
      }
      if (document.documentElement.dataset.kb === 'open') return;
      const y = el.scrollTop;
      if (performance.now() < settleUntil) {
        last.set(el, y);
        return;
      }
      const prev = last.get(el);
      if (prev === undefined) {
        last.set(el, y); // first event from this scroller: record a baseline
        if (y < DOCK_TOP) setCompact(false);
        return;
      }
      if (y < DOCK_TOP) {
        setCompact(false);
        last.set(el, y);
        return;
      }
      if (Math.abs(y - prev) < DOCK_STEP) return;
      setCompact(y > prev);
      last.set(el, y);
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', onScroll, { capture: true });
  }, [resetKey]);
  return compact;
}

/** Window after a route change in which scroll events only set the baseline (saved-position restore). */
const DOCK_SETTLE_MS = 800;

function IosTabBar({ hidden }: { hidden: boolean }) {
  const role = useRole();
  const visibleDests = destinationsFor(role);
  const staff = isStaffDock(role);
  const { route } = useRouter();
  const selectTab = useIosTabSelect();
  const badges = useBadges();
  const routeKey = `${route.tab}/${route.name}`;
  const compactOnScroll = useDockCompact(routeKey);
  // Staff dock stays full size: it is a fixed two-item pill, nothing to collapse.
  const compact = staff ? false : compactOnScroll;
  // Glisse TabBar is laid out with physical left/right, so it is drawn LTR. Its items are reversed so the
  // first destination (خانه) still sits on the right, as in the RTL app. Labels keep Persian text.
  const items = [...visibleDests].reverse().map((d) => {
    const Icon = d.icon;
    return {
      value: d.id,
      // Compact dock: the tab names go and the icons take the space (no label).
      label: compact ? null : d.label,
      icon: (
        <span className="ios-tab-icon">
          <Icon aria-hidden />
          <DestBadge b={badges[d.id]} />
        </span>
      ),
    };
  });
  return (
    <nav className="ios-tabbar" aria-label="ناوبری اصلی" data-hidden={hidden} aria-hidden={hidden} data-compact={compact} data-staff={staff} {...(hidden ? { inert: '' as unknown as boolean } : {})}>
      <div dir="ltr">
        <TabBar items={items} value={route.tab} onValueChange={(id) => { kickGlisseTempo(GLISSE_SPEED.dock); selectTab(id as TabId); }} />
      </div>
    </nav>
  );
}

function IosSidebar() {
  const visibleDests = destinationsFor(useRole());
  const { route } = useRouter();
  const selectTab = useIosTabSelect();
  const badges = useBadges();
  const expanded = useStore((s) => s.prefs.railExpanded);
  return (
    <nav className="ios-sidebar glass" aria-label="ناوبری اصلی" data-expanded={expanded}>
      <div className="ios-sb-head">
        <BrandMark size={30} />
        <span className="ios-sb-title">هم‌مدرسه</span>
        <button
          type="button"
          className="ios-sb-toggle"
          aria-label={expanded ? 'جمع‌کردن نوار کناری' : 'بازکردن نوار کناری'}
          title="نوار کناری"
          aria-expanded={expanded}
          onClick={() => setPrefs({ railExpanded: !expanded })}
        >
          <PanelRight aria-hidden />
        </button>
      </div>
      <div className="ios-sb-items">
        {visibleDests.map((d) => {
          const Icon = d.icon;
          const active = route.tab === d.id;
          return (
            <button
              key={d.id}
              type="button"
              className={`ios-sb-item ${active ? 'sym-fill' : ''}`}
              aria-current={active ? 'page' : undefined}
              aria-label={a11yLabel(d, badges[d.id])}
              title={d.label}
              onClick={() => selectTab(d.id)}
            >
              <span className="ios-sb-icon">
                <Icon aria-hidden />
                <DestBadge b={badges[d.id]} />
              </span>
              <span className="ios-sb-label">{d.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * Navigation bar. Large titles collapse into a centred inline title on scroll;
 * the back button is a round glass control with a chevron (pointing right in RTL),
 * secondary trailing actions share one glass capsule and the primary action (if any)
 * gets its own glass control, so unrelated functions are not grouped together.
 */
export function IosNavBar({ title, subtitle, back, actions, primary, variant = 'small', leading }: TopAppBarProps) {
  const { back: goBack } = useRouter();
  const scrolled = useScrolled(variant === 'medium' ? 44 : 2);
  const showInline = variant === 'small' || scrolled;
  return (
    <>
      <header className={`ios-navbar ${scrolled ? 'scrolled' : ''}`}>
        <div className="ios-navbar-row">
          <div className="ios-nav-side">
            {back && (
              <GlisseButton type="button" className="ios-glass-btn top-bar-back" size="lg" aria-label="بازگشت" title="بازگشت" onClick={goBack} icon={<ChevronRight aria-hidden />} />
            )}
            {leading}
          </div>
          <h1 className="ios-nav-title" data-show={showInline} aria-hidden={!showInline}>
            {title}
          </h1>
          <div className="ios-nav-side end">
            {actions && <Glass className="ios-glass-group top-bar-actions">{actions}</Glass>}
            {primary && <Glass className="ios-glass-group ios-glass-primary top-bar-actions">{primary}</Glass>}
          </div>
        </div>
      </header>
      {variant === 'medium' && (
        <div className="large-title ios-large-title">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      )}
    </>
  );
}

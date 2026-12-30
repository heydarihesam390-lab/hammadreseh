import type { ReactNode } from 'react';
import { ArrowRight, Menu as MenuIcon, PanelRightClose } from '../ds/icons';
import { IconButton, useScrolled, platformGlyph } from './ui';
import { useRouter } from '../lib/router';
import { setPrefs, useStore } from '../lib/store';
import { useDsMeta, useDesignSystem } from '../ds';
import { DESTINATIONS, destinationsFor, DestBadge, a11yLabel, useBadges, BrandMark } from './nav-model';
import { useRole } from '../lib/role';
import { IosNavBar, IosNavigation } from '../ds/shells/apple';
import { WinNavigation, WinPageHeader } from '../ds/shells/windows';

export { DESTINATIONS, BrandMark };

/**
 * Shell entry points. Screens only ever use <TopAppBar> and App only uses
 * <AppNavigation>; which structural implementation renders is decided here,
 * in one place, from the active design-system family.
 */

export interface TopAppBarProps {
  title: string;
  subtitle?: ReactNode;
  back?: boolean;
  actions?: ReactNode;
  /** iPhone only: the screen's primary action, shown as its own glass control after the
   *  `actions` group (Adopting Liquid Glass: group toolbar items by function). Other design
   *  languages ignore it — they render the same action as a floating action button. */
  primary?: ReactNode;
  variant?: 'small' | 'medium';
  leading?: ReactNode;
}

export function TopAppBar(props: TopAppBarProps) {
  const { family } = useDsMeta();
  if (family === 'apple') return <IosNavBar {...props} />;
  if (family === 'windows') return <WinPageHeader {...props} />;
  return <MaterialTopAppBar {...props} />;
}

export function AppNavigation({ navHidden }: { navHidden: boolean }) {
  const { family } = useDsMeta();
  if (family === 'apple') return <IosNavigation hidden={navHidden} />;
  if (family === 'windows') return <WinNavigation />;
  return (
    <>
      <NavigationRail />
      <NavigationBar hidden={navHidden} />
    </>
  );
}

/* ====================== Material 3 (Android) ====================== */

function MaterialTopAppBar({ title, subtitle, back, actions, variant = 'small', leading }: TopAppBarProps) {
  const { back: goBack } = useRouter();
  const scrolled = useScrolled(variant === 'medium' ? 48 : 4);
  return (
    <>
      <header className={`top-bar ${scrolled ? 'scrolled' : ''}`}>
        <div className="top-bar-row">
          {back && <IconButton icon={ArrowRight} label="بازگشت" onClick={goBack} className="top-bar-back" glass />}
          {leading}
          <h1 className={`top-bar-title ${variant === 'medium' ? 'collapsible' : ''}`} aria-hidden={variant === 'medium' && !scrolled}>
            {title}
          </h1>
          {actions && <div className="top-bar-actions">{actions}</div>}
        </div>
      </header>
      {variant === 'medium' && (
        <div className="large-title">
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      )}
    </>
  );
}

export function NavigationBar({ hidden }: { hidden: boolean }) {
  const ds = useDesignSystem();
  const { route, goTab } = useRouter();
  const badges = useBadges();
  const dests = destinationsFor(useRole());
  return (
    <nav className="nav-bar" aria-label="ناوبری اصلی" data-hidden={hidden} aria-hidden={hidden}>
      {dests.map((d) => {
        const Icon = platformGlyph(ds, d.icon);
        const active = route.tab === d.id;
        return (
          <button
            key={d.id}
            type="button"
            className="nav-item"
            aria-current={active ? 'page' : undefined}
            aria-label={a11yLabel(d, badges[d.id])}
            tabIndex={hidden ? -1 : 0}
            onClick={() => goTab(d.id)}
          >
            <span className="nav-indicator ripple">
              <Icon aria-hidden strokeWidth={active ? 2.3 : 1.8} />
              <DestBadge b={badges[d.id]} />
            </span>
            <span className="nav-label">{d.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export function NavigationRail() {
  const ds = useDesignSystem();
  const dests = destinationsFor(useRole());
  const { route, goTab } = useRouter();
  const badges = useBadges();
  const expanded = useStore((s) => s.prefs.railExpanded);
  return (
    <nav className="nav-rail" aria-label="ناوبری اصلی">
      <div className="rail-top">
        <IconButton
          className="rail-menu"
          icon={expanded ? PanelRightClose : MenuIcon}
          label={expanded ? 'جمع‌کردن منو' : 'بازکردن منو'}
          aria-expanded={expanded}
          onClick={() => setPrefs({ railExpanded: !expanded })}
        />
        <div className="rail-brand">
          <BrandMark size={44} />
          <span className="rail-brand-name">هم‌مدرسه</span>
        </div>
      </div>
      <div className="rail-items">
        {dests.map((d) => {
          const Icon = platformGlyph(ds, d.icon);
          const active = route.tab === d.id;
          return (
            <button
              key={d.id}
              type="button"
              className="rail-item"
              aria-current={active ? 'page' : undefined}
              aria-label={a11yLabel(d, badges[d.id])}
              onClick={() => goTab(d.id)}
            >
              <span className="nav-indicator ripple">
                <Icon aria-hidden strokeWidth={active ? 2.3 : 1.8} />
                <DestBadge b={badges[d.id]} />
              </span>
              <span className="nav-label">{d.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

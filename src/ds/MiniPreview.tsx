import type { DesignSystem } from './registry';

/**
 * Miniature, decorative rendering of the app shell in each design language.
 * Self-contained styling (chooser.css, keyed on data-mp) so it never depends on
 * — or leaks into — the currently active design system.
 */
export function MiniPreview({ ds }: { ds: DesignSystem }) {
  const desktop = ds === 'windows-11' || ds === 'windows-10';
  if (desktop) {
    return (
      <span className="mp mp-desk" data-mp={ds} aria-hidden>
        <span className="mp-titlebar">
          <span className="mp-logo" />
          <span className="mp-line" style={{ width: '22%' }} />
        </span>
        <span className="mp-body">
          <span className="mp-pane">
            {ds === 'windows-10' && <span className="mp-ham" />}
            <span className="mp-nav on" />
            <span className="mp-nav" />
            <span className="mp-nav" />
            <span className="mp-nav" />
            <span className="mp-nav foot" />
          </span>
          <span className="mp-main">
            <span className="mp-h1" />
            <span className="mp-cards">
              <span className="mp-card accent" />
              <span className="mp-card" />
              <span className="mp-card" />
            </span>
            <span className="mp-row" />
            <span className="mp-row" />
            <span className="mp-row short" />
          </span>
        </span>
      </span>
    );
  }
  return (
    <span className="mp mp-phone" data-mp={ds} aria-hidden>
      <span className="mp-screen">
        {ds === 'android' ? (
          <>
            <span className="mp-appbar">
              <span className="mp-cookie" />
              <span className="mp-line" style={{ width: '34%' }} />
            </span>
            <span className="mp-hero" />
            <span className="mp-chips">
              <span />
              <span className="on" />
              <span />
            </span>
            <span className="mp-tiles">
              <span />
              <span />
            </span>
          </>
        ) : (
          <>
            <span className="mp-large" />
            <span className="mp-group">
              <span />
              <span />
              <span />
            </span>
            <span className="mp-group">
              <span />
              <span />
            </span>
          </>
        )}
        <span className="mp-navbar">
          <span className="on" />
          <span />
          <span />
          <span />
          <span />
        </span>
      </span>
    </span>
  );
}

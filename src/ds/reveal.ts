/**
 * Windows 10 "Reveal" highlight: a soft light that follows the mouse over
 * interactive surfaces. One delegated, rAF-throttled listener; it only writes
 * two CSS variables and a class, and does nothing for touch/pen or other skins.
 */
const TARGETS = '.ripple, .btn, .list-item, .win-nav-item, .chip, .icon-btn';

export function installReveal() {
  let raf = 0;
  let lit: HTMLElement | null = null;
  let last: PointerEvent | null = null;

  const clear = () => {
    lit?.classList.remove('reveal-on');
    lit = null;
  };

  const frame = () => {
    raf = 0;
    const e = last;
    if (!e) return;
    if (document.documentElement.dataset.ds !== 'windows-10' || e.pointerType !== 'mouse') return clear();
    const el = (e.target as Element | null)?.closest?.(TARGETS) as HTMLElement | null;
    if (el !== lit) {
      clear();
      lit = el;
      lit?.classList.add('reveal-on');
    }
    if (lit) {
      const r = lit.getBoundingClientRect();
      lit.style.setProperty('--rx', `${e.clientX - r.left}px`);
      lit.style.setProperty('--ry', `${e.clientY - r.top}px`);
    }
  };

  document.addEventListener(
    'pointermove',
    (e) => {
      last = e;
      if (!raf) raf = requestAnimationFrame(frame);
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', clear);
}

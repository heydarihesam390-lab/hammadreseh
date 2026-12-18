/**
 * Android-style touch ripple via a single delegated listener.
 * Any element with the `.ripple` class gets a ripple emanating from the touch point.
 * On touch input the ripple is delayed slightly so that starting a scroll
 * does not flash press feedback (mirrors Android's tap timeout).
 */
export function installRipple() {
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    // Ink ripples are a Material signature; other design languages use their own pressed states (CSS).
    if (document.documentElement.dataset.ds !== 'android') return;
    const el = (e.target as Element | null)?.closest?.('.ripple') as HTMLElement | null;
    if (!el || el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return;
    const rect = el.getBoundingClientRect();
    const size = Math.hypot(Math.max(e.clientX - rect.left, rect.right - e.clientX), Math.max(e.clientY - rect.top, rect.bottom - e.clientY)) * 2;
    const wave = document.createElement('span');
    wave.className = 'ripple-wave';
    wave.style.width = wave.style.height = `${size}px`;
    wave.style.left = `${e.clientX - rect.left - size / 2}px`;
    wave.style.top = `${e.clientY - rect.top - size / 2}px`;

    let shown = false;
    let released = false;
    const show = () => {
      if (shown || !el.isConnected) return;
      shown = true;
      el.appendChild(wave);
      // Safety net: a wave is always removed, even if the pointer-up never reaches this listener.
      window.setTimeout(() => wave.remove(), 1500);
      if (released) fade();
    };
    const fade = () => {
      if (!shown) return;
      const elapsed = performance.now() - start;
      window.setTimeout(() => {
        wave.classList.add('out');
        window.setTimeout(() => wave.remove(), 320);
      }, Math.max(0, 180 - elapsed));
    };
    const start = performance.now();
    const timer = e.pointerType === 'touch' ? window.setTimeout(show, 60) : (show(), 0);

    const up = () => {
      released = true;
      if (!shown) show();
      fade();
      cleanup();
    };
    const cancel = () => {
      window.clearTimeout(timer);
      if (shown) {
        wave.classList.add('out');
        window.setTimeout(() => wave.remove(), 320);
      }
      cleanup();
    };
    const cleanup = () => {
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      el.removeEventListener('pointerleave', cancel);
    };
    window.addEventListener('pointerup', up, { once: true });
    window.addEventListener('pointercancel', cancel, { once: true });
    el.addEventListener('pointerleave', cancel, { once: true });
  };
  document.addEventListener('pointerdown', onDown, { passive: true });
  return () => document.removeEventListener('pointerdown', onDown);
}

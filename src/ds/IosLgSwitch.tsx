import { createElement, useEffect, useRef } from 'react';
import { haptic } from '../lib/store';

/**
 * iPhone toggle: the vendored `<lg-switch>` (Liquid Glass web component). It wraps a real checkbox with
 * role="switch", so keyboard (Space), focus and screen-reader behaviour come from the native input.
 * The host element receives the change and click events, so no React prop goes into the custom element.
 */
export function IosLgSwitch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  const host = useRef<HTMLElement | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const onInputChange = (e: Event) => {
      const t = e.target as HTMLInputElement | null;
      if (!t || t.type !== 'checkbox') return;
      haptic(6);
      onChangeRef.current(t.checked);
    };
    // Same as the original button: a tap on the switch must not reach the row behind it.
    const stop = (e: Event) => e.stopPropagation();
    el.addEventListener('change', onInputChange);
    el.addEventListener('click', stop);
    return () => {
      el.removeEventListener('change', onInputChange);
      el.removeEventListener('click', stop);
    };
  }, []);

  return createElement('lg-switch', {
    ref: host,
    id,
    checked: checked ? '' : undefined,
    'aria-label': label,
    class: 'ios-lg-switch',
  });
}

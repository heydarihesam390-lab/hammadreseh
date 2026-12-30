import { Glass } from 'glisse';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check } from './icons';
import { ALL_DS, DS_META, chooseDesignSystem, deviceChooser, useDesignSystem, type DesignSystem } from '.';
import { detectPlatform, type Detection } from './detect';
import { MiniPreview } from './MiniPreview';
import { useStore } from '../lib/store';
import { IosBtn } from '../components/ui';

/**
 * Settings control for the design language. Switching is instant and in place
 * (no reload, same page, same data). Detection only informs — it never overrides.
 */
export function DesignSystemPicker() {
  const current = useDesignSystem();
  const ios = current === 'iphone';
  // Once a phone design is chosen, only phone designs are offered; the desktop design is not shown.
  const visibleDs = DS_META[current].device === 'mobile' ? ALL_DS.filter((id) => DS_META[id].device === 'mobile') : ALL_DS;
  const chosen = useStore((s) => s.prefs.designSystem);
  const [det, setDet] = useState<Detection | null>(null);
  const groupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    detectPlatform().then((d) => alive && setDet(d));
    return () => {
      alive = false;
    };
  }, []);

  const pick = (ds: DesignSystem) => {
    if (ds !== chosen) chooseDesignSystem(ds);
  };

  const onKey = (e: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const i = visibleDs.indexOf(current);
    let next: number;
    if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = visibleDs.length - 1;
    else {
      // RTL: the visual "forward" direction is ArrowLeft.
      const fwd = e.key === 'ArrowLeft' || e.key === 'ArrowDown';
      next = (i + (fwd ? 1 : visibleDs.length - 1)) % visibleDs.length;
    }
    const ds = visibleDs[next];
    pick(ds);
    requestAnimationFrame(() => groupRef.current?.querySelector<HTMLElement>(`[data-ds-option="${ds}"]`)?.focus());
  };

  const mismatch = det && det.suggestion && det.confidence !== 'low' && det.suggestion !== current;

  return (
    <div className="ds-picker">
      <div ref={groupRef} className="ds-picker-grid" role="radiogroup" aria-label="سبک ظاهری" onKeyDown={onKey}>
        {visibleDs.map((id) => {
          const meta = DS_META[id];
          const on = id === current;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-ds-option={id}
              className="ds-option"
              onClick={() => pick(id)}
            >
              {ios ? <Glass interactive className="ios-card-glass ds-option-glass">
              <span className="ds-option-preview">
                <MiniPreview ds={id} />
              </span>
              <span className="ds-option-text">
                <span className="ds-option-title">
                  <bdi>{meta.label}</bdi>
                </span>
                <span className="ds-option-sub">{meta.device === 'desktop' ? 'کامپیوتر و لپ‌تاپ' : 'گوشی موبایل'}</span>
              </span>
              <span className="ds-option-radio" aria-hidden>{on && DS_META[id].family === 'apple' && <Check className="ds-option-check" />}</span>
              </Glass> : (
                <>
                <span className="ds-option-preview">
                    <MiniPreview ds={id} />
                  </span>
                  <span className="ds-option-text">
                    <span className="ds-option-title">
                      <bdi>{meta.label}</bdi>
                    </span>
                    <span className="ds-option-sub">{meta.device === 'desktop' ? 'کامپیوتر و لپ‌تاپ' : 'گوشی موبایل'}</span>
                  </span>
                  <span className="ds-option-radio" aria-hidden>{on && DS_META[id].family === 'apple' && <Check className="ds-option-check" />}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
      <p className="ds-picker-note" role="status">
        {det ? det.note : 'در حال بررسی دستگاه…'}
        {mismatch && det?.suggestion && (
          <>
            {' '}سبک فعلی با این دستگاه فرق دارد؛ مشکلی نیست و همه‌چیز کار می‌کند.
          </>
        )}
      </p>
      <IosBtn type="button" className="btn btn-filled ripple ds-picker-reopen" onClick={() => deviceChooser.open()}>
        نمایش دوبارهٔ صفحهٔ انتخاب دستگاه
      </IosBtn>
    </div>
  );
}

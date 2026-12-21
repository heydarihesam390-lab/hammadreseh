import { Glass } from 'glisse';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { ArrowRight, Check, Laptop, Smartphone, X } from './icons';
import { BrandMark } from '../components/nav-model';
import { pushOverlay, releaseOverlay } from '../lib/overlay';
import { useStore } from '../lib/store';
import { detectPlatform, type Detection } from './detect';
import { DS_BY_DEVICE, DS_META, chooseDesignSystem, deviceChooser, useDesignSystem, type DesignSystem, type DeviceKind } from './index';
import { MiniPreview } from './MiniPreview';
import { WinTip } from '../components/ui';

/**
 * Device & design-language chooser.
 * Step 1: device type. Step 2: operating system, with live miniature previews.
 * Detection only pre-selects; nothing is applied until the user confirms.
 */
export function DeviceChooser({ firstRun = false }: { firstRun?: boolean }) {
  const current = useStore((s) => s.prefs.designSystem);
  const savedDevice = useStore((s) => s.prefs.deviceKind);
  const [det, setDet] = useState<Detection | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [device, setDevice] = useState<DeviceKind | null>(savedDevice);
  const [pick, setPick] = useState<DesignSystem | null>(current);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    detectPlatform().then((d) => alive && setDet(d));
    return () => {
      alive = false;
    };
  }, []);

  // When reopened over the app: Back/Escape closes it, focus returns afterwards.
  useEffect(() => {
    if (firstRun) return;
    const prev = document.activeElement as HTMLElement | null;
    const id = pushOverlay(() => deviceChooser.close());
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && deviceChooser.close();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('scroll-locked');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('scroll-locked');
      releaseOverlay(id);
      prev?.focus?.({ preventScroll: true });
    };
  }, [firstRun]);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const goDevice = (d: DeviceKind) => {
    setDevice(d);
    const options = DS_BY_DEVICE[d];
    if (!pick || !options.includes(pick)) {
      setPick(det && options.includes(det.suggestion) ? det.suggestion : options[0]);
    }
    setStep(2);
  };

  const confirm = () => {
    if (!pick || !device) return;
    chooseDesignSystem(pick, device);
    if (!firstRun) deviceChooser.close();
  };

  const options = device ? DS_BY_DEVICE[device] : [];
  const onRadioKey = (e: KeyboardEvent) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || !pick) return;
    e.preventDefault();
    const i = options.indexOf(pick);
    // RTL: ArrowLeft moves forward.
    const fwd = e.key === 'ArrowLeft' || e.key === 'ArrowDown';
    const next = options[(i + (fwd ? 1 : options.length - 1)) % options.length];
    setPick(next);
    rootRef.current?.querySelector<HTMLElement>(`[data-ds-option="${next}"]`)?.focus();
  };

  const dir = step === 2 ? 1 : -1;

  return (
    <div ref={rootRef} className={`chooser ${firstRun ? 'first-run' : 'overlay'}`} role={firstRun ? 'main' : 'dialog'} aria-modal={firstRun ? undefined : true} aria-labelledby="chooser-title">
      <div className="chooser-inner">
        <header className="chooser-head">
          {step === 2 ? (
            <WinTip label={'بازگشت به انتخاب دستگاه'}><button type="button" className="chooser-icon-btn" onClick={() => setStep(1)} aria-label="بازگشت به انتخاب دستگاه" title="بازگشت">
              <ArrowRight aria-hidden />
            </button></WinTip>
          ) : (
            <span className="chooser-icon-spacer" />
          )}
          <div className="chooser-brand">
            <BrandMark size={32} />
            <span>هم‌مدرسه</span>
          </div>
          {!firstRun ? (
            <WinTip label={'بستن'}><button type="button" className="chooser-icon-btn" onClick={() => deviceChooser.close()} aria-label="بستن" title="بستن">
              <X aria-hidden />
            </button></WinTip>
          ) : (
            <span className="chooser-icon-spacer" />
          )}
        </header>

        <ol className="chooser-steps" aria-label="مراحل">
          <li data-on={step === 1} aria-current={step === 1 ? 'step' : undefined}>
            <span className="num">۱</span> دستگاه
          </li>
          <li data-on={step === 2} aria-current={step === 2 ? 'step' : undefined}>
            <span className="num">۲</span> سیستم‌عامل
          </li>
        </ol>

        <AnimatePresence mode="wait" initial={false} custom={dir}>
          {step === 1 ? (
            <m.section
              key="s1"
              className="chooser-step"
              custom={dir}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0, transition: { duration: 0.28, ease: [0.05, 0.7, 0.1, 1] } }}
              exit={{ opacity: 0, x: 24, transition: { duration: 0.12 } }}
            >
              <h1 id="chooser-title" ref={headingRef} tabIndex={-1} className="chooser-title">
                با چه دستگاهی وارد هم‌مدرسه می‌شوید؟
              </h1>
              <p className="chooser-lead">ظاهر و رفتار برنامه با دستگاه شما هماهنگ می‌شود. همهٔ امکانات و داده‌ها در هر حالت یکسان‌اند.</p>
              <div className="device-grid">
                <DeviceCard kind="desktop" icon={<Laptop aria-hidden />} title="کامپیوتر و لپ‌تاپ" sub="Windows 11 یا Windows 10" suggested={det?.device === 'desktop'} selected={device === 'desktop'} onClick={() => goDevice('desktop')} />
                <DeviceCard kind="mobile" icon={<Smartphone aria-hidden />} title="گوشی موبایل" sub="Android یا iPhone" suggested={det?.device === 'mobile'} selected={device === 'mobile'} onClick={() => goDevice('mobile')} />
              </div>
              {det && (
                <p className="chooser-note" role="status">
                  {det.note}
                </p>
              )}
            </m.section>
          ) : (
            <m.section
              key="s2"
              className="chooser-step"
              custom={dir}
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0, transition: { duration: 0.28, ease: [0.05, 0.7, 0.1, 1] } }}
              exit={{ opacity: 0, x: -24, transition: { duration: 0.12 } }}
            >
              <h1 id="chooser-title" ref={headingRef} tabIndex={-1} className="chooser-title">
                {device === 'desktop' ? 'کدام نسخهٔ Windows؟' : 'گوشی شما Android است یا iPhone؟'}
              </h1>
              <p className="chooser-lead">پیش‌نمایش هر گزینه را ببینید؛ بعداً هم از «حساب کاربری › سبک ظاهری» قابل تغییر است.</p>
              <div className="os-grid" role="radiogroup" aria-label="سیستم‌عامل" onKeyDown={onRadioKey} data-device={device}>
                {options.map((id) => {
                  const meta = DS_META[id];
                  const on = pick === id;
                  const suggested = det?.suggestion === id && det.confidence !== 'low';
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      tabIndex={on ? 0 : -1}
                      data-ds-option={id}
                      className="os-card"
                      onClick={() => setPick(id)}
                      onDoubleClick={confirm}
                      aria-describedby={`os-${id}-blurb`}
                    >
                      <MiniPreview ds={id} />
                      <span className="os-card-text">
                        <span className="os-card-title">
                          <bdi>{meta.label}</bdi>
                          {suggested && <span className="chooser-tag">پیشنهاد</span>}
                          <span className="os-radio" aria-hidden>
                            {on && <Check />}
                          </span>
                        </span>
                        <span className="os-card-lang">{meta.language}</span>
                        <span className="os-card-blurb" id={`os-${id}-blurb`}>
                          {meta.blurb}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {det && device === det.device && (
                <p className="chooser-note" role="status">
                  {det.note}
                </p>
              )}
              <div className="chooser-actions">
                <button type="button" className="chooser-primary" onClick={confirm} disabled={!pick}>
                  {pick ? `ورود با ${DS_META[pick].label}` : 'یک گزینه را انتخاب کنید'}
                </button>
              </div>
            </m.section>
          )}
        </AnimatePresence>
        <p className="chooser-foot">این انتخاب فقط در همین مرورگر ذخیره می‌شود و روی داده‌های شما اثری ندارد.</p>
      </div>
    </div>
  );
}

function DeviceCard({ kind, icon, title, sub, suggested, selected, onClick }: { kind: DeviceKind; icon: React.ReactNode; title: string; sub: string; suggested: boolean; selected: boolean; onClick: () => void }) {
  const ios = useDesignSystem() === 'iphone';
  return (
    <button type="button" className="device-card" data-kind={kind} data-selected={selected} onClick={onClick} aria-label={`${title}${suggested ? '، پیشنهاد بر اساس دستگاه شما' : ''}`}>
      {ios ? (
        <Glass className="ios-card-glass">
          <span className="device-icon">{icon}</span>
          <span className="device-text">
            <span className="device-title">
              {title}
              {suggested && <span className="chooser-tag">پیشنهاد</span>}
            </span>
            <span className="device-sub">{sub}</span>
          </span>
        </Glass>
      ) : (
        <>
          <span className="device-icon">{icon}</span>
          <span className="device-text">
            <span className="device-title">
              {title}
              {suggested && <span className="chooser-tag">پیشنهاد</span>}
            </span>
            <span className="device-sub">{sub}</span>
          </span>
        </>
      )}
    </button>
  );
}

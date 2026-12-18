import { setPrefs, useStore } from '../lib/store';
import { fa } from '../lib/format';
import { Switch } from '../components/ui';
import { IosRange } from './IosRange';

/**
 * iPhone only — "Liquid Glass" Clear ↔ Tinted control, modelled on the iOS 26.1
 * Settings › Display & Brightness › Liquid Glass slider.
 * A native <input type="range"> (keyboard, screen reader and RTL behaviour come
 * from the platform). The value is stored in prefs.glassTint (0–1) and written to
 * the --glass-amt CSS variable (App.tsx + the pre-paint script in index.html);
 * iphone.css maps it to the opacity of the navigation and overlay materials.
 * Blur stays constant. This is a CSS approximation, not Apple's Liquid Glass.
 */
export function GlassTintSlider() {
  const v = useStore((s) => s.prefs.glassTint);
  const lgPref = useStore((s) => s.prefs.liquidGlass);
  const lg = lgPref ?? true;
  const text = v <= 0.02 ? 'شفاف' : v >= 0.98 ? 'رنگی' : `${fa(Math.round(v * 100))}٪ رنگی`;
  return (
    <>
      <h2 className="settings-title" id="glass-title">شیشهٔ مایع</h2>
      <div className="list-group">
        <div className="list-item ios-glass-amount">
          <span className="ios-range-end" aria-hidden>شفاف</span>
          <span className="ios-range-wrap" style={{ ['--v' as string]: v }}>
            <IosRange
              className="ios-range"
              min={0}
              max={1}
              step={0.05}
              value={v}
              labelledBy="glass-title"
              describedBy="glass-note"
              valueText={text}
              onValue={(n) => setPrefs({ glassTint: n })}
            >
              <span className="ios-range-ticks" aria-hidden>
                <i style={{ ['--t' as string]: 0 }} />
                <i style={{ ['--t' as string]: 0.5 }} />
                <i style={{ ['--t' as string]: 1 }} />
              </span>
            </IosRange>
          </span>
          <span className="ios-range-end" aria-hidden>رنگی</span>
        </div>
      </div>
      <p className="settings-note t-body-s" id="glass-note">
        حالت شفاف، شیشه را شفاف‌تر می‌کند و حالت رنگی کدری را بیشتر می‌کند تا محتوا و کنترل‌ها کنتراست بیشتری داشته باشند.
      </p>
      <div className="list-group">
        <div className="list-item toggle-row" onClick={() => setPrefs({ liquidGlass: !lg })}>
          <span className="li-text">
            <span className="li-headline" id="lgl-title">شکست نور در نوار پایین</span>
            <span className="li-supporting">جلوهٔ شیشه با WebGL (کتابخانهٔ liquidGL)؛ اگر مرورگر پشتیبانی نکند، همان شیشهٔ ساده می‌ماند.</span>
          </span>
          <Switch checked={lg} onChange={(c) => setPrefs({ liquidGlass: c })} label="شکست نور در نوار پایین" />
        </div>
      </div>
    </>
  );
}

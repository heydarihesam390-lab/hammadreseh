import type { DesignSystem, DeviceKind } from './registry';

/**
 * Best-effort platform detection used ONLY to pre-select a suggestion on the
 * device chooser. The user always makes the final choice.
 *
 * Signals, strongest first:
 *  1. User-Agent Client Hints (`navigator.userAgentData`, Chromium): platform,
 *     mobile flag and — via a high-entropy request — `platformVersion`, which is
 *     the only reliable way a page can tell Windows 11 (major ≥ 13) from 10.
 *  2. Engine feature tests: `-webkit-touch-callout` is only supported by
 *     WebKit on iOS/iPadOS; iPadOS reports a Mac platform but has touch points.
 *  3. Input & screen capabilities: coarse pointer, no hover, small screen.
 *  4. The legacy User-Agent string — used only as a tie-breaker, never alone
 *     to claim high confidence.
 *
 * OS, browser, window size and device form factor are kept separate:
 * a narrow desktop window is still a desktop, and a touch laptop is still Windows.
 */

export type DetectedOs = 'windows' | 'android' | 'ios' | 'ipados' | 'macos' | 'linux' | 'chromeos' | 'unknown';

export interface Detection {
  os: DetectedOs;
  device: DeviceKind;
  /** Only known when Client Hints expose the platform version. */
  windowsVersion?: 10 | 11;
  suggestion: DesignSystem;
  confidence: 'high' | 'medium' | 'low';
  /** Persian, user-facing explanation of what we could and could not tell. */
  note: string;
}

interface UAData {
  platform?: string;
  mobile?: boolean;
  getHighEntropyValues?: (hints: string[]) => Promise<{ platform?: string; platformVersion?: string; mobile?: boolean }>;
}

const mq = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;

function osFromString(s: string): DetectedOs {
  const v = s.toLowerCase();
  if (v.includes('android')) return 'android';
  if (v.includes('iphone') || v.includes('ipod')) return 'ios';
  if (v.includes('ipad')) return 'ipados';
  if (v.includes('win')) return 'windows';
  if (v.includes('cros') || v.includes('chrome os') || v.includes('chromeos')) return 'chromeos';
  if (v.includes('mac')) return 'macos';
  if (v.includes('linux') || v.includes('x11')) return 'linux';
  return 'unknown';
}

export async function detectPlatform(): Promise<Detection> {
  const nav = navigator as Navigator & { userAgentData?: UAData };
  const ua = nav.userAgent || '';
  const uad = nav.userAgentData;
  const touchPoints = nav.maxTouchPoints || 0;
  const coarse = mq('(pointer: coarse)');
  const noHover = mq('(hover: none)');
  const shortSide = Math.min(screen.width || innerWidth, screen.height || innerHeight);
  const iosWebKit = typeof CSS !== 'undefined' && CSS.supports?.('-webkit-touch-callout', 'none');

  let os: DetectedOs = 'unknown';
  let strong = false;
  let windowsVersion: 10 | 11 | undefined;
  let mobileHint: boolean | undefined;

  // 1. Client Hints
  if (uad?.platform) {
    os = osFromString(uad.platform);
    mobileHint = uad.mobile;
    strong = os !== 'unknown';
    if (os === 'windows' && uad.getHighEntropyValues) {
      try {
        const hi = await uad.getHighEntropyValues(['platformVersion']);
        const major = parseInt((hi.platformVersion || '').split('.')[0] || '', 10);
        if (!Number.isNaN(major)) windowsVersion = major >= 13 ? 11 : major >= 1 ? 10 : undefined;
      } catch {
        /* permission policy may block high-entropy hints */
      }
    }
  }

  // 2. Feature tests (WebKit on iOS / iPadOS)
  if (os === 'unknown' || os === 'macos') {
    const platform = (nav.platform || '').toLowerCase();
    if (iosWebKit && (platform.startsWith('iphone') || platform.startsWith('ipod'))) {
      os = 'ios';
      strong = true;
    } else if (iosWebKit && (platform.startsWith('ipad') || (platform === 'macintel' && touchPoints > 1))) {
      os = 'ipados';
      strong = true;
    } else if (iosWebKit) {
      os = shortSide < 600 ? 'ios' : 'ipados';
      strong = true;
    }
  }

  // 4. Legacy UA string as a tie-breaker
  if (os === 'unknown') os = osFromString(ua);

  // 3. Form factor from capabilities, not from window width alone
  let device: DeviceKind;
  if (os === 'windows' || os === 'macos' || os === 'linux' || os === 'chromeos') device = 'desktop';
  else if (os === 'android' || os === 'ios' || os === 'ipados') device = 'mobile';
  else device = mobileHint ?? (coarse && noHover && shortSide < 900) ? 'mobile' : 'desktop';

  let suggestion: DesignSystem;
  let note: string;
  let confidence: Detection['confidence'] = strong ? 'high' : os === 'unknown' ? 'low' : 'medium';

  switch (os) {
    case 'windows':
      suggestion = 'windows-11'; // Windows 10 is hidden (HIDDEN_DS); its code stays in place
      if (windowsVersion) note = `به نظر می‌رسد از Windows ${windowsVersion === 11 ? '۱۱' : '۱۰'} استفاده می‌کنید.`;
      else {
        note = 'سیستم شما Windows است، اما این مرورگر نسخهٔ آن را اعلام نمی‌کند؛ نسخه را خودتان انتخاب کنید.';
        confidence = 'medium';
      }
      break;
    case 'android':
      suggestion = 'android';
      note = 'به نظر می‌رسد از یک دستگاه Android استفاده می‌کنید.';
      break;
    case 'ios':
      suggestion = 'iphone';
      note = 'به نظر می‌رسد از iPhone استفاده می‌کنید.';
      break;
    case 'ipados':
      suggestion = 'iphone';
      note = 'به نظر می‌رسد از iPad استفاده می‌کنید؛ نزدیک‌ترین سبک، iPhone است.';
      break;
    case 'macos':
    case 'linux':
    case 'chromeos':
      suggestion = 'windows-11';
      note = 'سیستم‌عامل شما در فهرست نیست؛ هر سبکی را که دوست دارید انتخاب کنید.';
      confidence = 'low';
      break;
    default:
      suggestion = device === 'mobile' ? 'android' : 'windows-11';
      note = 'نوع دستگاه به‌طور قطعی مشخص نشد؛ لطفاً خودتان انتخاب کنید.';
      confidence = 'low';
  }

  return { os, device, windowsVersion, suggestion, confidence, note };
}

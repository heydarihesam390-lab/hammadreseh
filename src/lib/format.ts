const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Convert Latin digits inside any string/number to Persian digits. */
export function fa(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => FA_DIGITS[+d]);
}

/** Format a number with Persian digits and the Persian decimal separator (٫). */
export function faNum(n: number, decimals = 0): string {
  const fixed = decimals > 0 ? n.toFixed(decimals).replace(/\.?0+$/, '') : Math.round(n).toString();
  return fa(fixed.replace('.', '٫'));
}

export function faPercent(n: number): string {
  return `${faNum(n)}٪`;
}

/** "09:45" → "۹:۴۵" (drops leading zero of hour, as is common in Persian UI). */
export function faTime(hhmm: string): string {
  const [h, m] = hhmm.split(':');
  return fa(`${Number(h)}:${m}`);
}

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function hhmmOf(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function faDuration(mins: number): string {
  if (mins < 60) return `${fa(mins)} دقیقه`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${fa(h)} ساعت و ${fa(m)} دقیقه` : `${fa(h)} ساعت`;
}

/* ---------------- Dates (Solar Hijri via Intl) ---------------- */

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(opts: Intl.DateTimeFormatOptions, latn = false) {
  const key = JSON.stringify(opts) + latn;
  let f = fmtCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(latn ? 'fa-IR-u-ca-persian-nu-latn' : 'fa-IR-u-ca-persian', opts);
    fmtCache.set(key, f);
  }
  return f;
}

export function jParts(d: Date): { year: number; month: number; day: number } {
  const parts = fmt({ year: 'numeric', month: 'numeric', day: 'numeric' }, true).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

export const J_MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];

/** Saturday-first Persian weekdays. Index with schoolDayIndex(). */
export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
export const WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

/** 0 = Saturday … 6 = Friday */
export function schoolDayIndex(d: Date): number {
  return (d.getDay() + 1) % 7;
}

export function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

export function addDays(d: Date, n: number): Date {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

export function dayDiff(a: Date, b: Date): number {
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / 86400000);
}

/** "شنبه ۱۸ مهر" */
export function faDateLong(d: Date): string {
  const { month, day } = jParts(d);
  return `${WEEKDAYS[schoolDayIndex(d)]} ${fa(day)} ${J_MONTHS[month - 1]}`;
}

/** "۱۸ مهر ۱۴۰۵" */
export function faDateFull(d: Date): string {
  const { year, month, day } = jParts(d);
  return `${fa(day)} ${J_MONTHS[month - 1]} ${fa(year)}`;
}

/** "۱۸ مهر" */
export function faDateShort(d: Date): string {
  const { month, day } = jParts(d);
  return `${fa(day)} ${J_MONTHS[month - 1]}`;
}

/** Relative due label used across homework surfaces. */
export function faRelativeDay(target: Date, now: Date): string {
  const diff = dayDiff(target, now);
  if (diff === 0) return 'امروز';
  if (diff === 1) return 'فردا';
  if (diff === 2) return 'پس‌فردا';
  if (diff === -1) return 'دیروز';
  if (diff > 2 && diff < 7) return WEEKDAYS[schoolDayIndex(target)];
  if (diff < -1 && diff > -7) return `${fa(-diff)} روز پیش`;
  return faDateShort(target);
}

/** Chat-list style timestamp. */
export function faStamp(at: Date, now: Date): string {
  const mins = Math.round((now.getTime() - at.getTime()) / 60000);
  if (mins < 1) return 'اکنون';
  if (mins < 60) return `${fa(mins)} دقیقه پیش`;
  const diff = dayDiff(at, now);
  const hm = faTime(`${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`);
  if (diff === 0) return hm;
  if (diff === -1) return 'دیروز';
  if (diff > -7) return WEEKDAYS[schoolDayIndex(at)];
  return faDateShort(at);
}

export function faClock(at: Date): string {
  return faTime(`${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`);
}

export function greeting(now: Date): string {
  const h = now.getHours();
  if (h < 5) return 'شب بخیر';
  if (h < 12) return 'صبح بخیر';
  if (h < 17) return 'روز بخیر';
  if (h < 20) return 'عصر بخیر';
  return 'شب بخیر';
}

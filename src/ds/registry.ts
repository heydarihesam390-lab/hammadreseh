/**
 * Design-system registry.
 *
 * HamMadreseh has one product core (data, routing, state, screens) and four
 * visual/behavioural "skins" inspired by platform design languages. This file
 * is the single source of truth for which skins exist and how they are grouped.
 * Nothing outside `src/ds/` should branch on platform names directly — use
 * `useDesignSystem()` / `DS_META` instead.
 */

export type DesignSystem = 'windows-11' | 'windows-10' | 'android' | 'samsung' | 'iphone';
export type DeviceKind = 'desktop' | 'mobile';
/** Families share structural components (navigation, page header) and differ in tokens/details. */
export type DsFamily = 'windows' | 'material' | 'samsung' | 'apple';

export interface DsMeta {
  id: DesignSystem;
  family: DsFamily;
  device: DeviceKind;
  /** Product-facing label (platform names stay in Latin script, as users know them). */
  label: string;
  /** The design language the skin is inspired by. */
  language: string;
  /** One-line Persian description of the feel. */
  blurb: string;
}

export const DS_META: Record<DesignSystem, DsMeta> = {
  'windows-11': {
    id: 'windows-11',
    family: 'windows',
    device: 'desktop',
    label: 'Windows 11',
    language: 'Fluent 2 • WinUI 3',
    blurb: 'پس‌زمینهٔ میکا، گوشه‌های نرم و پنل ناوبری کناری',
  },
  'windows-10': {
    id: 'windows-10',
    family: 'windows',
    device: 'desktop',
    label: 'Windows 10',
    language: 'Fluent کلاسیک • Acrylic',
    blurb: 'گوشه‌های تیز، چیدمان فشرده‌تر و نوار رنگ تأکیدی',
  },
  android: {
    id: 'android',
    family: 'material',
    device: 'mobile',
    label: 'Android',
    language: 'Material 3 Expressive',
    blurb: 'شکل‌های پویا، رنگ‌های هماهنگ و نوار ناوبری پایین',
  },
  samsung: {
    id: 'samsung',
    family: 'samsung',
    device: 'mobile',
    label: 'Samsung',
    language: 'One UI 7 • Samsung',
    blurb: 'سطوح روشن و گرد، نوار ناوبری پایین و فهرست‌های گروهی',
  },
  iphone: {
    id: 'iphone',
    family: 'apple',
    device: 'mobile',
    label: 'iPhone',
    language: 'Liquid Glass • iOS',
    blurb: 'نوار زبانه‌های شناور شیشه‌ای و فهرست‌های گروهی',
  },
};

/**
 * Skins that exist in the code but are not offered in the UI yet. Their
 * definitions, tokens and stylesheets stay in the project so work can resume.
 * A previously saved hidden choice is treated as "no choice" (chooser shows again).
 */
export const HIDDEN_DS: DesignSystem[] = ['samsung'];

export const DS_BY_DEVICE: Record<DeviceKind, DesignSystem[]> = {
  desktop: ['windows-11', 'windows-10'],
  mobile: ['android', 'iphone'],
};

export const ALL_DS: DesignSystem[] = ['windows-11', 'windows-10', 'android', 'iphone'];

export function isDesignSystem(v: unknown): v is DesignSystem {
  return typeof v === 'string' && (ALL_DS as string[]).includes(v);
}

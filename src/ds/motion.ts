import type { TargetAndTransition, Transition, Variants } from 'motion/react';
import { ease, listItem as materialListItem, listStagger as materialListStagger, screenVariants as materialScreen, spring } from '../lib/motion';
import { useDesignSystem, type DesignSystem } from './index';

/**
 * Motion profiles — one per design language, consumed through `useMotionProfile()`.
 * All animations use transform + opacity only, so they stay on the compositor.
 * Reduced motion is honoured globally by <MotionConfig reducedMotion> in App.
 */

interface Enter {
  initial: TargetAndTransition;
  animate: TargetAndTransition;
  exit: TargetAndTransition;
}

export interface MotionProfile {
  /** Screen transitions, keyed by router direction: forward | back | tab | none. */
  screen: Variants;
  sheet: Enter;
  dialog: Enter;
  menu: Enter;
  snack: Enter;
  scrimOpacity: number;
  /** Optional scrim fade durations (s). Defaults: 0.3 in, 0.2 out. iPhone uses the shared scale. */
  scrimIn?: number;
  scrimOut?: number;
  /** Whether sheets can be dragged down to dismiss (touch-first languages only). */
  sheetDrag: boolean;
  /**
   * Local springs used by screens (selection indicators, check marks, swatches).
   * Screens pass their own stiffness/damping; each language decides how to honour it.
   * Material/Windows keep the values unchanged; iPhone raises damping to ζ ≥ 0.9.
   */
  spring: (stiffness: number, damping: number) => Transition;
  /** Whether decorative rotation may accompany a state change (Material's check "pop"). */
  playful: boolean;
  /** Degrees the selected colour swatch turns (Material and iPhone 45, Windows 10 45, Windows 11 none). */
  swatchTurn: number;
  /** AnimatePresence mode for page changes: 'wait' (Material, iPhone, Windows 10) or 'popLayout' (Windows 11: the incoming page mounts at once, so the content area is never empty). */
  pageMode: 'wait' | 'popLayout';
  /** List entrance on first paint of a screen. Material and iPhone keep their existing values; Windows 11 uses a short decelerate. */
  list: { container: Variants; item: Variants };
}

const asIs = (stiffness: number, damping: number): Transition => ({ type: 'spring', stiffness, damping });
/** ζ = damping / (2·√stiffness), mass 1. 0.9 ≈ 0.15% overshoot — not perceptible. */
const calm = (stiffness: number, damping: number): Transition => ({
  type: 'spring',
  stiffness,
  damping: Math.max(damping, Math.ceil(2 * 0.9 * Math.sqrt(stiffness))),
});

/* ---------- Android — Material 3 Expressive (existing behaviour, unchanged) ---------- */
const material: MotionProfile = {
  screen: materialScreen,
  sheet: {
    initial: { y: '100%' },
    animate: { y: 0, transition: spring.sheet },
    exit: { y: '100%', transition: { duration: 0.22, ease: ease.emphasizedAccel } },
  },
  dialog: {
    initial: { opacity: 0, scale: 0.88, y: 12 },
    animate: { opacity: 1, scale: 1, y: 0, transition: spring.dialog },
    exit: { opacity: 0, scale: 0.95, transition: { duration: 0.15, ease: ease.standardAccel } },
  },
  menu: {
    initial: { opacity: 0, scaleY: 0.6, y: -8 },
    animate: { opacity: 1, scaleY: 1, y: 0, transition: spring.menu },
    exit: { opacity: 0, transition: { duration: 0.12 } },
  },
  snack: {
    initial: { opacity: 0, y: 24, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1, transition: spring.fast },
    exit: { opacity: 0, y: 8, transition: { duration: 0.15 } },
  },
  scrimOpacity: 0.4,
  sheetDrag: true,
  spring: asIs,
  playful: true,
  swatchTurn: 45,
  pageMode: 'wait',
  list: { container: materialListStagger, item: materialListItem },
};

/* ---------- iPhone — calm springs, push navigation ----------
 * These values are our own approximations, not Apple's published curves (Apple does
 * not publish UIKit spring constants for the web). Damping ratios are kept ≥ 0.85
 * so nothing visibly bounces: ζ = damping / (2·√stiffness) with mass 1.
 *   iosSpring 380/40 → ζ ≈ 1.03 (critically damped, no overshoot)
 *   pop       520/40 → ζ ≈ 0.88 (≈0.2% overshoot — imperceptible)
 *   snack     460/38 → ζ ≈ 0.89
 */
const iosSpring: Transition = { type: 'spring', stiffness: 380, damping: 40, mass: 1 };
/* Shared duration scale, the same values as --ios-dur-fast / --ios-dur-base / --ios-dur-dock in iphone.css. */
const DUR = { fast: 0.16, base: 0.32, dock: 0.38 } as const;
const iosEaseOut = [0.32, 0.72, 0, 1] as const; // a smooth ease-out; not an official Apple curve
const PUSH = 72;
const apple: MotionProfile = {
  screen: {
    // RTL: a pushed screen arrives from the left (inline-end) and leaves to it on Back.
    initial: (dir: string) =>
      dir === 'forward' ? { opacity: 0, x: -PUSH } : dir === 'back' ? { opacity: 0, x: PUSH * 0.5 } : { opacity: 0 },
    enter: (dir: string) => ({
      opacity: 1,
      x: 0,
      transition: dir === 'tab' || dir === 'none' ? { duration: 0.12, ease: 'linear' } : { x: iosSpring, opacity: { duration: 0.18 } },
    }),
    exit: (dir: string) =>
      dir === 'forward'
        ? { opacity: 0, x: PUSH * 0.4, transition: { duration: 0.12, ease: iosEaseOut } }
        : dir === 'back'
          ? { opacity: 0, x: -PUSH, transition: { duration: 0.14, ease: iosEaseOut } }
          : { opacity: 0, transition: { duration: 0.06 } },
  },
  sheet: {
    initial: { y: '100%' },
    animate: { y: 0, transition: iosSpring },
    exit: { y: '100%', transition: { duration: DUR.base, ease: iosEaseOut } },
  },
  dialog: {
    // Alerts settle in from slightly larger and fade out.
    initial: { opacity: 0, scale: 1.12 },
    animate: { opacity: 1, scale: 1, transition: iosSpring },
    exit: { opacity: 0, transition: { duration: DUR.fast } },
  },
  menu: {
    initial: { opacity: 0, scale: 0.6 },
    animate: { opacity: 1, scale: 1, transition: iosSpring },
    exit: { opacity: 0, scale: 0.92, transition: { duration: DUR.fast } },
  },
  snack: {
    initial: { opacity: 0, y: 16, scale: 0.9 },
    animate: { opacity: 1, y: 0, scale: 1, transition: iosSpring },
    exit: { opacity: 0, scale: 0.94, transition: { duration: DUR.fast } },
  },
  scrimOpacity: 0.3,
  scrimIn: DUR.base,
  scrimOut: DUR.fast,
  sheetDrag: true,
  spring: calm,
  playful: false,
  swatchTurn: 45,
  pageMode: 'wait',
  list: { container: materialListStagger, item: materialListItem },
};

/* ---------- Windows 11 — Fluent 2 / WinUI motion (web approximation, see docs §15.10) ----------
 * Rules:
 *  - No overshoot and no bounce. Windows 11 never uses the Material springs, so every
 *    `mp.spring(stiffness, damping)` call site resolves to a short decelerate tween here.
 *  - Durations: 100–250 ms for controls and surfaces; 300 ms for a connected flight.
 *  - Curves: Fluent Decelerate for entrances, Accelerate for exits, Standard for in-place moves.
 *  - Playful effects (rotate, pop) are off. Reduced motion is honoured by MotionConfig in App.
 */
export const WIN11_MOTION = {
  durFast: 0.1,
  durShort: 0.15,
  durNormal: 0.2,
  durMedium: 0.25,
  decelerate: [0, 0, 0, 1] as const,
  accelerate: [0.7, 0, 1, 0.5] as const,
  standard: [0.8, 0, 0.2, 1] as const,
  pointToPoint: [0.1, 0.9, 0.2, 1] as const,
} as const;
const W11 = WIN11_MOTION;
const win11Tween = (duration: number, ease: readonly number[] = W11.decelerate): Transition => ({ type: 'tween', duration, ease: ease as [number, number, number, number] });
const win11Exit = { duration: W11.durFast, ease: 'linear' } as Transition;

const windows11: MotionProfile = {
  // Page changes fade only. A slide or scale would move the destination tile during a connected flight and
  // cause a visible jump when the transform settles.
  screen: {
    initial: () => ({ opacity: 0 }),
    enter: () => ({ opacity: 1, transition: win11Tween(W11.durShort, W11.standard) }),
    exit: () => ({ opacity: 0, transition: win11Exit }),
  },
  sheet: {
    initial: { opacity: 0, scale: 1.05 },
    animate: { opacity: 1, scale: 1, transition: win11Tween(W11.durMedium) },
    exit: { opacity: 0, scale: 1.02, transition: win11Exit },
  },
  dialog: {
    initial: { opacity: 0, scale: 1.05 },
    animate: { opacity: 1, scale: 1, transition: win11Tween(W11.durMedium) },
    exit: { opacity: 0, scale: 1.02, transition: win11Exit },
  },
  menu: {
    // Flyouts appear in place: fade with a 4 px settle from the anchor.
    initial: { opacity: 0, y: -4 },
    animate: { opacity: 1, y: 0, transition: win11Tween(W11.durNormal) },
    exit: { opacity: 0, transition: win11Exit },
  },
  snack: {
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0, transition: win11Tween(W11.durMedium, W11.pointToPoint) },
    exit: { opacity: 0, transition: { duration: W11.durShort, ease: 'linear' } },
  },
  scrimOpacity: 0.3,
  scrimIn: W11.durShort,
  scrimOut: W11.durFast,
  sheetDrag: false,
  // Every local spring on Windows 11 is a tween: no overshoot, same timing for all controls.
  spring: (_stiffness: number, _damping: number) => win11Tween(W11.durNormal),
  playful: false,
  swatchTurn: 0,
  pageMode: 'popLayout',
  list: {
    container: { hidden: {}, show: { transition: { staggerChildren: 0.015, delayChildren: 0.02 } } },
    item: { hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0, transition: win11Tween(W11.durNormal) } },
  },
};

const fluentPoint = [0.1, 0.9, 0.2, 1] as const; // Fluent "point to point" (Windows 10 classic)

/* ---------- Windows 10 — classic Fluent: entrance theme from below, slide for peers ---------- */
const windows10: MotionProfile = {
  screen: {
    initial: (dir: string) =>
      dir === 'forward' ? { opacity: 0, y: 64 } : dir === 'back' ? { opacity: 0, y: -24 } : dir === 'tab' ? { opacity: 0, x: -40 } : { opacity: 0 },
    enter: () => ({ opacity: 1, x: 0, y: 0, transition: { duration: 0.33, ease: fluentPoint, opacity: { duration: 0.16, ease: 'linear' } } }),
    exit: () => ({ opacity: 0, transition: { duration: 0.08, ease: 'linear' } }),
  },
  sheet: {
    initial: { opacity: 0, scale: 1.04 },
    animate: { opacity: 1, scale: 1, transition: { duration: 0.2, ease: fluentPoint } },
    exit: { opacity: 0, transition: { duration: 0.1, ease: 'linear' } },
  },
  dialog: {
    initial: { opacity: 0, scale: 1.04 },
    animate: { opacity: 1, scale: 1, transition: { duration: 0.2, ease: fluentPoint } },
    exit: { opacity: 0, transition: { duration: 0.1, ease: 'linear' } },
  },
  menu: {
    initial: { opacity: 0, y: -20 },
    animate: { opacity: 1, y: 0, transition: { duration: 0.25, ease: fluentPoint } },
    exit: { opacity: 0, transition: { duration: 0.08 } },
  },
  snack: {
    initial: { opacity: 0, x: -32 },
    animate: { opacity: 1, x: 0, transition: { duration: 0.3, ease: fluentPoint } },
    exit: { opacity: 0, transition: { duration: 0.1 } },
  },
  scrimOpacity: 0.4,
  sheetDrag: false,
  spring: asIs,
  playful: true,
  swatchTurn: 45,
  pageMode: 'wait',
  list: { container: materialListStagger, item: materialListItem },
};

/* One UI: calmer than the Pixel profile (no playful overshoot); timings from the Pixel base. */
const samsung: MotionProfile = { ...material, playful: false };

export const MOTION_PROFILES: Record<DesignSystem, MotionProfile> = {
  android: material,
  samsung,
  iphone: apple,
  'windows-11': windows11,
  'windows-10': windows10,
};

export function useMotionProfile(): MotionProfile {
  return MOTION_PROFILES[useDesignSystem()];
}

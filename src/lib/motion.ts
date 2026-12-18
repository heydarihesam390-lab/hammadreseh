import type { Transition, Variants } from 'motion/react';

/** Material 3 easing curves expressed for Motion. */
export const ease = {
  standard: [0.2, 0, 0, 1] as const,
  standardDecel: [0, 0, 0, 1] as const,
  standardAccel: [0.3, 0, 1, 1] as const,
  emphasizedDecel: [0.05, 0.7, 0.1, 1] as const,
  emphasizedAccel: [0.3, 0, 0.8, 0.15] as const,
};

/**
 * M3 Expressive motion-physics springs.
 * Spatial springs carry a little overshoot; effect springs (opacity/colour) are critically damped.
 */
export const spring = {
  fast: { type: 'spring', stiffness: 1400, damping: 67, mass: 1 } as Transition, // fast spatial (ζ≈0.9)
  default: { type: 'spring', stiffness: 700, damping: 48, mass: 1 } as Transition, // default spatial
  slow: { type: 'spring', stiffness: 300, damping: 31, mass: 1 } as Transition,
  sheet: { type: 'spring', stiffness: 520, damping: 44, mass: 1 } as Transition,
  dialog: { type: 'spring', stiffness: 800, damping: 52, mass: 1 } as Transition,
  menu: { type: 'spring', stiffness: 900, damping: 56, mass: 1 } as Transition,
};

/**
 * Screen transitions.
 *  forward/back → M3 shared-axis X (RTL aware: forward content arrives from the inline-end, i.e. the left)
 *  tab          → fade-through
 */
const AXIS = 36;

export const screenVariants: Variants = {
  initial: (dir: string) =>
    dir === 'forward'
      ? { opacity: 0, x: -AXIS }
      : dir === 'back'
        ? { opacity: 0, x: AXIS }
        : dir === 'tab'
          ? { opacity: 0, scale: 0.97 }
          : { opacity: 0 },
  enter: (dir: string) => ({
    opacity: 1,
    x: 0,
    scale: 1,
    transition:
      dir === 'tab'
        ? { opacity: { duration: 0.21, delay: 0.03, ease: ease.emphasizedDecel }, scale: { duration: 0.3, ease: ease.emphasizedDecel } }
        : { x: { ...spring.default }, opacity: { duration: 0.2, delay: 0.04, ease: ease.standardDecel } },
  }),
  exit: (dir: string) =>
    dir === 'forward'
      ? { opacity: 0, x: AXIS * 0.6, transition: { duration: 0.09, ease: ease.standardAccel } }
      : dir === 'back'
        ? { opacity: 0, x: -AXIS * 0.6, transition: { duration: 0.09, ease: ease.standardAccel } }
        : { opacity: 0, transition: { duration: 0.08, ease: ease.standardAccel } },
};

/** Staggered list entrance, used sparingly on first paint of a screen. */
export const listStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035, delayChildren: 0.06 } },
};
export const listItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: ease.emphasizedDecel } },
};

import type { Transition } from 'framer-motion';

/**
 * Interruptible Framer Motion spring presets grounded in Apple WWDC23
 * and App Craft Pro V3.0 (smooth / snappy / droplet).
 */
export const SPRING_SMOOTH: Transition = {
  type: 'spring',
  stiffness: 300,
  damping: 35,
  mass: 0.9,
};

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 440,
  damping: 32,
  mass: 0.8,
};

export const SPRING_DROPLET: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 18,
  mass: 0.78,
};

export const IN_PLACE_DURATION_S = 0.2;

export const PAGE_SWITCH_TRANSITION: Transition = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1],
};

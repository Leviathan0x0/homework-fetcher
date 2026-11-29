import { motion, useReducedMotion } from 'motion/react';

/**
 * Shared highlight that slides between the active sidebar items. Mounted only
 * once the motion chunk has loaded, so it never blocks the first render.
 */
export default function SidebarActivePill() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.span
      layoutId="sidebar-active-pill"
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { type: 'spring', stiffness: 520, damping: 40, mass: 0.6 }
      }
      className="pointer-events-none absolute inset-0 rounded-md bg-sidebar-accent shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]"
      aria-hidden
    />
  );
}

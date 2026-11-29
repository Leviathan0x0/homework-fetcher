import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '@/utils/cn';

const BLUR_EASE = [0.22, 1, 0.36, 1] as const;

interface BlurTransitionProps {
  transitionKey: string;
  children: React.ReactNode;
  className?: string;
  mode?: 'wait' | 'popLayout' | 'sync';
  testId?: string;
}

/**
 * Smooth blur-to-clear transition between loading, empty, search, and filtered states.
 * Skips entrance animation on initial mount (`initial={false}`) so first paint is instant.
 */
export const BlurTransition: React.FC<BlurTransitionProps> = ({
  transitionKey,
  children,
  className,
  mode = 'wait',
  testId,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence mode={mode} initial={false}>
      <motion.div
        key={transitionKey}
        data-testid={testId}
        initial={prefersReducedMotion ? false : { opacity: 0, filter: 'blur(8px)', y: 6 }}
        animate={{
          opacity: 1,
          filter: 'blur(0px)',
          y: 0,
          transition: { duration: prefersReducedMotion ? 0 : 0.22, ease: BLUR_EASE },
        }}
        exit={
          prefersReducedMotion
            ? { opacity: 0, transition: { duration: 0 } }
            : {
                opacity: 0,
                filter: 'blur(6px)',
                y: -4,
                transition: { duration: 0.11, ease: BLUR_EASE },
              }
        }
        className={cn('w-full', className)}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils/cn';

interface ProgressiveBlurLayer {
  blurPx: number;
  stops: string;
}

const BLUR_LAYERS: ReadonlyArray<ProgressiveBlurLayer> = [
  { blurPx: 1, stops: 'rgba(0,0,0,0) 0%, rgba(0,0,0,1) 20%, rgba(0,0,0,1) 100%' },
  { blurPx: 2.5, stops: 'rgba(0,0,0,0) 15%, rgba(0,0,0,1) 38%, rgba(0,0,0,1) 100%' },
  { blurPx: 5, stops: 'rgba(0,0,0,0) 32%, rgba(0,0,0,1) 58%, rgba(0,0,0,1) 100%' },
  { blurPx: 9, stops: 'rgba(0,0,0,0) 50%, rgba(0,0,0,1) 76%, rgba(0,0,0,1) 100%' },
  { blurPx: 15, stops: 'rgba(0,0,0,0) 68%, rgba(0,0,0,1) 95%, rgba(0,0,0,1) 100%' },
];

const SOFT_BLUR_LAYERS: ReadonlyArray<ProgressiveBlurLayer> = [
  { blurPx: 0.75, stops: 'rgba(0,0,0,0) 0%, rgba(0,0,0,1) 25%, rgba(0,0,0,1) 100%' },
  { blurPx: 1.5, stops: 'rgba(0,0,0,0) 18%, rgba(0,0,0,1) 44%, rgba(0,0,0,1) 100%' },
  { blurPx: 3, stops: 'rgba(0,0,0,0) 36%, rgba(0,0,0,1) 64%, rgba(0,0,0,1) 100%' },
  { blurPx: 5, stops: 'rgba(0,0,0,0) 54%, rgba(0,0,0,1) 82%, rgba(0,0,0,1) 100%' },
  { blurPx: 8, stops: 'rgba(0,0,0,0) 72%, rgba(0,0,0,1) 100%' },
];

export interface ProgressiveBlurProps {
  position: 'top' | 'bottom';
  visible?: boolean;
  variant?: 'default' | 'soft';
  className?: string;
  /** Optional surface tint gradient classes (e.g. from-[#fafafa]/80 to-transparent). */
  tintClassName?: string;
}

/**
 * Multi-layer optical progressive blur using stacked backdrop-filter bands
 * with staggered linear-gradient masks instead of a single uniform blur fade.
 */
export const ProgressiveBlur: React.FC<ProgressiveBlurProps> = ({
  position,
  visible = true,
  variant = 'default',
  className,
  tintClassName,
}) => {
  const direction = position === 'top' ? 'to top' : 'to bottom';
  const layers = variant === 'soft' ? SOFT_BLUR_LAYERS : BLUR_LAYERS;

  return (
    <div
      aria-hidden="true"
      data-testid={`progressive-blur-${position}`}
      data-visible={visible ? 'true' : 'false'}
      className={cn(
        'pointer-events-none select-none overflow-hidden transition-opacity duration-200 ease-out motion-reduce:transition-none',
        visible ? 'opacity-100' : 'opacity-0',
        className
      )}
    >
      {layers.map((layer) => {
        const mask = `linear-gradient(${direction}, ${layer.stops})`;
        const blur = `blur(${layer.blurPx}px)`;
        return (
          <div
            key={layer.blurPx}
            data-blur-layer={layer.blurPx}
            className="absolute inset-0"
            style={{
              backdropFilter: blur,
              WebkitBackdropFilter: blur,
              maskImage: mask,
              WebkitMaskImage: mask,
            }}
          />
        );
      })}
      <div
        className={cn(
          'absolute inset-0',
          tintClassName ??
            (position === 'top'
              ? 'bg-gradient-to-b from-[#f8f8f8]/70 via-[#f8f8f8]/25 to-transparent dark:from-[#09090b]/75 dark:via-[#09090b]/25 dark:to-transparent'
              : 'bg-gradient-to-t from-[#f8f8f8]/80 via-[#f8f8f8]/30 to-transparent dark:from-[#09090b]/85 dark:via-[#09090b]/35 dark:to-transparent')
        )}
      />
    </div>
  );
};

export interface ScrollEdgeState {
  hasOverflow: boolean;
  showTop: boolean;
  showBottom: boolean;
}

const INITIAL_EDGE_STATE: ScrollEdgeState = {
  hasOverflow: false,
  showTop: false,
  showBottom: false,
};

function computeEdges(scrollTop: number, clientHeight: number, scrollHeight: number): ScrollEdgeState {
  const hasOverflow = scrollHeight > clientHeight + 4;
  if (!hasOverflow) return INITIAL_EDGE_STATE;
  return {
    hasOverflow: true,
    showTop: scrollTop > 8,
    showBottom: scrollTop + clientHeight < scrollHeight - 6,
  };
}

function sameEdges(a: ScrollEdgeState, b: ScrollEdgeState): boolean {
  return (
    a.hasOverflow === b.hasOverflow &&
    a.showTop === b.showTop &&
    a.showBottom === b.showBottom
  );
}

/**
 * Tracks overflow and scroll position for a scrollable container element so
 * bottom/top progressive blurs only render when overflow actually exists.
 */
export function useContainerProgressiveBlur(
  containerRef: React.RefObject<HTMLElement | null>,
  active = true
): ScrollEdgeState {
  const [edges, setEdges] = useState<ScrollEdgeState>(INITIAL_EDGE_STATE);

  useEffect(() => {
    if (!active) {
      setEdges(INITIAL_EDGE_STATE);
      return;
    }
    const el = containerRef.current;
    if (!el) return;

    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const next = computeEdges(el.scrollTop, el.clientHeight, el.scrollHeight);
      setEdges((prev) => (sameEdges(prev, next) ? prev : next));
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(measure);
      }
    };

    measure();
    const t1 = window.setTimeout(measure, 150);
    const t2 = window.setTimeout(measure, 380);
    el.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    ro?.observe(el);
    if (el.firstElementChild) {
      ro?.observe(el.firstElementChild);
    }

    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null;
    mo?.observe(el, { childList: true, subtree: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      el.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [containerRef, active]);

  return edges;
}

/**
 * Mobile-only progressive blur overlay for document/window-scrolled views
 * (Today, Circulars, Important, Recent, Search, Attachments, Completed, etc.).
 * Portaled to document.body so ancestor animations/stacking contexts never clip
 * fixed positioning or isolate backdrop-filter.
 */
export const WindowProgressiveBlur: React.FC<{ enabled: boolean; viewKey?: string }> = ({
  enabled,
  viewKey,
}) => {
  const [mounted, setMounted] = useState(false);
  const [edges, setEdges] = useState<ScrollEdgeState>(INITIAL_EDGE_STATE);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setEdges(INITIAL_EDGE_STATE);
      return;
    }

    let rafId = 0;
    const measure = () => {
      rafId = 0;
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop || document.body.scrollTop || 0;
      const viewportHeight = window.innerHeight || doc.clientHeight || 0;
      const scrollHeight = Math.max(doc.scrollHeight || 0, document.body.scrollHeight || 0);
      const next = computeEdges(scrollTop, viewportHeight, scrollHeight);
      setEdges((prev) => (sameEdges(prev, next) ? prev : next));
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(measure);
      }
    };

    measure();
    const t1 = window.setTimeout(measure, 150);
    const t2 = window.setTimeout(measure, 380);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    ro?.observe(document.documentElement);
    ro?.observe(document.body);

    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(schedule) : null;
    mo?.observe(document.body, { childList: true, subtree: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [enabled, viewKey]);

  if (!enabled || !mounted || typeof document === 'undefined') return null;

  const overlays = (
    <>
      <ProgressiveBlur
        position="top"
        visible={edges.showTop}
        className="md:hidden fixed inset-x-0 top-0 z-[25] h-[calc(5.25rem+env(safe-area-inset-top))]"
      />
      <ProgressiveBlur
        position="bottom"
        visible={edges.showBottom}
        className="md:hidden fixed inset-x-0 bottom-0 z-[25] h-[calc(7.5rem+env(safe-area-inset-bottom))]"
      />
    </>
  );

  return createPortal(overlays, document.body);
};

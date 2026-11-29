import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { GlassScene, GlassSurface } from '@glass-sdk/liquid-glass';
import { Reicon, type ReiconName } from './ui/reicon';
import { VIEW_GLASS_COLORS } from './app-sidebar';
import { cn } from '../utils/cn';
import type { ViewType } from '../types/homework';

interface MobileNavigationProps {
  activeView: ViewType;
  onViewChange: (view: ViewType) => void;
  role: 'student' | 'teacher' | 'admin';
  messagesUnread?: number;
  openRequests?: number;
}

/**
 * Keeps the floating tab bar glued to the *visible* bottom of the screen.
 * Mobile Safari/Chrome shrink the visual viewport when the URL bar / toolbar
 * shows (~40–50px). A plain `position: fixed; bottom: …` then sits too high
 * with a gap underneath - most noticeable on tall scroll pages like
 * Classwork and Requests.
 */
const VIEW_CHANGE_VIEWPORT_SETTLE_MS = 120;

function measureVisualViewportBottomOffset() {
  const vv = window.visualViewport;
  if (!vv) return 0;
  return Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
}

function useVisualViewportBottomOffset(activeView: ViewType) {
  const [offset, setOffset] = useState(0);
  const offsetRef = useRef(0);
  const previousViewRef = useRef(activeView);
  const isViewSettlingRef = useRef(false);
  const settleTimerRef = useRef<number | null>(null);

  const commitOffset = useCallback((next: number) => {
    offsetRef.current = next;
    setOffset((prev) => (prev === next ? prev : next));
  }, []);

  const finishViewSettle = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      isViewSettlingRef.current = false;
      commitOffset(measureVisualViewportBottomOffset());
    }, VIEW_CHANGE_VIEWPORT_SETTLE_MS);
  }, [commitOffset]);

  useLayoutEffect(() => {
    if (previousViewRef.current === activeView) return;
    previousViewRef.current = activeView;
    if (!window.visualViewport) return;
    isViewSettlingRef.current = true;
    finishViewSettle();
  }, [activeView, finishViewSettle]);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const sync = () => {
      const next = measureVisualViewportBottomOffset();

      // Changing between a tall and a short tab can make mobile browsers emit
      // a transient zero offset while they clamp the old page's scroll
      // position. Applying that value drops the dock behind the browser
      // toolbar for a frame. Keep the last safe position until those viewport
      // events settle, but still move upward immediately if the visible
      // viewport actually becomes shorter.
      if (isViewSettlingRef.current && next <= offsetRef.current) {
        finishViewSettle();
        return;
      }

      commitOffset(next);
    };

    sync();
    vv.addEventListener('resize', sync);
    vv.addEventListener('scroll', sync);
    window.addEventListener('resize', sync);
    return () => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      vv.removeEventListener('resize', sync);
      vv.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [commitOffset, finishViewSettle]);

  return offset;
}

const dockSpring = { type: 'spring' as const, stiffness: 520, damping: 38, mass: 0.6 };

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  activeView,
  onViewChange,
  role,
  messagesUnread = 0,
  openRequests = 0,
}) => {
  const viewportBottomOffset = useVisualViewportBottomOffset(activeView);
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setMounted(true);
    // Keep page content clear of the floating dock bar.
    document.documentElement.style.setProperty(
      '--mobile-nav-clearance',
      'calc(5.25rem + max(0.65rem, env(safe-area-inset-bottom, 0px)))'
    );
    return () => {
      document.documentElement.style.removeProperty('--mobile-nav-clearance');
    };
  }, []);

  type NavItem = {
    id: ViewType;
    label: string;
    iconName: ReiconName;
    badge?: number;
  };

  const studentItems: NavItem[] = [
    { id: 'today', label: 'Today', iconName: 'calendar-check' },
    { id: 'classwork', label: 'Uploads', iconName: 'upload' },
    { id: 'requests', label: 'Requests', iconName: 'heart-handshake', badge: openRequests > 0 ? openRequests : undefined },
    { id: 'messages', label: 'Messages', iconName: 'chat-line', badge: messagesUnread > 0 ? messagesUnread : undefined },
    { id: 'all', label: 'Search', iconName: 'search' },
  ];

  const teacherItems: NavItem[] = [
    { id: 'teacher-overview', label: 'Overview', iconName: 'activity' },
    { id: 'teacher-assignments', label: 'Tasks', iconName: 'paperclip' },
    { id: 'teacher-attendance', label: 'Roll', iconName: 'calendar-check' },
    { id: 'teacher-announcements', label: 'Updates', iconName: 'bell' },
    { id: 'teacher-students', label: 'Students', iconName: 'users' },
  ];

  const adminItems: NavItem[] = [
    { id: 'admin-overview', label: 'Overview', iconName: 'activity' },
    { id: 'admin-students', label: 'Students', iconName: 'users' },
    { id: 'admin-teachers', label: 'Staff', iconName: 'graduation-cap' },
    { id: 'admin-reports', label: 'Reports', iconName: 'flag' },
    { id: 'admin-alerts', label: 'Alerts', iconName: 'bell' },
  ];

  const items = role === 'admin' ? adminItems : role === 'teacher' ? teacherItems : studentItems;

  const nav = (
    <GlassScene material="regular" appearance={isDark ? 'dark' : 'light'} className="contents">
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 flex justify-center px-3.5 pointer-events-none"
        style={{
          bottom: viewportBottomOffset,
          paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom, 0px))',
          transform: 'translateZ(0)',
        }}
      >
        <GlassSurface
          radius="capsule"
          interactive
          material="regular"
          tint={isDark ? '#141418' : '#ffffff'}
          className={cn(
            'pointer-events-auto relative flex items-center justify-between gap-1 p-1.5 rounded-full',
            'bg-white/90 dark:bg-[#121215]/92 backdrop-blur-2xl backdrop-saturate-180',
            'border border-neutral-200/80 dark:border-white/15',
            'shadow-[0_12px_40px_-4px_rgba(15,23,42,0.18),inset_0_1.5px_1px_rgba(255,255,255,0.95),inset_0_-1px_1px_rgba(0,0,0,0.06),0_0_0_1px_rgba(255,255,255,0.3)]',
            'dark:shadow-[0_12px_40px_-4px_rgba(0,0,0,0.65),inset_0_1.5px_1px_rgba(255,255,255,0.22),inset_0_-1px_1px_rgba(0,0,0,0.4),0_0_0_1px_rgba(255,255,255,0.06)]',
            'select-none'
          )}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full bg-white/88 backdrop-blur-2xl backdrop-saturate-180 dark:bg-[#141418]/92"
          />
          <LayoutGroup id="mobile-floating-dock">
            {items.map((item) => {
              const isActive = activeView === item.id;
              const glassColor = VIEW_GLASS_COLORS[item.id] || '#3B82F6';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onViewChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  aria-label={item.label}
                  className={cn(
                    'relative h-10 flex items-center justify-center rounded-full',
                    'cursor-pointer touch-manipulation transition-colors duration-150',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400/50 dark:focus-visible:ring-white/40',
                    isActive ? 'px-3.5' : 'w-10'
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="dock-active-pill"
                      transition={prefersReducedMotion ? { duration: 0 } : dockSpring}
                      style={{
                        borderRadius: 9999,
                        boxShadow: `0 2px 10px -1px ${glassColor}40, inset 0 1px 1px rgba(255,255,255,0.25)`,
                      }}
                      aria-hidden
                      className="absolute inset-0 bg-neutral-900/95 dark:bg-white/95 dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.85)] pointer-events-none"
                    />
                  )}

                  <div className="relative z-[1] flex items-center gap-1.5">
                    <Reicon
                      name={item.iconName}
                      size={20}
                      isGlass={isActive}
                      color={isActive ? glassColor : undefined}
                      className={cn(
                        'shrink-0 transition-colors duration-150',
                        isActive
                          ? 'filter drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]'
                          : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200'
                      )}
                    />

                    {item.badge !== undefined && (
                      <span
                        className={cn(
                          'absolute -top-1.5 -right-2 min-w-[14px] h-3.5 px-1 rounded-full text-[9px] font-bold tabular-nums flex items-center justify-center leading-none shadow-xs',
                          isActive
                            ? 'bg-white text-neutral-950 dark:bg-neutral-950 dark:text-white'
                            : 'bg-rose-500 text-white'
                        )}
                      >
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    )}

                    {isActive && (
                      <motion.span
                        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.15, ease: 'easeOut' }}
                        className="text-xs font-semibold tracking-tight whitespace-nowrap text-white dark:text-neutral-950"
                      >
                        {item.label}
                      </motion.span>
                    )}
                  </div>
                </button>
              );
            })}
          </LayoutGroup>
        </GlassSurface>
      </nav>
    </GlassScene>
  );
  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(nav, document.body);
};

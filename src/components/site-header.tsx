import { Fragment, useEffect, useState } from "react"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { ViewType, ThemeMode } from "../types/homework"
import { resolveViewNavMeta, type AppRole } from "@/navigation/navConfig"
import { Reicon } from "@/components/ui/reicon"
import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler"
import { cn } from "@/lib/utils"
import { NotificationPopover } from "./NotificationPopover"
import { PWAInstallPrompt } from "./PWAInstallPrompt"

const CRUMB_LINK_CLASS =
  "rounded transition-colors duration-150 cursor-pointer hover:text-neutral-900 dark:hover:text-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400/40 dark:focus-visible:ring-neutral-600/50";

/** Shared frosted glass surface styling for mobile topbar pills (desktop keeps the flat bar). */
const MOBILE_PILL_SURFACE_CLASS =
  "max-md:bg-white/75 max-md:dark:bg-[#121215]/75 max-md:backdrop-blur-2xl max-md:backdrop-saturate-180 max-md:border max-md:border-neutral-200/75 max-md:dark:border-white/12 max-md:shadow-[0_8px_24px_-4px_rgba(15,23,42,0.12),inset_0_1px_1px_rgba(255,255,255,0.9)] max-md:dark:shadow-[0_8px_24px_-4px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.16)]";

const MOBILE_PILL_BUTTON_CLASS =
  "inline-flex size-8 items-center justify-center rounded-lg text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 max-md:rounded-full max-md:hover:bg-neutral-900/5 max-md:dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400/40 dark:focus-visible:ring-neutral-600/50";

export interface Crumb {
  key: string;
  label: string;
  /** Present only for crumbs that navigate to a real parent view. */
  target?: ViewType;
}

/**
 * Builds a consistent header trail mirroring the sidebar hierarchy:
 * Sidebar Section > Tab (> optional Sub-page).
 *
 * Every view in a sidebar section keeps its section heading so the trail never
 * drops headings on the first item or repeats a portal prefix. Non-page
 * section headings stay static labels; parent views above an active sub-page
 * carry navigation targets.
 */
export function buildCrumbs(
  activeView: ViewType,
  role: AppRole,
  subPageLabel?: string | null
): Crumb[] {
  const meta = resolveViewNavMeta(activeView, role);
  const trimmedSubPage = subPageLabel?.trim() || null;

  const crumbs: Crumb[] = [];

  if (meta.section) {
    crumbs.push({ key: "section", label: meta.section });
  }

  if (trimmedSubPage) {
    crumbs.push({ key: "view", label: meta.title, target: activeView });
    crumbs.push({ key: "current", label: trimmedSubPage });
  } else {
    crumbs.push({ key: "current", label: meta.title });
  }

  return crumbs;
}

interface SiteHeaderProps {
  activeView: ViewType;
  role: AppRole;
  subPageLabel?: string | null;
  theme: ThemeMode;
  onThemeChange: (theme: "light" | "dark") => void;
  onRefresh: () => void;
  onOpenSettings: () => void;
  isLoading: boolean;
  unreadCount: number;
  showNotifications: boolean;
  onNavigate: (view: string) => void;
  onUnreadCountChange: (count: number) => void;
  onOpenChangelog?: () => void;
  hasNewChangelogUpdate?: boolean;
  chatOpen?: boolean;
  onChatBack?: () => void;
  onChatMore?: () => void;
}

function AnimatedCrumbLabel({
  label,
  staggerMs = 0,
  animateMount = false,
}: {
  label: string;
  staggerMs?: number;
  animateMount?: boolean;
}) {
  const [state, setState] = useState(() => ({
    current: label,
    exiting: null as string | null,
    nonce: animateMount ? 1 : 0,
  }));

  if (state.current !== label) {
    setState((prev) => ({
      current: label,
      exiting: prev.current,
      nonce: prev.nonce + 1,
    }));
  }

  useEffect(() => {
    if (!state.exiting) return;
    const timer = window.setTimeout(() => {
      setState((prev) => (prev.exiting ? { ...prev, exiting: null } : prev));
    }, 180 + staggerMs);
    return () => window.clearTimeout(timer);
  }, [state.exiting, staggerMs]);

  const animate = state.nonce > 0;

  return (
    <span className="relative inline-flex h-4 min-w-0 max-w-full items-center leading-none">
      {state.exiting && (
        <span
          key={`exit-${state.nonce}`}
          aria-hidden="true"
          style={staggerMs > 0 ? { animationDelay: `${staggerMs}ms` } : undefined}
          className="breadcrumb-blur-exit pointer-events-none absolute inset-y-0 left-0 inline-flex max-w-full items-center truncate whitespace-nowrap leading-none"
        >
          {state.exiting}
        </span>
      )}
      <span
        key={`enter-${state.nonce}`}
        style={animate && staggerMs > 0 ? { animationDelay: `${staggerMs}ms` } : undefined}
        className={cn("inline-flex min-w-0 max-w-full items-center truncate leading-none", animate && "breadcrumb-blur-enter")}
      >
        {state.current}
      </span>
    </span>
  );
}

export function SiteHeader({
  activeView,
  role,
  subPageLabel,
  theme,
  onThemeChange,
  onOpenSettings,
  unreadCount,
  showNotifications,
  onNavigate,
  onUnreadCountChange,
  onOpenChangelog,
  hasNewChangelogUpdate = false,
  chatOpen = false,
  onChatBack,
  onChatMore,
}: SiteHeaderProps) {
  const [hoveredButton, setHoveredButton] = useState<string | null>(null);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  const crumbs = buildCrumbs(activeView, role, subPageLabel);

  return (
    <header
      className={cn(
        "flex shrink-0 items-center justify-between gap-2",
        // Mobile: fixed floating overlay so no blank topbar occupies layout height.
        "max-md:fixed max-md:inset-x-0 max-md:top-0 max-md:z-30 max-md:pointer-events-none max-md:px-3.5 max-md:pt-[max(0.5rem,env(safe-area-inset-top))] max-md:pb-1 max-md:pl-[max(0.875rem,env(safe-area-inset-left))] max-md:pr-[max(0.875rem,env(safe-area-inset-right))]",
        // Desktop: keep the full-width sticky topbar with border and backdrop.
        "md:sticky md:top-0 md:z-20 md:h-[calc(3.5rem+env(safe-area-inset-top))] md:border-b md:border-neutral-200/70 md:dark:border-neutral-800/70 md:bg-white/80 md:dark:bg-[#09090b]/80 md:backdrop-blur-2xl md:px-4 lg:px-6 md:pt-[env(safe-area-inset-top)] md:pl-[max(1rem,env(safe-area-inset-left))] md:pr-[max(1rem,env(safe-area-inset-right))]"
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        {!chatOpen && (
          <div className="relative flex h-10 items-center rounded-full p-1 pointer-events-auto md:hidden animate-in fade-in zoom-in-95 duration-200 motion-reduce:animate-none">
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 z-0 rounded-full",
                MOBILE_PILL_SURFACE_CLASS
              )}
            />
            <SidebarTrigger className={cn("relative z-[1]", MOBILE_PILL_BUTTON_CLASS)} />
          </div>
        )}

        {chatOpen && onChatBack && (
          <div className="relative flex h-10 items-center rounded-full p-1 pointer-events-auto md:hidden animate-in fade-in zoom-in-95 duration-200 motion-reduce:animate-none">
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0 z-0 rounded-full",
                MOBILE_PILL_SURFACE_CLASS
              )}
            />
            <button
              type="button"
              onClick={onChatBack}
              className={cn("relative z-[1]", MOBILE_PILL_BUTTON_CLASS)}
              title="Back to conversations"
              aria-label="Back to conversations"
            >
              <Reicon name="arrow-left" size={18} />
            </button>
          </div>
        )}

        <div className="hidden min-w-0 items-center gap-2 md:flex">
          <SidebarTrigger className="-ml-1 cursor-pointer" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="min-w-0 flex-nowrap">
              {crumbs.map((crumb, index) => {
                const isLast = index === crumbs.length - 1;
                return (
                  <Fragment key={index}>
                    {index > 0 && <BreadcrumbSeparator />}
                    <BreadcrumbItem className="min-w-0">
                      {isLast ? (
                        <BreadcrumbPage className="inline-flex h-4 min-w-0 items-center text-xs leading-none font-semibold">
                          <AnimatedCrumbLabel
                            label={crumb.label}
                            staggerMs={index * 45}
                            animateMount={hasMounted && isLast}
                          />
                        </BreadcrumbPage>
                      ) : crumb.target ? (
                        <BreadcrumbLink
                          render={<button type="button" />}
                          onClick={() => onNavigate(crumb.target as string)}
                          className={`${CRUMB_LINK_CLASS} inline-flex h-4 min-w-0 items-center text-xs leading-none font-medium text-muted-foreground`}
                        >
                          <AnimatedCrumbLabel
                            label={crumb.label}
                            staggerMs={index * 45}
                            animateMount={false}
                          />
                        </BreadcrumbLink>
                      ) : (
                        <span className="inline-flex h-4 min-w-0 items-center text-xs leading-none font-medium text-muted-foreground/80">
                          <AnimatedCrumbLabel
                            label={crumb.label}
                            staggerMs={index * 45}
                            animateMount={false}
                          />
                        </span>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                );
              })}
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div
          className={cn(
            "transition-[max-width,opacity,filter,transform] duration-250 ease-out motion-reduce:transition-none",
            chatOpen
              ? "max-md:max-w-0 max-md:opacity-0 max-md:blur-[6px] max-md:scale-75 max-md:pointer-events-none max-md:overflow-hidden"
              : "max-md:max-w-[10rem] max-md:opacity-100 max-md:blur-0 max-md:scale-100"
          )}
        >
          <PWAInstallPrompt variant="button" />
        </div>

        <div className="relative flex items-center md:gap-2 max-md:pointer-events-auto max-md:h-10 max-md:rounded-full max-md:p-1 max-md:transition-all max-md:duration-250">
          {/* Keep backdrop-blur on a sibling layer so mobile fixed NotificationPopover isn't trapped inside the pill box. */}
          <span
            aria-hidden="true"
            className={cn(
              "md:hidden pointer-events-none absolute inset-0 z-0 rounded-full",
              MOBILE_PILL_SURFACE_CLASS
            )}
          />

          <div
            data-testid="site-header-secondary-actions"
            className={cn(
              "relative z-[1] flex items-center md:gap-2 max-md:gap-0.5 transition-[max-width,opacity,filter,transform] duration-250 ease-out motion-reduce:transition-none",
              chatOpen
                ? "max-md:max-w-0 max-md:opacity-0 max-md:blur-[6px] max-md:scale-75 max-md:pointer-events-none max-md:overflow-hidden"
                : "max-md:max-w-[14rem] max-md:opacity-100 max-md:blur-0 max-md:scale-100"
            )}
          >
            {onOpenChangelog && hasNewChangelogUpdate && (
              <button
                type="button"
                onClick={onOpenChangelog}
                className={cn("relative z-[1] gap-1.5 md:w-auto! md:px-2!", MOBILE_PILL_BUTTON_CLASS)}
                title="What's new"
                aria-label="What's new"
              >
                <Reicon name="sparkles" size={16} />
                <span className="hidden text-xs font-medium sm:inline">What&apos;s new</span>
              </button>
            )}

            {showNotifications && (
              <div className="relative z-10">
                <NotificationPopover
                  role={role}
                  unreadCount={unreadCount}
                  onNavigate={onNavigate}
                  onCountChange={onUnreadCountChange}
                />
              </div>
            )}

            <AnimatedThemeToggler
              theme={theme === "dark" ? "dark" : "light"}
              onThemeChange={onThemeChange}
              className={cn("relative z-[1]", MOBILE_PILL_BUTTON_CLASS)}
              title="Toggle theme"
              aria-label="Toggle theme"
            />

            <button
              onClick={onOpenSettings}
              onMouseEnter={() => setHoveredButton('settings')}
              onMouseLeave={() => setHoveredButton(null)}
              className={cn("relative z-[1]", MOBILE_PILL_BUTTON_CLASS)}
              title="Settings"
              aria-label="Settings"
            >
              <Reicon name="settings" size={16} preset="gear" isActive={activeView === "settings" || hoveredButton === 'settings'} />
            </button>
          </div>

          {chatOpen && onChatMore && (
            <button
              type="button"
              onClick={onChatMore}
              className={cn("relative z-[1] md:hidden", MOBILE_PILL_BUTTON_CLASS)}
              title="Conversation options"
              aria-label="Conversation options"
            >
              <Reicon name="more-horizontal" size={18} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

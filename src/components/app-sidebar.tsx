import * as React from "react"
import type { ViewType, SessionStatus } from "../types/homework"
import type { UserAccount } from "../hooks/useHomework"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  useSidebar,
} from "@/components/ui/sidebar"
import { Reicon } from "@/components/ui/reicon"
import { ProfileAvatar } from "./ProfileAvatar"
import {
  ACCOUNT_NAV_GROUP,
  PORTAL_CONFIG,
  VIEW_GLASS_COLORS,
  type AppRole,
} from "@/navigation/navConfig"

export { VIEW_GLASS_COLORS };

// Loaded after first paint: the sliding pill is the only thing that needs the
// motion library here, and it must not delay the sidebar's first render.
const AnimatedActivePill = React.lazy(() => import('./SidebarActivePill'));

function ActivePill({ animated }: { animated: boolean }) {
  const plain = (
    <span
      className="pointer-events-none absolute inset-0 rounded-md bg-sidebar-accent shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]"
      aria-hidden
    />
  );
  if (!animated) return plain;
  return <React.Suspense fallback={plain}><AnimatedActivePill /></React.Suspense>;
}

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  activeView: ViewType;
  onViewChange: (view: ViewType) => void;
  user: UserAccount | null;
  sessionStatus: SessionStatus;
  onLogout: () => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export function AppSidebar({
  activeView,
  onViewChange,
  user,
  sessionStatus: _sessionStatus,
  onLogout,
  onRefresh: _onRefresh,
  isLoading: _isLoading,
  ...props
}: AppSidebarProps) {
  const { isMobile, setOpenMobile } = useSidebar();
  const [pillReady, setPillReady] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(() => setPillReady(true), { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(() => setPillReady(true), 1200);
    return () => window.clearTimeout(id);
  }, []);

  const selectView = React.useCallback((view: ViewType) => {
    onViewChange(view);
    if (isMobile) setOpenMobile(false);
  }, [isMobile, onViewChange, setOpenMobile]);

  const isAdmin = Boolean(user?.isAdmin || user?.studentId === 'admin_mmss' || user?.role === 'admin');
  const isTeacher = !isAdmin && Boolean(user?.isTeacher || user?.role === 'teacher' || user?.role === 'class_teacher');
  const role: AppRole = isAdmin ? 'admin' : isTeacher ? 'teacher' : 'student';
  const portal = PORTAL_CONFIG[role];
  const navGroups = portal.groups;

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" className="group data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground group-data-[collapsible=icon]:h-12! group-data-[collapsible=icon]:w-8!">
              <img src="/logo-mark.webp" alt="MMSS Mohali Logo" className="size-8 object-contain shrink-0" />
              <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate font-semibold text-xs">MMSS Mohali</span>
                <span className="truncate text-[11px] text-muted-foreground">
                  {portal.label}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="gap-1">
        {navGroups.map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 group-data-[collapsible=icon]:mt-0! group-data-[collapsible=icon]:opacity-100!">
              <span className="group-data-[collapsible=icon]:hidden">{group.label}</span>
              <span className="hidden h-px w-full bg-sidebar-border group-data-[collapsible=icon]:block" aria-hidden />
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isActive = activeView === item.id;
                  const glassColor = item.glassColor || VIEW_GLASS_COLORS[item.id] || '#9B8AFB';
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        onClick={() => selectView(item.id)}
                        isActive={isActive}
                        tooltip={item.title}
                        className="relative cursor-pointer overflow-visible! text-xs transition-[width,height,padding,color,transform]! duration-150 ease-out active:scale-[0.97] data-active:bg-transparent!"
                      >
                        {isActive && <ActivePill animated={pillReady} />}
                        <Reicon
                          name={item.icon}
                          size={18}
                          isActive={isActive}
                          isGlass={isActive}
                          color={isActive ? glassColor : undefined}
                          className="relative z-[1] shrink-0"
                        />
                        <span className="relative z-[1] group-data-[collapsible=icon]:hidden">{item.title}</span>
                        {item.badge !== undefined && (
                          <span className="relative z-[1] ml-auto flex size-4.5 items-center justify-center rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-[10px] font-semibold group-data-[collapsible=icon]:hidden">
                            {item.badge}
                          </span>
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        <SidebarGroup className="mt-auto py-1">
          <SidebarGroupLabel className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 group-data-[collapsible=icon]:mt-0! group-data-[collapsible=icon]:opacity-100!">
            <span className="group-data-[collapsible=icon]:hidden">{ACCOUNT_NAV_GROUP.label}</span>
            <span className="hidden h-px w-full bg-sidebar-border group-data-[collapsible=icon]:block" aria-hidden />
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {ACCOUNT_NAV_GROUP.items.map((item) => {
                const isActive = activeView === item.id;
                const glassColor = item.glassColor || VIEW_GLASS_COLORS[item.id] || '#9B8AFB';
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      onClick={() => selectView(item.id)}
                      isActive={isActive}
                      tooltip={item.title}
                      className="relative cursor-pointer overflow-visible! text-xs transition-[width,height,padding,color,transform]! duration-150 ease-out active:scale-[0.97] data-active:bg-transparent!"
                    >
                      {isActive && <ActivePill animated={pillReady} />}
                      <Reicon
                        name={item.icon}
                        size={18}
                        isActive={isActive}
                        isGlass={isActive}
                        color={isActive ? glassColor : undefined}
                        className="relative z-[1] shrink-0"
                      />
                      <span className="relative z-[1] group-data-[collapsible=icon]:hidden">{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Fixed height and constant left padding: the footer contents keep the
          same x and y while the rail width animates, like the nav icons do. */}
      <SidebarFooter className="h-[102px] shrink-0 justify-center p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex flex-col gap-1 rounded-2xl bg-sidebar-accent/40 text-sidebar-accent-foreground text-xs border border-sidebar-border/40 px-1.5 py-1 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <ProfileAvatar
                    src={user?.profilePictureUrl}
                    name={user?.displayName || user?.studentId}
                    className="size-8 text-[10px]"
                  />
                  <span className="truncate font-semibold text-xs group-data-[collapsible=icon]:hidden">{user?.displayName || user?.studentId || (isAdmin ? "Administrator" : isTeacher ? "Teacher" : "Student")}</span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium group-data-[collapsible=icon]:hidden">
                  <Reicon name="circle-check" size={14} isFilled className="-translate-x-0.5" />
                  <span className="-ml-0.5">{isAdmin ? "Admin" : isTeacher ? "Teacher" : "Active"}</span>
                </span>
              </div>
              <div
                aria-hidden="true"
                className="h-px w-full bg-sidebar-border/60 group-data-[collapsible=icon]:bg-transparent"
              />
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                title={`Sign out (${user?.displayName || user?.studentId})`}
                className="group/sblogout flex h-8 w-full items-center gap-2 rounded-lg px-1.5 text-[11px] font-medium leading-none text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 transition-colors duration-150 cursor-pointer active:scale-95 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-2 [&_svg]:size-4"
              >
                <Reicon name="logout" size={16} className="shrink-0" />
                <span className="group-data-[collapsible=icon]:hidden">Sign out</span>
              </button>
            </div>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

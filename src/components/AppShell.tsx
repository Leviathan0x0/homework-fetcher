import React, { useState, useEffect, useCallback, useRef, Suspense, lazy, startTransition } from 'react';
import { notificationService, messagingService, requestService } from '../services/api';
import { cn } from '../utils/cn';
import { useHomework, UserAccount } from '../hooks/useHomework';
import { useTheme } from '../hooks/useTheme';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useIsMobile } from '../hooks/use-mobile';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { setPendingMessageOpen } from '../utils/pendingMessageOpen';
import { ViewType } from '../types/homework';
import { SETTINGS_SECTION_TITLES, type AppRole, type SettingsSection } from '@/navigation/navConfig';
import { SHOW_LEAVE_AND_ABSENCE } from '../utils/features';
import { readAppPreferences, saveAppPreferences } from '../utils/appPreferences';
import { fetchChangelog } from '../services/changelogService';
import type { ChangelogPayload } from '../data/changelog';
import { hasUnseenChangelogUpdate, setDismissedChangelogSha } from '../utils/changelogStorage';
import { Ring } from "@/components/loading-ui/ring";
import { WindowProgressiveBlur } from '@/components/ui/progressive-blur';

// Only the landing view ships in the first bundle. The rest - including the
// chat client, the charting admin/teacher portals and the file preview - is
// fetched the first time a student actually opens that screen, which keeps the
// startup download (and every subsequent interaction) small.
const loadLoginPage = () => import('./LoginPage');
// The landing screen pulls in the motion library for its text transitions, so
// it is split out: signed-out visitors should not download that to see a form.
const loadTodayView = () => import('./TodayView');
// The signed-in chrome carries the icon set (every sidebar/header icon shares
// one tree-shaken bundle), so it too stays off the signed-out critical path.
const loadAppSidebar = () => import('./app-sidebar');
const loadSiteHeader = () => import('./site-header');
// Start the chunks the visitor will land on in parallel with boot instead of
// after the first render.
try {
  if (typeof window !== 'undefined') {
    if (window.localStorage.getItem('cachedUser')) {
      void loadTodayView();
      void loadAppSidebar();
      void loadSiteHeader();
    } else {
      void loadLoginPage();
    }
  }
} catch {
  // Storage unavailable: the lazy component loads it on demand.
}
const LoginPage = lazy(() => loadLoginPage().then((m) => ({ default: m.LoginPage })));
const TodayView = lazy(() => loadTodayView().then((m) => ({ default: m.TodayView })));
const AppSidebar = lazy(() => loadAppSidebar().then((m) => ({ default: m.AppSidebar })));
const SiteHeader = lazy(() => loadSiteHeader().then((m) => ({ default: m.SiteHeader })));
// Banners and the 404 page are conditional and share the full icon set, so they
// are split out too: an error or an offline blip should not tax the first paint.
const ErrorBanner = lazy(() => import('./ErrorBanner').then((m) => ({ default: m.ErrorBanner })));
const OfflineBanner = lazy(() => import('./OfflineBanner').then((m) => ({ default: m.OfflineBanner })));
const NotFoundView = lazy(() => import('./NotFoundView').then((m) => ({ default: m.NotFoundView })));
const loadCalendarView = () => import('./CalendarView');
const loadSchoolNoticesView = () => import('./SchoolNoticesView');
const loadExamsView = () => import('./ExamsView');
const loadRecentView = () => import('./RecentView');
const loadAllHomeworkView = () => import('./AllHomeworkView');
const loadAttachmentsView = () => import('./AttachmentsView');
const loadCompletedView = () => import('./CompletedView');
const loadClassworkView = () => import('./ClassworkView');
const loadRequestsView = () => import('./RequestsView');
const loadMessagesView = () => import('./MessagesView');
const loadSettingsView = () => import('./SettingsView');
const loadAdminView = () => import('./AdminView');
const loadTeacherView = () => import('./TeacherView');
// The dock (and its WebGPU glass renderer) is only mounted on phones, so
// desktop never downloads it.
const loadMobileNavigation = () => import('./MobileNavigation');

const CalendarView = lazy(() => loadCalendarView().then((m) => ({ default: m.CalendarView })));
const SchoolNoticesView = lazy(() => loadSchoolNoticesView().then((m) => ({ default: m.SchoolNoticesView })));
const ExamsView = lazy(() => loadExamsView().then((m) => ({ default: m.ExamsView })));
const RecentView = lazy(() => loadRecentView().then((m) => ({ default: m.RecentView })));
const AllHomeworkView = lazy(() => loadAllHomeworkView().then((m) => ({ default: m.AllHomeworkView })));
const AttachmentsView = lazy(() => loadAttachmentsView().then((m) => ({ default: m.AttachmentsView })));
const CompletedView = lazy(() => loadCompletedView().then((m) => ({ default: m.CompletedView })));
const ClassworkView = lazy(() => loadClassworkView().then((m) => ({ default: m.ClassworkView })));
const RequestsView = lazy(() => loadRequestsView().then((m) => ({ default: m.RequestsView })));
const LeaveView = lazy(() => import('./LeaveView').then((m) => ({ default: m.LeaveView })));
const MessagesView = lazy(() => loadMessagesView().then((m) => ({ default: m.MessagesView })));
const SettingsView = lazy(() => loadSettingsView().then((m) => ({ default: m.SettingsView })));
const DevelopersView = lazy(() => import('./DevelopersView').then((m) => ({ default: m.DevelopersView })));
const AdminView = lazy(() => loadAdminView().then((m) => ({ default: m.AdminView })));
const TeacherView = lazy(() => loadTeacherView().then((m) => ({ default: m.TeacherView })));
const MobileNavigation = lazy(() => loadMobileNavigation().then((m) => ({ default: m.MobileNavigation })));
const FilePreviewSidebar = lazy(() => import('./FilePreviewSidebar').then((m) => ({ default: m.FilePreviewSidebar })));
const ReconnectSchoolDialog = lazy(() => import('./ReconnectSchoolDialog').then((m) => ({ default: m.ReconnectSchoolDialog })));
const DisplayNamePrompt = lazy(() => import('./DisplayNamePrompt').then((m) => ({ default: m.DisplayNamePrompt })));
const ChangelogPanel = lazy(() => import('./ChangelogPanel').then((m) => ({ default: m.ChangelogPanel })));

/**
 * Screen chunks each role is likely to open, fetched once the browser is idle
 * after sign-in so the first tap on a tab renders immediately instead of
 * waiting on a download.
 */
const PREFETCH_BY_ROLE: Record<'student' | 'teacher' | 'admin', Array<() => Promise<unknown>>> = {
  student: [
    loadAllHomeworkView, loadMessagesView, loadClassworkView, loadRequestsView, loadCalendarView,
    loadSettingsView, loadSchoolNoticesView, loadRecentView, loadExamsView, loadAttachmentsView,
    loadCompletedView,
  ],
  teacher: [loadTeacherView, loadMessagesView, loadSettingsView],
  admin: [loadAdminView, loadSettingsView],
};

function whenIdle(callback: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(callback, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(callback, 1500);
  return () => window.clearTimeout(id);
}

/** URL paths the SPA owns; anything else is a client-side 404. */
const KNOWN_PATHS = new Set(['/', '/admin', '/teacher', '/student']);

/** Placeholder shown while a screen's code is still downloading. */
const ViewFallback: React.FC = () => (
  <div className="flex items-center justify-center py-16">
    <Ring className="size-4 text-neutral-400" />
  </div>
);

/** Placeholder while the session is verified, or while the signed-in chrome
 *  and landing screen download. Both are prefetched at boot, so this is brief. */
const BootSplash: React.FC = () => (
  <div className="min-h-screen w-full bg-[#f8f8f8] dark:bg-[#09090b] flex flex-col items-center justify-center p-4">
    <div className="flex flex-col items-center gap-3">
      <img src="/logo-mark.webp" alt="MMSS Mohali" className="w-10 h-10 object-contain" />
      <div className="flex items-center gap-2 text-xs font-medium text-neutral-500 dark:text-neutral-400 mt-2">
        <Ring className="size-3.5 text-neutral-400" />
        <span>Checking your session</span>
      </div>
    </div>
  </div>
);

export const AppShell: React.FC = () => {
  const {
    user,
    setUser,
    isAuthenticated,
    isAuthChecking,
    homework,
    lastUpdated,
    activeView,
    searchQuery,
    selectedDateFilter,
    completedMap,
    isLoading,
    isRefreshing,
    errorMessage,
    sessionStatus,
    schoolSessionExpired,
    handleSchoolReconnected,
    setActiveView,
    setSearchQuery,
    setSelectedDateFilter,
    toggleTaskCompleted,
    updateHomeworkNote,
    fetchHomework,
    login,
    logout,
    dismissError,
  } = useHomework();

  const { theme, resolvedTheme, themeId, setTheme, setThemeId } = useTheme();
  const isMobile = useIsMobile();
  const [appPreferences, setAppPreferences] = useState(readAppPreferences);
  const [isReconnectOpen, setIsReconnectOpen] = useState(false);
  const [previewFileUrl, setPreviewFileUrl] = useState<string | null>(null);
  const [previewOriginalFilename, setPreviewOriginalFilename] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [messagesUnread, setMessagesUnread] = useState(0);
  const [unseenRequestsCount, setUnseenRequestsCount] = useState(0);
  const [isMobileChatOpen, setIsMobileChatOpen] = useState(false);
  const [changelogPayload, setChangelogPayload] = useState<ChangelogPayload | null>(null);
  const [isChangelogOpen, setIsChangelogOpen] = useState(false);
  const [isChangelogLoading, setIsChangelogLoading] = useState(false);
  const [isChangelogRefreshing, setIsChangelogRefreshing] = useState(false);
  const [hasNewChangelogUpdate, setHasNewChangelogUpdate] = useState(false);
  const [settingsSection, setSettingsSection] = useState<SettingsSection | null>(null);
  const changelogAutoCheckedRef = useRef(false);
  const viewBeforeSettings = useRef<typeof activeView>('today');
  const activeViewRef = useRef(activeView);
  const handleUserChange = useCallback((updated: UserAccount) => {
    const merged = user ? { ...user, ...updated } : updated;
    setUser(merged);
    try {
      localStorage.setItem('cachedUser', JSON.stringify(merged));
    } catch {}
  }, [setUser, user]);

  const updateAppPreferences = useCallback((patch: Parameters<typeof saveAppPreferences>[1]) => {
    const next = saveAppPreferences(appPreferences, patch);
    setAppPreferences(next);
  }, [appPreferences]);

  const isAdmin = Boolean(user?.isAdmin || user?.role === 'admin' || user?.studentId === 'admin_mmss');
  const isTeacher = !isAdmin && Boolean(user?.isTeacher || user?.role === 'teacher' || user?.role === 'class_teacher');
  const appRole: AppRole = isAdmin ? 'admin' : isTeacher ? 'teacher' : 'student';
  const roleHome: ViewType = isAdmin ? 'admin-overview' : isTeacher ? 'teacher-overview' : 'today';
  const portalPath = isAdmin ? '/admin' : isTeacher ? '/teacher' : '/student';
  const isHomeworkView = new Set<ViewType>([
    'today',
    'calendar',
    'exams',
    'recent',
    'all',
    'attachments',
    'completed',
  ]).has(activeView);
  const showMobileScrollBlur =
    isMobile &&
    new Set<ViewType>([
      'today',
      'circulars',
      'important',
      'recent',
      'all',
      'attachments',
      'completed',
      'exams',
      'classwork',
      'requests',
    ]).has(activeView);

  const isViewAllowed = useCallback((view: ViewType) => {
    if (view === 'settings' || view === 'developers') return true;
    if (!SHOW_LEAVE_AND_ABSENCE && (view === 'leave' || view === 'teacher-leave')) return false;
    if (isAdmin) return view.startsWith('admin-');
    if (isTeacher) return view.startsWith('teacher-') || view === 'messages';
    return !view.startsWith('admin-') && !view.startsWith('teacher-');
  }, [isAdmin, isTeacher]);

  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    const loaders = [...PREFETCH_BY_ROLE[appRole]];
    const cancelIdle: Array<() => void> = [];
    // One chunk per idle slot keeps prefetching from competing with input.
    const next = () => {
      const loader = loaders.shift();
      if (cancelled || !loader) return;
      loader().catch(() => {}).finally(() => {
        if (!cancelled) cancelIdle.push(whenIdle(next));
      });
    };
    cancelIdle.push(whenIdle(next));
    return () => {
      cancelled = true;
      cancelIdle.forEach((cancel) => cancel());
    };
  }, [isAuthenticated, appRole]);

  useEffect(() => {
    if (!isAuthenticated || isAuthChecking) {
      if (!isAuthenticated) {
        changelogAutoCheckedRef.current = false;
        setIsChangelogOpen(false);
      }
      return;
    }
    if (changelogAutoCheckedRef.current) return;
    changelogAutoCheckedRef.current = true;

    let cancelled = false;
    setIsChangelogLoading(true);
    fetchChangelog()
      .then((payload) => {
        if (cancelled) return;
        setChangelogPayload(payload);
        const unseen = hasUnseenChangelogUpdate(payload.latestSha);
        setHasNewChangelogUpdate(unseen);
        if (unseen) {
          setIsChangelogOpen(true);
          const sha = payload.latestSha || payload.commits?.[0]?.sha;
          if (sha) {
            setDismissedChangelogSha(sha);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsChangelogLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isAuthChecking]);

  const handleCloseChangelog = useCallback(() => {
    setIsChangelogOpen(false);
    setHasNewChangelogUpdate(false);
    const sha = changelogPayload?.latestSha || changelogPayload?.commits?.[0]?.sha;
    if (sha) {
      setDismissedChangelogSha(sha);
    }
  }, [changelogPayload]);

  const handleOpenChangelog = useCallback(() => {
    setIsChangelogOpen(true);
    if (!changelogPayload) {
      setIsChangelogLoading(true);
      fetchChangelog()
        .then((payload) => {
          setChangelogPayload(payload);
        })
        .catch(() => {})
        .finally(() => setIsChangelogLoading(false));
    }
  }, [changelogPayload]);

  const handleRefreshChangelog = useCallback(() => {
    if (isChangelogRefreshing) return;
    setIsChangelogRefreshing(true);
    fetchChangelog({ force: true })
      .then((payload) => {
        setChangelogPayload(payload);
        setHasNewChangelogUpdate(hasUnseenChangelogUpdate(payload.latestSha));
      })
      .catch(() => {})
      .finally(() => setIsChangelogRefreshing(false));
  }, [isChangelogRefreshing]);

  useEffect(() => {
    const handleActiveConv = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setIsMobileChatOpen(Boolean(detail));
    };
    window.addEventListener('active_conv_changed', handleActiveConv);
    return () => window.removeEventListener('active_conv_changed', handleActiveConv);
  }, []);

  const refreshGlanceCounts = useCallback(async () => {
    if (!user) return;
    if (appRole !== 'student') {
      setMessagesUnread(0);
      setUnseenRequestsCount(0);
      return;
    }
    try {
      const [convs, reqs] = await Promise.all([
        messagingService.getConversations(user.studentId),
        requestService.getRequests(user.section),
      ]);
      // Count conversations with unread mail, not total unread messages.
      const unreadChats = (convs || []).filter(
        (c: { unreadCount?: number }) => (c.unreadCount || 0) > 0
      ).length;
      setMessagesUnread(unreadChats);
      const unseenRequests = (reqs || []).filter(
        (r: { status?: string; isOwner?: boolean; isSeen?: boolean }) =>
          r.status === 'open' && !r.isOwner && r.isSeen === false
      );
      if (activeViewRef.current === 'requests') {
        setUnseenRequestsCount(0);
        requestService.markSeen(unseenRequests.map((request: { id: string }) => request.id)).then(() => {
          window.dispatchEvent(new CustomEvent('requests_seen_changed'));
          window.dispatchEvent(new CustomEvent('notifications_unread_changed'));
        }).catch(() => {});
      } else {
        setUnseenRequestsCount(unseenRequests.length);
      }
    } catch {
      // Glance counts are best-effort.
    }
  }, [user, appRole]);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    refreshGlanceCounts();
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshGlanceCounts();
    }, 20000);
    const onUnreadChanged = () => refreshGlanceCounts();
    const onRequestsSeen = () => setUnseenRequestsCount(0);
    // Polling pauses while hidden, so catch up as soon as the tab is back.
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshGlanceCounts();
    };
    window.addEventListener('messages_unread_changed', onUnreadChanged);
    window.addEventListener('requests_seen_changed', onRequestsSeen);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('messages_unread_changed', onUnreadChanged);
      window.removeEventListener('requests_seen_changed', onRequestsSeen);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // Deliberately not keyed on activeView: the badge counts are the same on
    // every screen, and re-running this on navigation made each click wait for
    // two network requests before the new view could settle.
  }, [isAuthenticated, user, refreshGlanceCounts]);

  useKeyboardShortcuts({
    onSearchFocus: () => {
      if (!isAuthenticated || appRole !== 'student') return;
      setActiveView('all');
      setTimeout(() => {
        const searchInput = document.querySelector('input[type="search"]') as HTMLInputElement;
        if (searchInput) searchInput.focus();
      }, 50);
    },
    onRefresh: () => {
      if (isAuthenticated && appRole === 'student') fetchHomework(true);
    },
    onViewChange: (view) => {
      if (isAuthenticated && isViewAllowed(view)) {
        setActiveView(view);
      }
    },
  });

  const handleOpenSettings = () => handleViewChange('settings');

  const handleLeaveSettings = useCallback(() => {
    setSettingsSection(null);
    setActiveView(viewBeforeSettings.current === 'settings' ? roleHome : viewBeforeSettings.current);
  }, [roleHome, setActiveView]);

  const handleViewChange = useCallback((view: typeof activeView) => {
    if (!isViewAllowed(view)) {
      setSettingsSection(null);
      setActiveView(roleHome);
      return;
    }
    if (view === 'requests') {
      setUnseenRequestsCount(0);
      requestService.markSeen().then(() => {
        window.dispatchEvent(new CustomEvent('requests_seen_changed'));
        window.dispatchEvent(new CustomEvent('notifications_unread_changed'));
      }).catch(() => {});
    }
    if (view === 'settings') {
      setSettingsSection(null);
      if (activeView !== 'settings') viewBeforeSettings.current = activeView;
    } else {
      setSettingsSection(null);
    }
    // A transition keeps the current screen on display while a not-yet-loaded
    // screen downloads, instead of blanking the page to a spinner.
    startTransition(() => setActiveView(view));
  }, [activeView, isViewAllowed, roleHome, setActiveView]);

  useEffect(() => {
    if (isAuthChecking || isAuthenticated) return;
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (currentPath === '/admin' || currentPath === '/teacher' || currentPath === '/student') {
      window.history.replaceState({}, '', '/');
    }
  }, [isAuthChecking, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || isAuthChecking || !user) return;
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (currentPath === '/' || ['/admin', '/teacher', '/student'].includes(currentPath)) {
      if (currentPath !== portalPath) {
        window.history.replaceState({}, '', portalPath);
      }
    }
    if (!isViewAllowed(activeView)) {
      setActiveView(roleHome);
    }
  }, [portalPath, activeView, isAuthenticated, isAuthChecking, user, setActiveView, isViewAllowed, roleHome]);

  const handleOpenPreview = (url: string, filename?: string) => {
    setPreviewFileUrl(url);
    setPreviewOriginalFilename(filename || null);
  };

  const handleClosePreview = () => {
    setPreviewFileUrl(null);
    setPreviewOriginalFilename(null);
  };

  const handleNavigate = useCallback((view: string) => {
    if (view.startsWith('messages:')) {
      if (!isViewAllowed('messages')) {
        setActiveView(roleHome);
        return;
      }
      const targetConvId = view.slice('messages:'.length).trim();
      if (targetConvId) {
        setPendingMessageOpen({ conversationId: targetConvId });
      }
      setActiveView('messages');
      if (targetConvId) {
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('open_conversation', {
              detail: { conversationId: targetConvId },
            })
          );
        }, 80);
      }
      return;
    }
    handleViewChange(view as ViewType);
  }, [isViewAllowed, roleHome, setActiveView, handleViewChange]);

  const fetchUnreadCount = useCallback(async () => {
    try {
      if (!user) return;
      setUnreadCount(await notificationService.getUnreadCount());
    } catch {}
  }, [user]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!appPreferences.inAppNotifications) {
      setUnreadCount(0);
      return;
    }
    fetchUnreadCount();
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') fetchUnreadCount();
    }, 20000);
    const onUnreadChanged = () => fetchUnreadCount();
    const onVisible = () => {
      if (document.visibilityState === 'visible') fetchUnreadCount();
    };
    window.addEventListener('messages_unread_changed', onUnreadChanged);
    window.addEventListener('notifications_unread_changed', onUnreadChanged);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('messages_unread_changed', onUnreadChanged);
      window.removeEventListener('notifications_unread_changed', onUnreadChanged);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [appPreferences.inAppNotifications, isAuthenticated, fetchUnreadCount]);

  const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/';
  if (!KNOWN_PATHS.has(normalizedPath)) {
    return (
      <Suspense fallback={null}>
        <NotFoundView />
      </Suspense>
    );
  }

  if (isAuthChecking) {
    return <BootSplash />;
  }

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<div className="min-h-screen w-full bg-[#f8f8f8] dark:bg-[#09090b]" />}>
        <LoginPage
          onLogin={login}
          isLoading={isLoading}
          errorMessage={errorMessage}
          onDismissError={dismissError}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<BootSplash />}>
      <SidebarProvider defaultOpen={true}>
        <AppSidebar
        activeView={activeView}
        onViewChange={handleViewChange}
        user={user}
        sessionStatus={sessionStatus}
        onLogout={logout}
        onRefresh={() => fetchHomework(true)}
        isLoading={isLoading || isRefreshing}
      />

      <SidebarInset className={cn("bg-[#f8f8f8]/50 dark:bg-[#09090b]", activeView === 'messages' && "h-dvh max-h-dvh overflow-hidden flex flex-col")}>
        <SiteHeader
          activeView={activeView}
          role={appRole}
          subPageLabel={activeView === 'settings' && settingsSection ? SETTINGS_SECTION_TITLES[settingsSection] : null}
          theme={resolvedTheme}
          onThemeChange={setTheme}
          onRefresh={() => fetchHomework(true)}
          onOpenSettings={handleOpenSettings}
          isLoading={isLoading || isRefreshing}
          unreadCount={unreadCount}
          showNotifications={appPreferences.inAppNotifications}
          onNavigate={handleNavigate}
          onUnreadCountChange={setUnreadCount}
          onOpenChangelog={handleOpenChangelog}
          hasNewChangelogUpdate={hasNewChangelogUpdate}
          chatOpen={activeView === 'messages' && isMobileChatOpen}
          onChatBack={() => window.dispatchEvent(new CustomEvent('mobile_chat_back'))}
          onChatMore={() => window.dispatchEvent(new CustomEvent('mobile_chat_more'))}
        />

        <Suspense fallback={<ViewFallback />}>
        <main
          key={activeView}
          className={cn(
            // Fade + blur, no positional shift.
            "view-swipe-enter motion-reduce:animate-none",
            "flex-1 w-full min-w-0 mx-auto min-h-0 overflow-x-hidden [scrollbar-gutter:stable]",
            activeView === 'messages'
              ? "relative h-dvh md:h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] p-0 max-w-none flex flex-col overflow-hidden"
              : cn(
                  activeView === 'calendar' ? "max-w-[1400px]" : "max-w-[1100px]",
                  "px-4 sm:px-6 lg:px-8 pt-[calc(4rem+env(safe-area-inset-top))] pb-[var(--mobile-nav-clearance,calc(6.5rem+env(safe-area-inset-bottom)))] md:py-6 md:pb-10 space-y-6"
                )
          )}
        >
          {user && !isAdmin && !isTeacher && !user.displayName && (
            <DisplayNamePrompt onSaved={handleUserChange} />
          )}
          {errorMessage && isHomeworkView && (
            <ErrorBanner
              message={errorMessage}
              isSchoolSessionExpired={schoolSessionExpired}
              onRetry={() => fetchHomework(true)}
              onReconnect={() => setIsReconnectOpen(true)}
            />
          )}

          {activeView !== 'messages' && <OfflineBanner />}
          {activeView === 'messages' && (
            <OfflineBanner className="mx-3 mt-2 shrink-0" />
          )}

          {activeView === 'today' && (
            <TodayView
              homework={homework}
              isLoading={isLoading}
              isRefreshing={isRefreshing}
              onRefresh={(force) => fetchHomework(force)}
              lastUpdated={lastUpdated}
              completedMap={completedMap}
              onToggleCompleted={toggleTaskCompleted}
              onUpdateNote={updateHomeworkNote}
              onOpenPreview={handleOpenPreview}
              displayName={user?.displayName}
              studentId={user?.studentId}
              hasHomeworkError={Boolean(errorMessage)}
              unreadMessages={messagesUnread}
              openRequests={unseenRequestsCount}
              onNavigate={(view: ViewType) => handleViewChange(view)}
            />
          )}
          {activeView === 'classwork' && (
            <ClassworkView
              userSection={user?.section}
              onOpenPreview={handleOpenPreview}
            />
          )}

          {activeView === 'requests' && (
            <RequestsView
              userSection={user?.section}
              onNavigate={(v) => handleNavigate(v)}
            />
          )}
          {activeView === 'leave' && <LeaveView />}

          {activeView === 'messages' && (
            <div className="flex-1 min-h-0">
              <MessagesView userSection={user?.section} currentStudentId={user?.studentId} role={appRole} />
            </div>
          )}

          {activeView === 'calendar' && (
            <CalendarView
              homework={homework}
              isLoading={isLoading}
              isRefreshing={isRefreshing}
              onRefresh={(force) => fetchHomework(force)}
              completedMap={completedMap}
              onToggleCompleted={toggleTaskCompleted}
              onUpdateNote={updateHomeworkNote}
              onOpenPreview={handleOpenPreview}
            />
          )}

          {(activeView === 'circulars' || activeView === 'important') && (
            <SchoolNoticesView
              kind={activeView}
              onOpenPreview={handleOpenPreview}
            />
          )}

          {activeView === 'exams' && (
            <ExamsView
              homework={homework}
              isLoading={isLoading}
              isRefreshing={isRefreshing}
              onRefresh={(force) => fetchHomework(force)}
              completedMap={completedMap}
              onToggleCompleted={toggleTaskCompleted}
              onUpdateNote={updateHomeworkNote}
              onOpenPreview={handleOpenPreview}
            />
          )}

          {activeView === 'recent' && (
            <RecentView
              homework={homework}
              isLoading={isLoading}
              isRefreshing={isRefreshing}
              onRefresh={(force) => fetchHomework(force)}
              completedMap={completedMap}
              onToggleCompleted={toggleTaskCompleted}
              onUpdateNote={updateHomeworkNote}
              onOpenPreview={handleOpenPreview}
            />
          )}

          {activeView === 'all' && (
            <AllHomeworkView
              homework={homework}
              isLoading={isLoading}
              isRefreshing={isRefreshing}
              onRefresh={(force) => fetchHomework(force)}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedDateFilter={selectedDateFilter}
              onDateFilterChange={setSelectedDateFilter}
              completedMap={completedMap}
              onToggleCompleted={toggleTaskCompleted}
              onUpdateNote={updateHomeworkNote}
              onOpenPreview={handleOpenPreview}
              userSection={user?.section}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'attachments' && (
            <AttachmentsView
              homework={homework}
              isLoading={isLoading}
              isRefreshing={isRefreshing}
              onRefresh={(force) => fetchHomework(force)}
              completedMap={completedMap}
              onToggleCompleted={toggleTaskCompleted}
              onUpdateNote={updateHomeworkNote}
              onOpenPreview={handleOpenPreview}
            />
          )}

          {activeView === 'completed' && (
            <CompletedView
              homework={homework}
              isLoading={isLoading}
              isRefreshing={isRefreshing}
              onRefresh={(force?: boolean) => { fetchHomework(force); }}
              completedMap={completedMap}
              onToggleCompleted={toggleTaskCompleted}
              onUpdateNote={updateHomeworkNote}
              onOpenPreview={handleOpenPreview}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              user={user}
              onLogout={logout}
              onUserChange={handleUserChange}
              sessionStatus={sessionStatus}
              schoolSessionExpired={schoolSessionExpired}
              onReconnect={() => setIsReconnectOpen(true)}
              theme={theme}
              onThemeChange={setTheme}
              resolvedTheme={resolvedTheme}
              themeId={themeId}
              onThemeIdChange={setThemeId}
              autoRefreshMinutes={appPreferences.autoRefreshMinutes}
              onAutoRefreshChange={(autoRefreshMinutes) => updateAppPreferences({ autoRefreshMinutes })}
              inAppNotifications={appPreferences.inAppNotifications}
              onInAppNotificationsChange={(inAppNotifications) => updateAppPreferences({ inAppNotifications })}
              onBack={handleLeaveSettings}
              onSecuritySignOut={logout}
              onOpenChangelog={handleOpenChangelog}
              hasNewChangelogUpdate={hasNewChangelogUpdate}
              activeSection={settingsSection}
              onSectionChange={setSettingsSection}
            />
          )}

          {activeView === 'developers' && <DevelopersView />}
          {activeView.startsWith('admin-') && (
            <AdminView activeSubView={activeView} onNavigate={handleViewChange} />
          )}
          {activeView.startsWith('teacher-') && (
            <TeacherView activeSubView={activeView} onNavigate={handleViewChange} onOpenPreview={handleOpenPreview} />
          )}
        </main>
        </Suspense>

        <WindowProgressiveBlur enabled={showMobileScrollBlur} viewKey={activeView} />

        {isMobile && !(activeView === 'messages' && isMobileChatOpen) && (
          <Suspense fallback={null}>
            <MobileNavigation
              activeView={activeView}
              onViewChange={handleViewChange}
              role={appRole}
              messagesUnread={messagesUnread}
              openRequests={unseenRequestsCount}
            />
          </Suspense>
        )}

        {isReconnectOpen && (
          <Suspense fallback={null}>
            <ReconnectSchoolDialog
              isOpen={isReconnectOpen}
              studentId={user?.studentId}
              onClose={() => setIsReconnectOpen(false)}
              onReconnected={handleSchoolReconnected}
            />
          </Suspense>
        )}

        <Suspense fallback={null}>
          <FilePreviewSidebar
            fileUrl={previewFileUrl}
            onClose={handleClosePreview}
            originalFilename={previewOriginalFilename}
          />
        </Suspense>

        {isChangelogOpen && (
          <Suspense fallback={null}>
            <ChangelogPanel
              isOpen={isChangelogOpen}
              onClose={handleCloseChangelog}
              payload={changelogPayload}
              isLoading={isChangelogLoading}
              isRefreshing={isChangelogRefreshing}
              hasUnseenUpdate={hasNewChangelogUpdate}
              onRefresh={handleRefreshChangelog}
            />
          </Suspense>
        )}
      </SidebarInset>
      </SidebarProvider>
    </Suspense>
  );
};

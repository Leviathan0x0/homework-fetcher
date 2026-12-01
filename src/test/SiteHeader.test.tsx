import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SiteHeader } from '../components/site-header';
import { SidebarProvider } from '../components/ui/sidebar';

vi.mock('../hooks/usePWAInstall', () => ({
  usePWAInstall: () => ({
    canInstall: false,
    isInstalled: false,
    install: vi.fn(),
  }),
}));

describe('SiteHeader mobile pill layout', () => {
  it('keeps a single floating pill on mobile and the full bar on desktop', () => {
    render(
      <SidebarProvider>
        <SiteHeader
          activeView="today"
          role="student"
          theme="light"
          onThemeChange={vi.fn()}
          onRefresh={vi.fn()}
          onOpenSettings={vi.fn()}
          isLoading={false}
          unreadCount={2}
          showNotifications={true}
          onNavigate={vi.fn()}
          onUnreadCountChange={vi.fn()}
        />
      </SidebarProvider>
    );

    const header = screen.getByRole('banner');
    expect(header.className).toContain('max-md:fixed');
    expect(header.className).toContain('max-md:pointer-events-none');
    expect(header.className).not.toMatch(/(?:^|\s)border-b(?:\s|$)/);
    expect(header.className).not.toMatch(/(?:^|\s)bg-white\/80(?:\s|$)/);
    expect(header.className).toContain('md:border-b');
    expect(header.className).toContain('md:backdrop-blur-2xl');

    const sidebarTriggers = screen.getAllByRole('button', { name: /toggle sidebar/i });
    expect(sidebarTriggers).toHaveLength(2);
    const mobileTriggerPill = sidebarTriggers.find((btn) =>
      btn.parentElement?.className.includes('md:hidden')
    )?.parentElement;
    const desktopTriggerWrap = sidebarTriggers.find((btn) =>
      btn.parentElement?.className.includes('md:flex')
    )?.parentElement;
    expect(mobileTriggerPill?.className).toContain('rounded-full');
    expect(desktopTriggerWrap?.className).toContain('hidden');

    const notificationsButton = screen.getByRole('button', { name: /notifications/i });
    const themeButton = screen.getByRole('button', { name: /toggle theme/i });
    const settingsButton = screen.getByRole('button', { name: /settings/i });

    const secondaryActions = screen.getByTestId('site-header-secondary-actions');
    const rightPill = secondaryActions.parentElement as HTMLElement;
    expect(rightPill).toContainElement(notificationsButton);
    expect(rightPill).toContainElement(themeButton);
    expect(rightPill).toContainElement(settingsButton);
    expect(rightPill.className).toContain('max-md:rounded-full');
    expect(rightPill.className).toContain('max-md:pointer-events-auto');
    expect(settingsButton.className).not.toContain('max-[350px]:hidden');
  });

  it('opens notifications as a viewport-bound panel outside the mobile pill', async () => {
    render(
      <SidebarProvider>
        <SiteHeader
          activeView="today"
          role="student"
          theme="light"
          onThemeChange={vi.fn()}
          onRefresh={vi.fn()}
          onOpenSettings={vi.fn()}
          isLoading={false}
          unreadCount={1}
          showNotifications={true}
          onNavigate={vi.fn()}
          onUnreadCountChange={vi.fn()}
        />
      </SidebarProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /notifications/i }));
    const panel = (await screen.findByText('Notifications')).closest('.fixed') as HTMLElement;

    // Portaled to the body so the scaled mobile pill cannot trap it, and
    // bounded by the viewport on phones instead of overflowing the left edge.
    expect(panel.parentElement).toBe(document.body);
    expect(panel.className).toContain('left-3.5');
    expect(panel.className).toContain('right-3.5');
    expect(panel.className).toContain('md:right-[var(--notif-right)]');
  });

  it('shows the mobile sidebar pill on the Messages inbox and hides it only when a chat is open', () => {
    const onChatBack = vi.fn();
    const onChatMore = vi.fn();
    const { rerender } = render(
      <SidebarProvider>
        <SiteHeader
          activeView="messages"
          role="student"
          theme="light"
          onThemeChange={vi.fn()}
          onRefresh={vi.fn()}
          onOpenSettings={vi.fn()}
          isLoading={false}
          unreadCount={0}
          showNotifications={false}
          onNavigate={vi.fn()}
          onUnreadCountChange={vi.fn()}
          chatOpen={false}
          onChatBack={onChatBack}
          onChatMore={onChatMore}
        />
      </SidebarProvider>
    );

    const triggersOnInbox = screen.getAllByRole('button', { name: /toggle sidebar/i });
    expect(triggersOnInbox).toHaveLength(2);
    expect(
      triggersOnInbox.some((btn) => btn.parentElement?.className.includes('md:hidden'))
    ).toBe(true);
    expect(screen.queryByRole('button', { name: 'Back to conversations' })).not.toBeInTheDocument();

    rerender(
      <SidebarProvider>
        <SiteHeader
          activeView="messages"
          role="student"
          theme="light"
          onThemeChange={vi.fn()}
          onRefresh={vi.fn()}
          onOpenSettings={vi.fn()}
          isLoading={false}
          unreadCount={0}
          showNotifications={false}
          onNavigate={vi.fn()}
          onUnreadCountChange={vi.fn()}
          chatOpen={true}
          onChatBack={onChatBack}
          onChatMore={onChatMore}
        />
      </SidebarProvider>
    );

    const secondaryActions = screen.getByTestId('site-header-secondary-actions');
    const back = screen.getByRole('button', { name: 'Back to conversations' });
    const leftPill = back.parentElement as HTMLElement;
    const more = screen.getByRole('button', { name: 'Conversation options' });
    const rightPill = more.parentElement as HTMLElement;

    expect(rightPill).not.toContainElement(back);
    expect(leftPill).toContainElement(back);
    expect(leftPill.className).toContain('md:hidden');
    expect(leftPill.className).toContain('rounded-full');
    expect(rightPill).toContainElement(more);
    expect(more.className).toContain('md:hidden');
    expect(secondaryActions.className).toContain('max-md:opacity-0');
    expect(secondaryActions.className).toContain('max-md:blur-[6px]');
    expect(secondaryActions.className).toContain('max-md:max-w-0');
    // Mobile sidebar trigger pill is hidden once a chat is open and back takes its place.
    const triggersInChat = screen.getAllByRole('button', { name: /toggle sidebar/i });
    expect(triggersInChat).toHaveLength(1);
    expect(triggersInChat[0].parentElement?.className).toContain('md:flex');
    fireEvent.click(back);
    fireEvent.click(more);
    expect(onChatBack).toHaveBeenCalledOnce();
    expect(onChatMore).toHaveBeenCalledOnce();
  });

  it('shows the What\'s new button only while there is an unseen changelog update', () => {
    const renderHeader = (hasNewChangelogUpdate: boolean) => (
      <SidebarProvider>
        <SiteHeader
          activeView="today"
          role="student"
          theme="light"
          onThemeChange={vi.fn()}
          onRefresh={vi.fn()}
          onOpenSettings={vi.fn()}
          isLoading={false}
          unreadCount={0}
          showNotifications={false}
          onNavigate={vi.fn()}
          onUnreadCountChange={vi.fn()}
          onOpenChangelog={vi.fn()}
          hasNewChangelogUpdate={hasNewChangelogUpdate}
        />
      </SidebarProvider>
    );

    const { rerender } = render(renderHeader(true));
    expect(screen.getByRole('button', { name: "What's new" })).toHaveTextContent("What's new");

    rerender(renderHeader(false));
    expect(screen.queryByRole('button', { name: "What's new" })).not.toBeInTheDocument();
  });

  it('renders non-clickable section labels, centered chevron separators, and clickable parent crumbs without Student Portal text', () => {
    const onNavigate = vi.fn();
    render(
      <SidebarProvider>
        <SiteHeader
          activeView="settings"
          role="student"
          subPageLabel="Appearance"
          theme="light"
          onThemeChange={vi.fn()}
          onRefresh={vi.fn()}
          onOpenSettings={vi.fn()}
          isLoading={false}
          unreadCount={0}
          showNotifications={false}
          onNavigate={onNavigate}
          onUnreadCountChange={vi.fn()}
        />
      </SidebarProvider>
    );

    const breadcrumbNav = screen.getByRole('navigation', { name: 'breadcrumb' });
    expect(within(breadcrumbNav).queryByText('Student Portal')).toBeNull();

    const sectionLabel = within(breadcrumbNav).getByText('Account');
    const settingsButton = within(breadcrumbNav).getByRole('button', { name: 'Settings' });
    const currentPage = within(breadcrumbNav).getByText('Appearance');
    const separators = breadcrumbNav.querySelectorAll('[data-slot="breadcrumb-separator"]');

    expect(sectionLabel.tagName).toBe('SPAN');
    expect(sectionLabel.closest('button')).toBeNull();
    expect(currentPage.closest('[data-slot="breadcrumb-page"]')).toHaveAttribute('aria-current', 'page');
    expect(separators).toHaveLength(2);
    separators.forEach((sep) => {
      expect(sep.className).toContain('inline-flex');
      expect(sep.className).toContain('items-center');
      expect(sep.querySelector('svg.lucide-chevron-right')).toBeInTheDocument();
    });

    fireEvent.click(settingsButton);
    expect(onNavigate).toHaveBeenCalledWith('settings');
  });

  it('applies a staggered progressive blur transition only to changed breadcrumb labels', () => {
    const { rerender } = render(
      <SidebarProvider>
        <SiteHeader
          activeView="recent"
          role="student"
          theme="light"
          onThemeChange={vi.fn()}
          onRefresh={vi.fn()}
          onOpenSettings={vi.fn()}
          isLoading={false}
          unreadCount={0}
          showNotifications={false}
          onNavigate={vi.fn()}
          onUnreadCountChange={vi.fn()}
        />
      </SidebarProvider>
    );

    const breadcrumbNav = screen.getByRole('navigation', { name: 'breadcrumb' });
    expect(within(breadcrumbNav).getByText('Library')).not.toHaveClass('breadcrumb-blur-enter');
    expect(within(breadcrumbNav).getByText('Recent')).not.toHaveClass('breadcrumb-blur-enter');

    rerender(
      <SidebarProvider>
        <SiteHeader
          activeView="all"
          role="student"
          theme="light"
          onThemeChange={vi.fn()}
          onRefresh={vi.fn()}
          onOpenSettings={vi.fn()}
          isLoading={false}
          unreadCount={0}
          showNotifications={false}
          onNavigate={vi.fn()}
          onUnreadCountChange={vi.fn()}
        />
      </SidebarProvider>
    );

    // Section stayed "Library" so it remains still; active tab changed to "Search" so it blurs in.
    expect(within(breadcrumbNav).getByText('Library')).not.toHaveClass('breadcrumb-blur-enter');
    const entering = within(breadcrumbNav).getByText('Search');
    expect(entering).toHaveClass('breadcrumb-blur-enter');
    expect(entering).toHaveStyle({ animationDelay: '45ms' });

    const exiting = breadcrumbNav.querySelector('.breadcrumb-blur-exit');
    expect(exiting).toHaveTextContent('Recent');
    expect(exiting).toHaveAttribute('aria-hidden', 'true');
  });
});

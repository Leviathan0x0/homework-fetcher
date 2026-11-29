import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ProgressiveBlur } from '../components/ui/progressive-blur';
import { MessagesView } from '../components/MessagesView';

vi.mock('../services/api', () => ({
  messagingService: {
    getCachedConversations: () => [
      {
        id: 'conv-1',
        type: 'dm',
        muted: true,
        unreadCount: 0,
        lastMessagePreview: 'Hi there',
        lastMessageAt: new Date().toISOString(),
        otherUser: {
          id: 'u-2',
          studentId: 'STU999',
          displayName: 'Riya',
          section: '10-A',
        },
      },
      {
        id: 'conv-2',
        type: 'dm',
        muted: false,
        unreadCount: 1,
        lastMessagePreview: 'Notes?',
        lastMessageAt: new Date().toISOString(),
        otherUser: {
          id: 'u-3',
          studentId: 'STU888',
          displayName: 'Aarav',
          section: '10-A',
        },
      },
    ],
    getConversations: () =>
      Promise.resolve([
        {
          id: 'conv-1',
          type: 'dm',
          muted: true,
          unreadCount: 0,
          lastMessagePreview: 'Hi there',
          lastMessageAt: new Date().toISOString(),
          otherUser: {
            id: 'u-2',
            studentId: 'STU999',
            displayName: 'Riya',
            section: '10-A',
          },
        },
        {
          id: 'conv-2',
          type: 'dm',
          muted: false,
          unreadCount: 1,
          lastMessagePreview: 'Notes?',
          lastMessageAt: new Date().toISOString(),
          otherUser: {
            id: 'u-3',
            studentId: 'STU888',
            displayName: 'Aarav',
            section: '10-A',
          },
        },
      ]),
    getMessages: () => Promise.resolve([]),
    markAsRead: () => Promise.resolve(),
  },
  homeworkService: {
    getHomework: () => Promise.resolve({ items: [] }),
  },
}));

describe('ProgressiveBlur', () => {
  it('renders multiple stacked backdrop-filter and mask-image layers and toggles visibility', () => {
    const { rerender } = render(<ProgressiveBlur position="bottom" visible={true} />);
    const container = screen.getByTestId('progressive-blur-bottom');
    expect(container).toHaveAttribute('data-visible', 'true');
    expect(container.className).toContain('opacity-100');

    const layers = container.querySelectorAll('[data-blur-layer]');
    expect(layers.length).toBe(5);
    expect(layers[0]).toHaveAttribute('data-blur-layer', '1');
    expect(layers[4]).toHaveAttribute('data-blur-layer', '15');

    rerender(<ProgressiveBlur position="bottom" visible={false} />);
    expect(screen.getByTestId('progressive-blur-bottom')).toHaveAttribute('data-visible', 'false');
    expect(screen.getByTestId('progressive-blur-bottom').className).toContain('opacity-0');
  });
});

describe('MessagesView UI refinements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses crossed bell icon for muted chats and Mute action, and renders desktop three-dots pill without divider', async () => {
    render(<MessagesView currentStudentId="STU111" userSection="10-A" />);

    const riyaRow = screen.getByText('Riya').closest('button');
    expect(riyaRow).toBeInTheDocument();
    // Muted conversation row uses BellOff2 crossed bell SVG
    expect(riyaRow?.innerHTML).toContain('M2.53033 1.46967');

    // Open unmuted conversation (Aarav)
    fireEvent.click(screen.getByText('Aarav'));

    await waitFor(() => {
      const optionsBtn = screen.getByRole('button', { name: 'Conversation options' });
      expect(optionsBtn).toBeInTheDocument();
      expect(optionsBtn.className).toContain('md:inline-flex');
      expect(optionsBtn.className).toContain('rounded-full');
    });

    // No desktop divider below PFP
    const aaravMatches = screen.getAllByText('Aarav');
    const threadPill = aaravMatches[aaravMatches.length - 1];
    const headerBanner = threadPill.closest('div')?.parentElement?.parentElement;
    expect(headerBanner?.className ?? '').not.toContain('md:border-b');

    // Open desktop options menu and verify Mute uses crossed bell (BellOff2)
    fireEvent.click(screen.getByRole('button', { name: 'Conversation options' }));
    const muteButton = screen.getByRole('button', { name: 'Mute' });
    expect(muteButton.innerHTML).toContain('M2.53033 1.46967');
  });
});

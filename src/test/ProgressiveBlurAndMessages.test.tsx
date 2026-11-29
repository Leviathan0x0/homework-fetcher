import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ProgressiveBlur } from '../components/ui/progressive-blur';
import { MessagesView } from '../components/MessagesView';

const { pinHomeworkMock, getSectionMembersMock } = vi.hoisted(() => ({
  pinHomeworkMock: vi.fn(() => Promise.resolve({ pinnedHomework: null })),
  getSectionMembersMock: vi.fn(() =>
    Promise.resolve({
      members: [
        { id: 'u-2', studentId: 'STU999', displayName: 'Jiya', section: '9-F' },
      ],
    })
  ),
}));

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
      {
        id: 'conv-3',
        type: 'section',
        section: '9-F',
        muted: false,
        unreadCount: 0,
        pinnedHomeworkId: 'hw-1',
        pinnedHomework: {
          id: 'hw-1',
          subject: 'Mathematics',
          date: 'Nov 29',
          content: 'Solve chapter 5',
          attachmentUrl: 'https://example.com/hw.pdf',
        },
        lastMessagePreview: 'Group ping',
        lastMessageAt: new Date().toISOString(),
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
        {
          id: 'conv-3',
          type: 'section',
          section: '9-F',
          muted: false,
          unreadCount: 0,
          pinnedHomeworkId: 'hw-1',
          pinnedHomework: {
            id: 'hw-1',
            subject: 'Mathematics',
            date: 'Nov 29',
            content: 'Solve chapter 5',
            attachmentUrl: 'https://example.com/hw.pdf',
          },
          lastMessagePreview: 'Group ping',
          lastMessageAt: new Date().toISOString(),
        },
      ]),
    getMessages: () => Promise.resolve([]),
    markAsRead: () => Promise.resolve(),
    pinHomework: pinHomeworkMock,
    getSectionMembers: getSectionMembersMock,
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

    // Open muted conversation (Riya) and check muted indicator next to class
    fireEvent.click(screen.getByText('Riya'));
    await waitFor(() => {
      expect(screen.getByLabelText('Muted')).toBeInTheDocument();
      const subtitle = screen.getByLabelText('Muted').parentElement;
      expect(subtitle).toHaveTextContent('10-A');
      expect(subtitle).toHaveTextContent('•');
    });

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

  it('renders floating pinned homework pill below group header and opens members list when clicking group header', async () => {
    render(<MessagesView currentStudentId="STU111" userSection="9-F" />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Class 9-F' }));

    await waitFor(() => {
      expect(screen.getByText('Mathematics')).toBeInTheDocument();
    });
    expect(screen.queryByText('Pinned homework in this chat')).not.toBeInTheDocument();
    const openPdfLink = screen.getByRole('link', { name: 'Open PDF' });
    expect(openPdfLink).toHaveAttribute('href', 'https://example.com/hw.pdf');
    expect(openPdfLink.querySelector('svg')).toBeNull();
    expect(screen.getByRole('button', { name: 'Unpin homework' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'View Class 9-F members' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Class 9-F' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Message Jiya' })).toBeInTheDocument();
    });

    const closeMembersBtn = screen.getByRole('button', { name: 'Close classmates list' });
    expect(closeMembersBtn.className).toContain('-mt-1.5');
    fireEvent.click(screen.getByRole('button', { name: 'Unpin homework' }));
    await waitFor(() => {
      expect(pinHomeworkMock).toHaveBeenCalledWith('conv-3', null);
    });
  });
});

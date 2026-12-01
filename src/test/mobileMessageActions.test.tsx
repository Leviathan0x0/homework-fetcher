import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MessagesView, MessageRow } from '../components/MessagesView';

const { deleteMessageMock, deleteMessagesMock, deleteConversationMock } = vi.hoisted(() => ({
  deleteMessageMock: vi.fn(() => Promise.resolve()),
  deleteMessagesMock: vi.fn((ids: string[]) =>
    Promise.resolve({ success: true, deletedIds: ids, deletedCount: ids.length })
  ),
  deleteConversationMock: vi.fn(() => Promise.resolve()),
}));

const now = new Date().toISOString();
const conversation = {
  id: 'conv-1',
  type: 'dm' as const,
  muted: false,
  unreadCount: 0,
  lastMessagePreview: 'mobile actions',
  lastMessageAt: now,
  otherUser: { id: 'u-2', studentId: 'STU999', displayName: 'Riya', section: '10-A' },
};

const messages = [
  {
    id: 'm-1',
    conversationId: 'conv-1',
    senderId: 'u-1',
    senderName: 'Me',
    content: 'my message',
    createdAt: now,
    isMine: true,
  },
  {
    id: 'm-2',
    conversationId: 'conv-1',
    senderId: 'u-2',
    senderName: 'Riya',
    content: 'their message',
    createdAt: now,
    isMine: false,
  },
  {
    id: 'm-3',
    conversationId: 'conv-1',
    senderId: 'u-1',
    senderName: 'Me',
    content: 'second mine',
    createdAt: now,
    isMine: true,
  },
];

vi.mock('../services/api', () => ({
  messagingService: {
    getCachedConversations: () => [conversation],
    getConversations: () => Promise.resolve([conversation]),
    getMessages: () => Promise.resolve(messages),
    markAsRead: () => Promise.resolve(),
    deleteMessage: deleteMessageMock,
    deleteMessages: deleteMessagesMock,
    deleteConversation: deleteConversationMock,
    pinHomework: () => Promise.resolve({ pinnedHomework: null }),
    getSectionMembers: () => Promise.resolve({ members: [] }),
  },
  homeworkService: {
    getHomework: () => Promise.resolve({ items: [] }),
  },
}));

describe('mobile message actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    // Use reduced motion in jsdom so BlurTransition doesn't wait on CSS/WAAPI exit timers.
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string): MediaQueryList => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }));
  });

  it('keeps message actions hidden on mobile until a message is tapped, then shows Reply and Delete only for that message', async () => {
    render(<MessagesView currentStudentId="STU111" userSection="10-A" />);

    fireEvent.click(screen.getByText('Riya'));
    await waitFor(() => expect(screen.getByText('my message')).toBeInTheDocument());
    expect(screen.getByText('their message')).toBeInTheDocument();

    // Idle state: mobile actions are collapsed & hidden with a smooth transition wrapper.
    const idleReplies = screen.getAllByRole('button', { name: 'Reply to message' });
    expect(idleReplies).toHaveLength(3);
    for (const btn of idleReplies) {
      const actionsWrap = btn.closest('[data-message-actions]');
      expect(actionsWrap).toHaveAttribute('data-open', 'false');
      expect(actionsWrap?.className).toContain('grid-rows-[0fr]');
      expect(actionsWrap?.className).toContain('transition-');
    }
    const idleDeletes = screen.getAllByRole('button', { name: 'Delete message' });
    expect(idleDeletes).toHaveLength(2);
    for (const btn of idleDeletes) {
      expect(btn.closest('[data-message-actions]')).toHaveAttribute('data-open', 'false');
    }

    // Tapping "my message" expands actions ONLY for that message.
    fireEvent.click(screen.getByText('my message'));
    const myRow = screen.getByText('my message').closest('[data-message-row]')!;
    const theirRow = screen.getByText('their message').closest('[data-message-row]')!;

    expect(myRow.querySelector('[data-message-actions]')).toHaveAttribute('data-open', 'true');
    expect(myRow.querySelector('[data-message-actions]')?.className).toContain('grid-rows-[1fr]');
    expect(theirRow.querySelector('[data-message-actions]')).toHaveAttribute('data-open', 'false');

    // Reply clears selection and opens the reply banner.
    fireEvent.click(myRow.querySelector('[aria-label="Reply to message"]')!);
    expect(screen.getByText(/Replying to/)).toBeInTheDocument();
    expect(myRow.querySelector('[data-message-actions]')).toHaveAttribute('data-open', 'false');

    // Tap again and Delete.
    fireEvent.click(within(myRow as HTMLElement).getByText('my message'));
    expect(myRow.querySelector('[data-message-actions]')).toHaveAttribute('data-open', 'true');
    fireEvent.click(myRow.querySelector('[aria-label="Delete message"]')!);
    await waitFor(() => expect(deleteMessageMock).toHaveBeenCalledWith('m-1'));
  });

  it('dismisses selected message actions on outside tap', async () => {
    render(<MessagesView currentStudentId="STU111" userSection="10-A" />);

    fireEvent.click(screen.getByText('Riya'));
    await waitFor(() => expect(screen.getByText('their message')).toBeInTheDocument());

    fireEvent.click(screen.getByText('their message'));
    const theirRow = screen.getByText('their message').closest('[data-message-row]')!;
    expect(theirRow.querySelector('[data-message-actions]')).toHaveAttribute('data-open', 'true');

    fireEvent.pointerDown(document.body);
    expect(theirRow.querySelector('[data-message-actions]')).toHaveAttribute('data-open', 'false');
  });

  it('keeps inbox conversation delete hidden on mobile until long-pressed', async () => {
    vi.useFakeTimers();
    try {
      render(<MessagesView currentStudentId="STU111" userSection="10-A" />);

      // Desktop-only hover delete is hidden on mobile; no mobile Delete pill yet.
      const desktopDelete = screen.getByRole('button', { name: 'Delete conversation' });
      expect(desktopDelete.className).toContain('hidden md:flex');
      expect(screen.queryByRole('button', { name: 'Cancel conversation action' })).not.toBeInTheDocument();

      const convButton = screen.getByText('Riya').closest('button')!;
      fireEvent.pointerDown(convButton, { pointerType: 'touch', clientX: 10, clientY: 10 });
      act(() => {
        vi.advanceTimersByTime(460);
      });
      fireEvent.pointerUp(convButton);

      expect(screen.getByRole('button', { name: 'Cancel conversation action' })).toBeInTheDocument();
      const mobileDelete = screen
        .getAllByRole('button', { name: 'Delete conversation' })
        .find((btn) => !btn.className.includes('hidden md:flex'))!;
      expect(mobileDelete).toBeInTheDocument();

      fireEvent.click(mobileDelete);
      expect(deleteConversationMock).toHaveBeenCalledWith('conv-1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('positions mobile conversation options below header pill and closes on outside tap', async () => {
    render(<MessagesView currentStudentId="STU111" userSection="10-A" />);

    fireEvent.click(screen.getByText('Riya'));
    await waitFor(() => expect(screen.getByText('my message')).toBeInTheDocument());

    fireEvent(window, new CustomEvent('mobile_chat_more'));
    const deleteChatAction = screen.getByRole('button', { name: 'Delete chat' });
    expect(deleteChatAction).toBeInTheDocument();

    const menuWrapper = deleteChatAction.parentElement?.parentElement;
    expect(menuWrapper?.className).toContain('top-[calc(3.25rem+env(safe-area-inset-top))]');

    fireEvent.pointerDown(document.body);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Delete chat' })).not.toBeInTheDocument();
    });
  });

  it('supports long-press selection on image messages without triggering image preview', () => {
    vi.useFakeTimers();
    try {
      const onToggleSelect = vi.fn();
      const onPreview = vi.fn();
      const imageMsg = {
        ...messages[1],
        id: 'm-img',
        content: '',
        attachmentUrl: 'blob:http://localhost/img',
        originalFilename: 'notes.png',
        mimeType: 'image/png',
      };

      const { container } = render(
        <MessageRow
          m={imageMsg}
          showDay={false}
          clusteredWithPrev={false}
          clusteredWithNext={false}
          isSectionChat={false}
          deleting={false}
          selected={false}
          reducedMotion={true}
          onToggleSelect={onToggleSelect}
          onReply={vi.fn()}
          onDelete={vi.fn()}
          onPreview={onPreview}
          onMediaReady={vi.fn()}
        />
      );

      const imgButton = container.querySelector('img')!.closest('button')!;
      fireEvent.pointerDown(imgButton, { pointerType: 'touch', clientX: 20, clientY: 20 });
      act(() => {
        vi.advanceTimersByTime(430);
      });
      fireEvent.pointerUp(imgButton);
      fireEvent.click(imgButton);

      expect(onToggleSelect).toHaveBeenCalledWith('m-img');
      expect(onPreview).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('supports selecting and bulk-deleting multiple own messages from the mobile action pill', async () => {
    render(<MessagesView currentStudentId="STU111" userSection="10-A" />);

    fireEvent.click(screen.getByText('Riya'));
    await waitFor(() => expect(screen.getByText('my message')).toBeInTheDocument());

    // Tap first own message, then tap "Select" to enter multi-select mode with m-1 pre-checked.
    fireEvent.click(screen.getByText('my message'));
    const myRow = screen.getByText('my message').closest('[data-message-row]')!;
    fireEvent.click(within(myRow as HTMLElement).getByRole('button', { name: 'Select message' }));

    expect(screen.getByText('1 selected')).toBeInTheDocument();
    // Only own messages (m-1 and m-3) get checkboxes; their message (m-2) cannot be selected.
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);

    // Tap second own message to select it too.
    fireEvent.click(screen.getByText('second mine'));
    expect(screen.getByText('2 selected')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete selected messages' }));
    await waitFor(() => expect(deleteMessagesMock).toHaveBeenCalledWith(['m-1', 'm-3']));

    await waitFor(() => {
      expect(screen.queryByText('my message')).not.toBeInTheDocument();
      expect(screen.queryByText('second mine')).not.toBeInTheDocument();
    });
    expect(screen.getByText('their message')).toBeInTheDocument();
  });

  it('enters multi-select from conversation options and supports Select all / Clear / Cancel', async () => {
    render(<MessagesView currentStudentId="STU111" userSection="10-A" />);

    fireEvent.click(screen.getByText('Riya'));
    await waitFor(() => expect(screen.getByText('my message')).toBeInTheDocument());

    fireEvent(window, new CustomEvent('mobile_chat_more'));
    fireEvent.click(screen.getByRole('button', { name: 'Select messages' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Delete chat' })).not.toBeInTheDocument();
    });
    expect(screen.getByText('Select messages')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete selected messages' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(screen.getByText('2 selected')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText('Select messages')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel message selection' }));
    expect(screen.getByPlaceholderText('Message…')).toBeInTheDocument();
  });
});

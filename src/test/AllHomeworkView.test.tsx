import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { AllHomeworkView } from '../components/AllHomeworkView';
import type { HomeworkEntry, SchoolNotice } from '../types/homework';

const MOCK_CIRCULARS: SchoolNotice[] = [
  {
    id: 'circ-exam',
    kind: 'circulars',
    type: 'Circular',
    date: '2026-11-26',
    title: 'Annual Examination Schedule',
    content: 'Final exam timetable is attached below.',
    attachments: [{ url: 'https://example.com/exam-datesheet.pdf', name: 'exam-datesheet.pdf' }],
  },
  {
    id: 'circ-holiday',
    kind: 'circulars',
    type: 'Circular',
    date: '2026-11-24',
    title: 'Winter Break Holiday Notice',
    content: 'School remains closed for winter break.',
    attachments: [],
  },
];

const MOCK_IMPORTANT: SchoolNotice[] = [
  {
    id: 'imp-leave',
    kind: 'important',
    type: 'Important',
    date: '2026-11-26',
    title: 'Medical Leave Guidelines',
    content: 'Please submit medical leave applications before 9 AM.',
    attachments: [],
  },
  {
    id: 'imp-fee',
    kind: 'important',
    type: 'Important',
    date: '2026-11-25',
    title: 'Quarterly Fee Payment Reminder',
    content: 'Clear tuition fee payment by Friday.',
    attachments: [{ url: 'https://example.com/fee-slip.pdf', name: 'fee-slip.pdf' }],
  },
];

const MOCK_HOMEWORK: HomeworkEntry[] = [
  {
    id: 'hw-math',
    type: 'Home Work',
    date: '2026-11-26',
    subject: 'Mathematics',
    homework: 'Solve quadratic equations exercise 4.2',
    attachment: 'https://example.com/worksheet.pdf',
  },
  {
    id: 'hw-hist',
    type: 'Home Work',
    date: '2026-11-25',
    subject: 'History',
    homework: 'Read chapter 3 notes',
    attachment: null,
  },
];

vi.mock('../services/api', () => ({
  classworkService: {
    getClasswork: () => Promise.resolve([]),
  },
  requestService: {
    getRequests: () => Promise.resolve([]),
  },
  schoolNoticeService: {
    getCachedNotices: (kind: 'circulars' | 'important') => ({
      notices: kind === 'circulars' ? MOCK_CIRCULARS : MOCK_IMPORTANT,
      recentCount: 2,
    }),
    getNotices: (kind: 'circulars' | 'important') =>
      Promise.resolve({
        notices: kind === 'circulars' ? MOCK_CIRCULARS : MOCK_IMPORTANT,
        recentCount: 2,
      }),
  },
}));

function SearchHarness({
  initialQuery = '',
  initialDate = '',
}: {
  initialQuery?: string;
  initialDate?: string;
}) {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedDateFilter, setSelectedDateFilter] = useState(initialDate);

  return (
    <AllHomeworkView
      homework={MOCK_HOMEWORK}
      isLoading={false}
      onRefresh={vi.fn()}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      selectedDateFilter={selectedDateFilter}
      onDateFilterChange={setSelectedDateFilter}
      completedMap={{ 'hw-hist': true }}
      onToggleCompleted={vi.fn()}
      onOpenPreview={vi.fn()}
    />
  );
}

describe('AllHomeworkView (Search tab)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows source tags and divider in one row, and in All mode shows main subjects plus notice classification tags', async () => {
    render(<SearchHarness />);

    await waitFor(() => {
      expect(screen.getByText('Annual Examination Schedule')).toBeInTheDocument();
    });

    // Notice cards match HomeworkCard header structure: single topic badge on left, source pill + date (no calendar icon) on right
    const examCard = screen.getByText('Annual Examination Schedule').closest('article');
    expect(examCard).not.toBeNull();
    expect(within(examCard!).getByText('Exam')).toBeInTheDocument();
    expect(within(examCard!).getByText('Circular')).toBeInTheDocument();
    expect(within(examCard!).getByText('2026-11-26')).toBeInTheDocument();
    expect(examCard!.firstElementChild?.firstElementChild?.querySelector('svg')).toBeNull();

    const sourceGroup = screen.getByRole('group', { name: 'Filter by content type' });
    const divider = screen.getByTestId('search-filter-divider');
    const aheadGroup = screen.getByRole('group', { name: 'Filter by subject or update category' });

    // Source group, divider, and ahead tags share the same row container
    expect(sourceGroup.parentElement).toBe(divider.parentElement);
    expect(aheadGroup.parentElement?.parentElement).toBe(divider.parentElement);

    // Source pills render without count numbers and remain neutral until selected
    const allPill = within(sourceGroup).getByRole('button', { name: 'All' });
    const hwPill = within(sourceGroup).getByRole('button', { name: 'Homework' });
    const circPill = within(sourceGroup).getByRole('button', { name: 'Circulars' });
    const impPill = within(sourceGroup).getByRole('button', { name: 'Important' });
    expect(allPill).toHaveTextContent(/^All$/);
    expect(hwPill).toHaveTextContent(/^Homework$/);
    expect(circPill).toHaveTextContent(/^Circulars$/);
    expect(impPill).toHaveTextContent(/^Important$/);
    expect(allPill.className).not.toContain('emerald-');
    expect(hwPill.className).not.toContain('emerald-');
    expect(circPill.className).not.toContain('sky-');
    expect(impPill.className).not.toContain('rose-');

    // Main subjects from homework + all notice classification tags are shown
    expect(within(aheadGroup).getByRole('button', { name: 'Mathematics' })).toBeInTheDocument();
    expect(within(aheadGroup).getByRole('button', { name: 'History' })).toBeInTheDocument();
    for (const label of ['Event', 'Exam', 'Fee Payment', 'Holiday', 'Leave', 'Other']) {
      expect(within(aheadGroup).getByRole('button', { name: label })).toBeInTheDocument();
    }
    // Unused minor subjects are omitted in All mode
    expect(within(aheadGroup).queryByRole('button', { name: 'Kaushal Vikas' })).not.toBeInTheDocument();

    // Clicking a notice classification tag in All mode filters notices and hides homework
    fireEvent.click(within(aheadGroup).getByRole('button', { name: 'Fee Payment' }));
    await waitFor(() => {
      expect(screen.queryByText(/Solve quadratic equations/)).not.toBeInTheDocument();
    });
    expect(screen.getByText('Quarterly Fee Payment Reminder')).toBeInTheDocument();
    expect(screen.queryByText('Annual Examination Schedule')).not.toBeInTheDocument();

    // Clicking the active tag again restores all items
    fireEvent.click(within(aheadGroup).getByRole('button', { name: 'Fee Payment' }));
    await waitFor(() => {
      expect(screen.getByText(/Solve quadratic equations/)).toBeInTheDocument();
    });
    expect(screen.getByText('Annual Examination Schedule')).toBeInTheDocument();
  });

  it('switches tags ahead to only circular tags when Circulars is selected', async () => {
    render(<SearchHarness />);

    const sourceGroup = screen.getByRole('group', { name: 'Filter by content type' });
    const circularsBtn = within(sourceGroup).getByRole('button', { name: /Circulars/ });
    fireEvent.click(circularsBtn);
    expect(circularsBtn.className).toContain('text-sky-800');
    expect(
      circularsBtn.querySelector('[data-testid="source-pill-pigment"]')?.className
    ).toContain('bg-sky-100/90');
    await waitFor(() => {
      expect(screen.queryByText('Medical Leave Guidelines')).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('search-results-transition')).toBeInTheDocument();

    expect(screen.getByText('Annual Examination Schedule')).toBeInTheDocument();
    expect(screen.getByText('Winter Break Holiday Notice')).toBeInTheDocument();
    expect(screen.queryByText(/Solve quadratic equations/)).not.toBeInTheDocument();

    const circularTagGroup = screen.getByRole('group', { name: 'Filter circulars' });
    expect(within(circularTagGroup).queryByRole('button', { name: 'Mathematics' })).not.toBeInTheDocument();
    expect(within(circularTagGroup).queryByRole('button', { name: 'Leave' })).not.toBeInTheDocument();

    fireEvent.click(within(circularTagGroup).getByRole('button', { name: 'Holiday' }));
    await waitFor(() => {
      expect(screen.queryByText('Annual Examination Schedule')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Winter Break Holiday Notice')).toBeInTheDocument();
  });

  it('switches tags ahead to only important tags when Important is selected', async () => {
    render(<SearchHarness />);

    const sourceGroup = screen.getByRole('group', { name: 'Filter by content type' });
    const importantBtn = within(sourceGroup).getByRole('button', { name: /Important/ });
    fireEvent.click(importantBtn);
    expect(importantBtn.className).toContain('text-rose-800');
    expect(
      importantBtn.querySelector('[data-testid="source-pill-pigment"]')?.className
    ).toContain('bg-rose-100/90');

    await waitFor(() => {
      expect(screen.queryByText('Annual Examination Schedule')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Medical Leave Guidelines')).toBeInTheDocument();
    expect(screen.getByText('Quarterly Fee Payment Reminder')).toBeInTheDocument();
    expect(screen.queryByText(/Solve quadratic equations/)).not.toBeInTheDocument();

    const importantTagGroup = screen.getByRole('group', { name: 'Filter important updates' });
    expect(within(importantTagGroup).queryByRole('button', { name: 'Mathematics' })).not.toBeInTheDocument();
    expect(within(importantTagGroup).queryByRole('button', { name: 'Holiday' })).not.toBeInTheDocument();

    fireEvent.click(within(importantTagGroup).getByRole('button', { name: 'Leave' }));
    await waitFor(() => {
      expect(screen.queryByText('Quarterly Fee Payment Reminder')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Medical Leave Guidelines')).toBeInTheDocument();
  });

  it('switches tags ahead to only subject tags when Homework is selected', async () => {
    render(<SearchHarness />);

    const sourceGroup = screen.getByRole('group', { name: 'Filter by content type' });
    const homeworkBtn = within(sourceGroup).getByRole('button', { name: /Homework/ });
    fireEvent.click(homeworkBtn);
    expect(homeworkBtn.className).toContain('text-emerald-800');
    expect(
      homeworkBtn.querySelector('[data-testid="source-pill-pigment"]')?.className
    ).toContain('bg-emerald-100/90');

    await waitFor(() => {
      expect(screen.queryByText('Annual Examination Schedule')).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Solve quadratic equations/)).toBeInTheDocument();
    expect(screen.queryByText('Medical Leave Guidelines')).not.toBeInTheDocument();

    const subjectGroup = screen.getByRole('group', { name: 'Filter by subject' });
    expect(within(subjectGroup).queryByRole('button', { name: 'Event' })).not.toBeInTheDocument();
    expect(within(subjectGroup).queryByRole('button', { name: 'Leave' })).not.toBeInTheDocument();

    fireEvent.click(within(subjectGroup).getByRole('button', { name: 'Mathematics' }));
    await waitFor(() => {
      expect(screen.queryByText(/Read chapter 3 notes/)).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Solve quadratic equations/)).toBeInTheDocument();
  });

  it('filters circulars and important by search query, attachments, and completion', async () => {
    render(<SearchHarness />);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'fee payment' } });
    await waitFor(() => {
      expect(screen.getByText('Quarterly Fee Payment Reminder')).toBeInTheDocument();
    });
    expect(screen.queryByText('Annual Examination Schedule')).not.toBeInTheDocument();
    expect(screen.queryByText('Medical Leave Guidelines')).not.toBeInTheDocument();
    expect(screen.queryByText(/Solve quadratic equations/)).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });

    fireEvent.click(screen.getByRole('button', { name: 'Search filters' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Attachments' }));

    await waitFor(() => {
      expect(screen.queryByText('Winter Break Holiday Notice')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Annual Examination Schedule')).toBeInTheDocument();
    expect(screen.getByText('Quarterly Fee Payment Reminder')).toBeInTheDocument();
    expect(screen.getByText(/Solve quadratic equations/)).toBeInTheDocument();
    expect(screen.queryByText('Medical Leave Guidelines')).not.toBeInTheDocument();
    expect(screen.queryByText(/Read chapter 3 notes/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Search filters/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Completed' }));

    await waitFor(() => {
      expect(screen.queryByText(/Solve quadratic equations/)).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Read chapter 3 notes/)).toBeInTheDocument();
    expect(screen.queryByText('Annual Examination Schedule')).not.toBeInTheDocument();
    expect(screen.queryByText('Quarterly Fee Payment Reminder')).not.toBeInTheDocument();
  });

  it('filters circulars and important by date filter', async () => {
    render(<SearchHarness initialDate="2026-11-24" />);

    await waitFor(() => {
      expect(screen.getByText('Winter Break Holiday Notice')).toBeInTheDocument();
    });
    expect(screen.queryByText('Annual Examination Schedule')).not.toBeInTheDocument();
    expect(screen.queryByText('Medical Leave Guidelines')).not.toBeInTheDocument();
    expect(screen.queryByText(/Solve quadratic equations/)).not.toBeInTheDocument();
  });
});

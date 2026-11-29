import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChangelogPanel } from '../components/ChangelogPanel';
import { getFallbackChangelogPayload } from '../data/changelog';
import {
  CHANGELOG_DISMISSED_SHA_KEY,
  hasUnseenChangelogUpdate,
  setDismissedChangelogSha,
} from '../utils/changelogStorage';

describe('ChangelogPanel', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders recent GitHub commits and uses full-page mobile + popup desktop classes', () => {
    const payload = getFallbackChangelogPayload();
    render(
      <ChangelogPanel
        isOpen={true}
        onClose={vi.fn()}
        payload={payload}
        hasUnseenUpdate={true}
      />
    );

    const dialog = screen.getByTestId('changelog-dialog');
    expect(dialog).toHaveAttribute('role', 'dialog');
    // Mobile: full-size page
    expect(dialog.className).toContain('w-full');
    expect(dialog.className).toContain('h-dvh');
    expect(dialog.className).toContain('rounded-none');
    // Desktop: floating popup modal
    expect(dialog.className).toContain('md:max-w-2xl');
    expect(dialog.className).toContain('md:rounded-3xl');
    expect(dialog.className).toContain('md:max-h-[min(84vh,46rem)]');

    expect(screen.getByRole('heading', { name: /what's new/i })).toBeInTheDocument();
    expect(screen.queryByText('New update')).not.toBeInTheDocument();
    expect(screen.queryByText('v0.5.0')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /view this update on github/i })).not.toBeInTheDocument();
    expect(screen.getByText('Latest')).toBeInTheDocument();
    expect(
      screen.getByText('The app opens and moves faster, with fewer bugs')
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Startup, tab switching, and API responses are noticeably snappier/i)
    ).toBeInTheDocument();
    // Dots connect across items within each month (November has 2 items -> 1 connector; October has 6 -> 5 connectors).
    expect(screen.getAllByTestId('changelog-connector').length).toBeGreaterThanOrEqual(6);
    // Full month in the timeline heading, no Git scopes or PR numbers.
    // Month heading appears once; short day date appears once per day.
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(screen.getByText('Nov 7')).toBeInTheDocument();
    expect(screen.queryByText('ui')).not.toBeInTheDocument();
    expect(screen.queryByText('#90')).not.toBeInTheDocument();
  });

  it('closes via Got it, clicking outside, or pressing Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const payload = getFallbackChangelogPayload();

    render(<ChangelogPanel isOpen={true} onClose={onClose} payload={payload} />);

    // Clicking inside the dialog does not close it
    await user.click(screen.getByTestId('changelog-dialog'));
    expect(onClose).not.toHaveBeenCalled();

    // "Got it" closes it (no separate cross button)
    await user.click(screen.getByRole('button', { name: 'Got it' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Clicking anywhere outside (on backdrop) closes it
    await user.click(screen.getByTestId('changelog-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(2);

    // Pressing Escape closes it
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('shows plain labels and hides technical Git details', () => {
    const payload = getFallbackChangelogPayload();

    render(<ChangelogPanel isOpen={true} onClose={vi.fn()} payload={payload} />);

    expect(screen.getAllByText('New').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Fixed').length).toBeGreaterThan(0);
    expect(screen.queryByText('ui')).not.toBeInTheDocument();
    expect(screen.queryByText('#90')).not.toBeInTheDocument();
    expect(screen.queryByText(/show \d+ more details/i)).not.toBeInTheDocument();
    expect(screen.queryByText('usehoplite[bot]')).not.toBeInTheDocument();
  });

  it('stays dismissed until a new commit SHA arrives from GitHub', () => {
    const firstSha = 'd0ae79af329b8b372d5d25febfb76a8b152e3189';
    const newerSha = 'e1bf80bf430c9c483e6e36afcfc87b9c263f4290';

    expect(hasUnseenChangelogUpdate(firstSha)).toBe(true);

    setDismissedChangelogSha(firstSha);
    expect(localStorage.getItem(CHANGELOG_DISMISSED_SHA_KEY)).toBe(firstSha);
    expect(hasUnseenChangelogUpdate(firstSha)).toBe(false);

    // A new update pushed to GitHub re-triggers unseen state
    expect(hasUnseenChangelogUpdate(newerSha)).toBe(true);
  });
});

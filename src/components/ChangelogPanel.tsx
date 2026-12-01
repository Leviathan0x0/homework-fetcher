import React, { useEffect } from 'react';
import type { ChangelogCategory, ChangelogCommit, ChangelogPayload } from '../data/changelog';
import { GITHUB_REPO_URL } from '../data/changelog';
import { cn } from '../utils/cn';
import { Reicon, type ReiconName } from './ui/reicon';
import { Ring } from '@/components/loading-ui/ring';

interface ChangelogPanelProps {
  isOpen: boolean;
  onClose: () => void;
  payload: ChangelogPayload | null;
  isLoading?: boolean;
  isRefreshing?: boolean;
  hasUnseenUpdate?: boolean;
  onRefresh?: () => void;
}

const CATEGORY_META: Record<
  ChangelogCategory,
  { label: string; icon: ReiconName; pillClass: string; gradient: string }
> = {
  feature: {
    label: 'New',
    icon: 'party-popper',
    pillClass:
      'bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:bg-emerald-400/12 dark:text-emerald-300 dark:border-emerald-400/25',
    gradient: 'linear-gradient(135deg, #34d399, #059669)',
  },
  fix: {
    label: 'Fixed',
    icon: 'circle-check',
    pillClass:
      'bg-amber-500/10 text-amber-700 border-amber-500/20 dark:bg-amber-400/12 dark:text-amber-300 dark:border-amber-400/25',
    gradient: 'linear-gradient(135deg, #fbbf24, #d97706)',
  },
  performance: {
    label: 'Faster',
    icon: 'trending-up',
    pillClass:
      'bg-sky-500/10 text-sky-700 border-sky-500/20 dark:bg-sky-400/12 dark:text-sky-300 dark:border-sky-400/25',
    gradient: 'linear-gradient(135deg, #38bdf8, #0284c7)',
  },
  security: {
    label: 'Safer',
    icon: 'shield-check',
    pillClass:
      'bg-violet-500/10 text-violet-700 border-violet-500/20 dark:bg-violet-400/12 dark:text-violet-300 dark:border-violet-400/25',
    gradient: 'linear-gradient(135deg, #a78bfa, #7c3aed)',
  },
  improvement: {
    label: 'Updated',
    icon: 'sparkles',
    pillClass:
      'bg-neutral-500/10 text-neutral-700 border-neutral-500/20 dark:bg-neutral-400/12 dark:text-neutral-300 dark:border-neutral-400/20',
    gradient: 'linear-gradient(135deg, #d4d4d4, #737373)',
  },
};

// shortcut: a few well-known Git titles are rewritten in plain words; other commits use their own title.
const PLAIN_TITLES: Record<string, string> = {
  'Mobile messaging actions, bulk delete, per-user chat clear & startup perf; bump to v1.7.2':
    'Refined mobile messaging, multi-delete & faster startup',
  'Remove white gap below sign-in surface; bump to v1.7.1':
    'Cleaner full-screen sign-in layout',
  'Polish messages, filters and preview sidebar; bump to v0.7.0':
    'Polished chat headers, subject filters & file previews',
  'Add What\'s New changelog, progressive blur, and UI polish':
    'Added What’s New changelog & smooth progressive blur',
  'Make the app snappy (startup, navigation, API hot paths) + bug fixes':
    'The app opens and moves faster, with fewer bugs',
  'Add 3D glass icons to sidebar & mobile dock and liquid glass material':
    'A fresh glass look with 3D icons',
  'Display skeleton pulse below greeting while today homework is fetching':
    'Today page now shows a loading placeholder',
  'Restore native Vercel serverless API routing and origin handling':
    'Fixed page loading and sign-in on the live site',
  'Stop rejecting same-origin requests arriving through the proxy':
    'Fixed sign-in errors on the live site',
  'Add password recovery, reset requests, and security audit log':
    'Password reset and stronger account safety',
  'Bump crate manifests to v0.5.0': 'Updated to version 0.5.0',
  'Rust backend and account security': 'Stronger account security',
};

function plainTitle(title: string): string {
  if (PLAIN_TITLES[title]) return PLAIN_TITLES[title];
  return title.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
}

const PLAIN_SUMMARIES: Record<string, string> = {
  'Refined mobile messaging, multi-delete & faster startup':
    'Tap any message on mobile to reply or delete without clutter, delete multiple messages at once, clear DMs just for yourself, and enjoy faster app startup.',
  'Cleaner full-screen sign-in layout':
    'Removed the white gap below the sign-in screen on tall mobile viewports.',
  'Polished chat headers, subject filters & file previews':
    'Restored floating chat headers with class member lists, refined subject/status tags, and smoother preview sidebar transitions.',
  'Added What’s New changelog & smooth progressive blur':
    'Introduced the What’s New release timeline, soft progressive scroll blurs, and navigation breadcrumbs.',
  'The app opens and moves faster, with fewer bugs':
    'Startup, tab switching, and API responses are noticeably snappier with fewer dropped updates.',
  'A fresh glass look with 3D icons':
    'The sidebar and mobile dock now feature layered 3D glass icons and frosted liquid glass surfaces.',
  'Updated to version 0.5.0':
    'Bumped application and backend crate versions to v0.5.0 for this release cycle.',
  'Today page now shows a loading placeholder':
    'Shows a smooth skeleton pulse under your greeting while today’s homework loads instead of flashing empty text.',
  'Fixed page loading and sign-in on the live site':
    'Restored Vercel serverless API routing and origin checks so live pages and login load reliably.',
  'Fixed sign-in errors on the live site':
    'Fixed CSRF same-origin validation when requests arrive through the live site proxy.',
  'Password reset and stronger account safety':
    'Added self-service password recovery, reset request handling, and an account security audit log.',
  'Stronger account security':
    'Upgraded the backend to Rust with Argon2 password hashing, encrypted EduSecure storage, and device session controls.',
  'Typo-tolerant subject detection and fallback passes':
    'Automatically recognizes misspelled subject names in diary entries and attachment URLs.',
  'Replace ad-hoc settings controls with shared primitives':
    'Unified switches, segmented controls, and buttons across Settings for a cleaner, more consistent feel.',
  'Make header breadcrumbs a real clickable trail':
    'Header breadcrumbs now mirror the sidebar sections and let you jump back to parent pages in one tap.',
  'Fail closed on missing key, lock down uploads and origins':
    'Hardened encryption key checks, restricted upload file types, and tightened API rate limits.',
  'Search bar, zoom icons, tag styling, and link highlighting':
    'Aligned the mobile search bar, unified zoom icons, improved notice tag contrast, and highlighted safe links.',
  'Appearance customiser with 20 light and dark themes':
    'Added 10 light and 10 dark color palettes with instant pre-paint theme switching.',
  'Refresh dashboard and add settings icons':
    'Refreshed the dashboard layout and added crisp icons across every settings category.',
  'Subject combobox, search type filters, attachment tags, 404 page':
    'Added quick subject search, type filters (Attachments, Completed, Pending), attachment badges, and a 404 screen.',
  'Cover the trailing 7 days instead of top-5 entries':
    'The Recent tab now shows every assignment from the last 7 days instead of capping at 5 entries.',
  'Dark-theme palette variants for unDraw art':
    'Updated empty-state and helper illustrations with dedicated dark-mode color palettes.',
};

const PLAIN_HIGHLIGHTS: Record<string, string[]> = {
  'Refined mobile messaging, multi-delete & faster startup': [
    'Tap or long-press messages on mobile for animated Reply, Select, and Delete pills; long-press inbox rows to delete or leave',
    'Select and delete multiple messages at once from the message pill or conversation menu',
    'Deleting a direct chat clears it only for you so the other person keeps theirs and new replies reopen cleanly',
    'Mobile sidebar button now stays visible on the Messages inbox and swaps for Back inside a chat',
    'Self-hosted fonts, WebP login artwork, and deferred Sentry/chunk loading for faster startup',
  ],
  'The app opens and moves faster, with fewer bugs': [
    'Faster startup with render-unblocking fonts and on-demand page loading',
    'Smoother homework cards and message threads with stale-response protection',
    'Faster API responses with gzip compression, ETag caching, and coalesced calendar loads',
  ],
  'A fresh glass look with 3D icons': [
    'Active sidebar and mobile dock tabs render engraved 3D glass icons',
    'Floating mobile dock uses a frosted liquid glass capsule surface',
  ],
  'Password reset and stronger account safety': [
    'Request and verify password resets directly from the sign-in screen',
    'Tracks security events in an account audit log',
  ],
  'Stronger account security': [
    'Rust/Axum backend with Argon2 password hashing and encrypted EduSecure storage',
    'View and sign out individual active devices from Settings',
  ],
};

function plainSummary(title: string): string {
  return PLAIN_SUMMARIES[title] ?? '';
}

function cleanHighlight(line: string): string {
  return line
    .replace(/\(#\d+\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getCommitHighlights(commit: ChangelogCommit, resolvedTitle: string): string[] {
  if (PLAIN_HIGHLIGHTS[resolvedTitle]?.length) {
    return PLAIN_HIGHLIGHTS[resolvedTitle];
  }
  if (!Array.isArray(commit.highlights) || commit.highlights.length === 0) {
    return [];
  }
  return commit.highlights.map(cleanHighlight).filter(Boolean).slice(0, 4);
}

function formatRailDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Recent';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

interface DayGroup {
  key: string;
  label: string;
  items: ChangelogCommit[];
}

interface MonthGroup {
  key: string;
  label: string;
  days: DayGroup[];
}

function groupCommits(commits: ChangelogCommit[]): MonthGroup[] {
  const months: MonthGroup[] = [];
  const monthIndex = new Map<string, MonthGroup>();

  for (const commit of commits) {
    const parsed = new Date(commit.date);
    const invalid = Number.isNaN(parsed.getTime());
    const monthKey = invalid
      ? 'recent'
      : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
    const dayKey = invalid
      ? 'recent'
      : `${monthKey}-${String(parsed.getDate()).padStart(2, '0')}`;

    let month = monthIndex.get(monthKey);
    if (!month) {
      month = {
        key: monthKey,
        label: invalid
          ? 'Recent'
          : parsed.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        days: [],
      };
      monthIndex.set(monthKey, month);
      months.push(month);
    }

    let day = month.days.find((entry) => entry.key === dayKey);
    if (!day) {
      day = { key: dayKey, label: formatRailDate(commit.date), items: [] };
      month.days.push(day);
    }
    day.items.push(commit);
  }

  return months;
}

const CommitCard: React.FC<{ commit: ChangelogCommit; isLatest: boolean }> = ({
  commit,
  isLatest,
}) => {
  const meta = CATEGORY_META[commit.category] ?? CATEGORY_META.improvement;
  const resolvedTitle = plainTitle(commit.title);
  const summary = plainSummary(resolvedTitle);
  const highlights = getCommitHighlights(commit, resolvedTitle);

  return (
    <article
      className={cn(
        'rounded-2xl border p-3 sm:p-4 transition-colors duration-150',
        isLatest
          ? 'border-neutral-300/90 bg-neutral-50/80 dark:border-neutral-700/90 dark:bg-white/[0.035]'
          : 'border-neutral-200/80 bg-white hover:border-neutral-300/90 dark:border-neutral-800/80 dark:bg-[#141417] dark:hover:border-neutral-700/80'
      )}
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-8 sm:size-9 shrink-0 items-center justify-center rounded-xl border',
            meta.pillClass
          )}
        >
          <Reicon name={meta.icon} size={16} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <h3 className="min-w-0 flex-1 text-[13px] sm:text-sm font-semibold leading-tight tracking-tight text-neutral-900 dark:text-neutral-50">
              {resolvedTitle}
            </h3>
            {isLatest && (
              <span className="shrink-0 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold leading-none text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
                Latest
              </span>
            )}
          </div>

          {summary && (
            <p className="mt-0.5 text-xs leading-snug text-neutral-600 dark:text-neutral-300">
              {summary}
            </p>
          )}

          {highlights.length > 0 && (
            <ul className="mt-1.5 space-y-1 border-t border-neutral-200/60 pt-1.5 dark:border-neutral-800/70">
              {highlights.map((detail, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-1.5 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400"
                >
                  <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-neutral-400/80 dark:bg-neutral-500" />
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </article>
  );
};

export const ChangelogPanel: React.FC<ChangelogPanelProps> = ({
  isOpen,
  onClose,
  payload,
  isLoading = false,
  isRefreshing = false,
  hasUnseenUpdate: _hasUnseenUpdate = false,
  onRefresh,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const commits = payload?.commits ?? [];
  const monthGroups = groupCommits(commits);

  if (!isOpen) return null;

  const repoUrl = payload?.repoUrl || GITHUB_REPO_URL;
  const latestSha = payload?.latestSha || commits[0]?.sha || '';

  return (
    <div
      data-testid="changelog-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center',
        'bg-black/55 backdrop-blur-sm md:p-6',
        'animate-in fade-in duration-200 motion-reduce:animate-none'
      )}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="changelog-panel-title"
        data-testid="changelog-dialog"
        onClick={(event) => event.stopPropagation()}
        className={cn(
          'relative flex flex-col overflow-hidden bg-white text-neutral-900 dark:bg-[#111114] dark:text-neutral-100',
          // Mobile: full-size page
          'w-full h-dvh rounded-none border-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]',
          'max-md:animate-in max-md:slide-in-from-bottom-4 max-md:fade-in max-md:duration-200',
          // Desktop: floating centered popup
          'md:h-auto md:max-h-[min(84vh,46rem)] md:max-w-2xl md:rounded-3xl md:border md:border-neutral-200/90 md:dark:border-neutral-800 md:shadow-2xl md:pt-0 md:pb-0',
          'md:animate-in md:zoom-in-95 md:fade-in md:duration-200 motion-reduce:animate-none'
        )}
      >
        {/* Sticky Top Header */}
        <header className="shrink-0 border-b border-neutral-200/80 bg-white/85 px-4 py-3.5 backdrop-blur-xl sm:px-6 sm:py-4 dark:border-neutral-800/80 dark:bg-[#111114]/90">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 min-w-0">
              <Reicon
                name="sparkles"
                size={18}
                isFilled
                className="shrink-0 text-neutral-900 dark:text-neutral-100"
              />
              <h2
                id="changelog-panel-title"
                className="text-base sm:text-lg font-semibold tracking-tight text-neutral-950 dark:text-neutral-50"
              >
                What&apos;s new
              </h2>
            </div>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="Refresh changelog"
                title="Check for updates"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-neutral-200/80 bg-neutral-50 text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-60 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800 dark:hover:text-neutral-100 cursor-pointer"
              >
                <Reicon
                  name="refresh-cw"
                  size={15}
                  className={cn(isRefreshing && 'animate-spin')}
                />
              </button>
            )}
          </div>
        </header>

        {/* Scrollable timeline */}
        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {isLoading && commits.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-neutral-500 dark:text-neutral-400">
              <Ring className="size-5" />
              <p className="text-xs font-medium">Checking for updates…</p>
            </div>
          ) : commits.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex size-11 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
                <Reicon name="sparkles" size={20} />
              </div>
              <p className="mt-3 text-sm font-semibold text-neutral-800 dark:text-neutral-200">
                No updates yet
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                New changes will show up here.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {monthGroups.map((month) => {
                const flatEntries = month.days.flatMap((day) =>
                  day.items.map((commit, dayIdx) => ({
                    commit,
                    dayLabel: day.label,
                    isFirstInDay: dayIdx === 0,
                  }))
                );

                return (
                  <section key={month.key}>
                    <h3 className="mb-3 text-sm font-semibold tracking-tight text-neutral-900 dark:text-neutral-50">
                      {month.label}
                    </h3>

                    <div className="flex flex-col">
                      {flatEntries.map(({ commit, dayLabel, isFirstInDay }, flatIdx) => {
                        const meta = CATEGORY_META[commit.category] ?? CATEGORY_META.improvement;
                        const isLastInMonth = flatIdx === flatEntries.length - 1;
                        return (
                          <div
                            key={commit.sha}
                            className={cn(
                              'relative pl-5 md:pl-32',
                              !isLastInMonth && 'pb-3.5 sm:pb-4'
                            )}
                          >
                            {!isLastInMonth && (
                              <span
                                aria-hidden="true"
                                data-testid="changelog-connector"
                                className="absolute left-[4.5px] top-[14px] -bottom-[6px] w-px bg-neutral-200 dark:bg-neutral-800"
                              />
                            )}
                            <span
                              aria-hidden="true"
                              data-testid="changelog-dot"
                              style={{ backgroundImage: meta.gradient }}
                              className="absolute left-0 top-1.5 size-2.5 rounded-[3px]"
                            />

                            <div className="mb-1.5 flex items-center gap-2 md:absolute md:left-4 md:top-0.5 md:mb-0 md:w-24 md:flex-col md:items-start md:gap-1">
                              {isFirstInDay && (
                                <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                                  {dayLabel}
                                </span>
                              )}
                              <span
                                className={cn(
                                  'inline-flex rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
                                  meta.pillClass
                                )}
                              >
                                {meta.label}
                              </span>
                            </div>

                            <CommitCard commit={commit} isLatest={commit.sha === latestSha} />
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <footer className="shrink-0 flex flex-wrap items-center justify-end gap-3 border-t border-neutral-200/80 bg-neutral-50/80 px-4 py-3 sm:px-6 dark:border-neutral-800/80 dark:bg-[#141417]/90">
          <div className="flex items-center gap-2 ml-auto">
            <a
              href={`${repoUrl}/commits/main`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200/90 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 transition-colors hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-700/80 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
            >
              <span>View on</span>
              <span className="inline-flex items-center gap-0.5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-4 shrink-0"
                >
                  <circle cx="12" cy="12" r="11" fill="#18181b" />
                  <path
                    fill="#ffffff"
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M12 4.5C7.86 4.5 4.5 7.86 4.5 12c0 3.31 2.15 6.12 5.13 7.11.38.07.51-.16.51-.36 0-.18-.01-.77-.01-1.4-1.88.35-2.37-.46-2.52-.88-.08-.22-.45-.88-.77-1.06-.26-.14-.64-.49-.01-.5.59-.01 1.02.55 1.16.77.68 1.14 1.76.82 2.19.62.07-.49.26-.82.48-1.01-1.67-.19-3.41-.83-3.41-3.71 0-.82.29-1.49.77-2.01-.08-.19-.34-.96.07-2 0 0 .63-.2 2.06.77a7.16 7.16 0 0 1 3.76 0c1.43-.97 2.06-.77 2.06-.77.41 1.04.15 1.81.07 2 .48.52.77 1.19.77 2.01 0 2.89-1.75 3.52-3.42 3.71.27.23.51.69.51 1.39 0 1.01-.01 1.82-.01 2.07 0 .2.14.44.52.36C17.35 18.12 19.5 15.31 19.5 12c0-4.14-3.36-7.5-7.5-7.5Z"
                  />
                </svg>
                <strong className="font-bold">GitHub</strong>
              </span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-xl bg-neutral-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-all hover:bg-neutral-800 active:scale-95 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 cursor-pointer"
            >
              Got it
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
};

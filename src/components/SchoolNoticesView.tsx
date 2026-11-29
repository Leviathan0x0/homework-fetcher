import React, { useEffect, useMemo, useState } from 'react';
import { EmptyState } from './EmptyState';
import { LoadingSkeleton } from './LoadingSkeleton';
import { PageHeader } from './PageHeader';
import { RefreshButton } from './RefreshButton';
import { NoticeCard } from './NoticeCard';
import { NoticeTagFilterPills } from './NoticeTagFilterPills';
import { useSchoolNotices } from '../hooks/useSchoolNotices';
import type { SchoolNoticeKind } from '../types/homework';
import { cn } from '../utils/cn';
import {
  CIRCULAR_NOTICE_FILTERS,
  getNoticeTag,
  IMPORTANT_NOTICE_FILTERS,
  NOTICE_TAG_META,
  type NoticeTag,
} from '../utils/noticeTags';
import { Reicon } from './ui/reicon';
import { BlurTransition } from './ui/blur-transition';

interface SchoolNoticesViewProps {
  kind: SchoolNoticeKind;
  onOpenPreview: (url: string, filename?: string) => void;
}

const VIEW_CONFIG = {
  circulars: {
    title: 'Circulars',
    description: 'Official circulars shared by the school through EduSecure.',
    emptyTitle: 'No circulars available',
    emptyDescription: 'New school circulars will appear here when they are published.',
    badgeClass: 'bg-sky-100/80 text-sky-800 dark:bg-sky-400/10 dark:text-sky-200',
  },
  important: {
    title: 'Important',
    description: 'Priority school messages, kept separate from your personal chats.',
    emptyTitle: 'No important updates',
    emptyDescription: 'Important school updates will appear here when they are sent.',
    badgeClass: 'bg-amber-100/80 text-amber-900 dark:bg-amber-400/10 dark:text-amber-200',
  },
} as const;

export const SchoolNoticesView: React.FC<SchoolNoticesViewProps> = ({
  kind,
  onOpenPreview,
}) => {
  const config = VIEW_CONFIG[kind];
  const [selectedTag, setSelectedTag] = useState<'all' | NoticeTag>('all');
  const filterOptions =
    kind === 'circulars' ? CIRCULAR_NOTICE_FILTERS : IMPORTANT_NOTICE_FILTERS;
  const { notices, recentCount, isLoading, error, reload } = useSchoolNotices(kind);

  useEffect(() => {
    setSelectedTag('all');
  }, [kind]);

  const filteredNotices = useMemo(() => {
    if (selectedTag === 'all') return notices;
    return notices.filter((notice) => getNoticeTag(notice) === selectedTag);
  }, [notices, selectedTag]);

  const activeTagMeta = selectedTag === 'all' ? null : NOTICE_TAG_META[selectedTag];

  return (
    <div className="space-y-5">
      <PageHeader
        title={config.title}
        description={config.description}
        badge={
          recentCount > 0 ? (
            <span className={cn('rounded-full px-2.5 py-1 text-[10px] font-semibold tabular-nums', config.badgeClass)}>
              {recentCount} {recentCount === 1 ? 'update' : 'updates'}
            </span>
          ) : undefined
        }
        actions={
          <RefreshButton
            onRefresh={() => reload(true)}
            isRefreshing={isLoading}
            compact
            label="school updates"
          />
        }
      />

      <NoticeTagFilterPills
        options={filterOptions}
        selectedTag={selectedTag}
        onSelectTag={setSelectedTag}
        ariaLabel={`Filter ${config.title.toLowerCase()}`}
      />

      {error && notices.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <Reicon name="alert-circle" size={14} preset="pulse" className="mt-0.5 shrink-0" />
          <span>{error} The last loaded updates are still shown.</span>
        </div>
      )}

      <BlurTransition
        transitionKey={
          isLoading && notices.length === 0
            ? `notices-loading:${kind}`
            : error && notices.length === 0
              ? `notices-error:${kind}`
              : notices.length === 0
                ? `notices-empty:${kind}`
                : filteredNotices.length === 0
                  ? `notices-filter-empty:${kind}:${selectedTag}`
                  : `notices-list:${kind}:${selectedTag}`
        }
      >
        {isLoading && notices.length === 0 ? (
          <LoadingSkeleton count={3} label={`Loading ${config.title.toLowerCase()}…`} />
        ) : error && notices.length === 0 ? (
          <EmptyState
            type="notices"
            illustration="error-warning"
            title={`Could not load ${config.title.toLowerCase()}`}
            description={error}
            action={
              <button
                type="button"
                onClick={() => reload(true)}
                className="rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-neutral-900 cursor-pointer"
              >
                Try again
              </button>
            }
          />
        ) : notices.length === 0 ? (
          <EmptyState
            type="notices"
            illustration={kind === 'circulars' ? 'circulars-empty' : 'important-empty'}
            title={config.emptyTitle}
            description={config.emptyDescription}
          />
        ) : filteredNotices.length === 0 ? (
          <EmptyState
            type="notices"
            illustration="important-empty"
            title={`No ${activeTagMeta?.label.toLowerCase() || 'matching'} updates`}
            description={`There are no ${activeTagMeta?.label.toLowerCase() || 'matching'} messages in this feed.`}
          />
        ) : (
          <div className="max-w-5xl space-y-3.5" aria-live="polite">
            {filteredNotices.map((notice) => (
              <NoticeCard
                key={notice.id}
                notice={notice}
                onOpenPreview={onOpenPreview}
              />
            ))}
          </div>
        )}
      </BlurTransition>
    </div>
  );
};

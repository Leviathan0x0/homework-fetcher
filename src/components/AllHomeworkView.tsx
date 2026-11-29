import React, { useRef, useState, useMemo, useEffect, useDeferredValue, useCallback } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HomeworkEntry, ClassworkEntry, SectionRequest, SchoolNotice } from '../types/homework';
import { formatToISODate, parseHomeworkDate, RECENT_HOMEWORK_WINDOW_DAYS } from '../utils/dateUtils';
import { homeworkSubjectName, CANONICAL_SUBJECT_NAMES, detectSubject } from '../utils/subjectDetector';
import { getHomeworkEntryId as getEntryId } from '../utils/homeworkEntryId';
import {
  CIRCULAR_NOTICE_FILTERS,
  IMPORTANT_NOTICE_FILTERS,
  getNoticeTag,
  NOTICE_TAG_META,
  type NoticeTag,
} from '../utils/noticeTags';
import { matchesSchoolNoticeQuery } from '../utils/schoolNoticeUtils';
import { usePagination } from '../hooks/usePagination';
import { useSchoolNotices } from '../hooks/useSchoolNotices';
import { classworkService, requestService } from '../services/api';
import { HomeworkCard } from './HomeworkCard';
import { NoticeCard, getNoticeAttachments } from './NoticeCard';
import { DateHeader } from './DateHeader';
import { SearchBar, type SearchTypeFilter } from './SearchBar';
import { DateFilter } from './DateFilter';
import { EmptyState } from './EmptyState';
import { LoadingSkeleton } from './LoadingSkeleton';
import { PageHeader } from './PageHeader';
import { RefreshButton } from './RefreshButton';
import { LoadMoreButton } from './LoadMoreButton';
import { ScrollToTopButton } from './ScrollToTopButton';
import { cn } from '../utils/cn';
import { Reicon } from './ui/reicon';

export type SearchSourceFilter = 'all' | 'homework' | 'circulars' | 'important';

type SearchFeedItem =
  | { kind: 'homework'; date: string; time: number | undefined; rank: 2; order: number; entry: HomeworkEntry }
  | { kind: 'notice'; date: string; time: number | undefined; rank: 0 | 1; order: number; notice: SchoolNotice };

const MAIN_SUBJECT_ORDER = [
  'Mathematics',
  'Science',
  'English',
  'Social Science',
  'Hindi',
  'Punjabi',
  'Computers',
  'Physics',
  'Chemistry',
  'Biology',
  'History',
  'Geography',
  'Civics',
  'Economics',
] as const;

const FALLBACK_MAIN_SUBJECTS = [
  'Mathematics',
  'Science',
  'English',
  'Social Science',
  'Hindi',
  'Computers',
];

const MAX_ALL_MODE_SUBJECTS = 8;

const ALL_NOTICE_TAG_FILTERS: ReadonlyArray<{ key: NoticeTag; label: string }> = [
  { key: 'event', label: 'Event' },
  { key: 'exam', label: 'Exam' },
  { key: 'fee-payment', label: 'Fee Payment' },
  { key: 'holiday', label: 'Holiday' },
  { key: 'leave', label: 'Leave' },
  { key: 'other', label: 'Other' },
];

const BLUR_EASE = [0.22, 1, 0.36, 1] as const;

const subjectActiveClass = (subject: string) =>
  cn(detectSubject('', subject).badgeClass, 'shadow-2xs font-semibold');
const noticeActiveClass = (key: NoticeTag) =>
  cn(NOTICE_TAG_META[key].badgeClass, 'shadow-2xs font-semibold');

interface AllHomeworkViewProps {
  homework: HomeworkEntry[];
  isLoading: boolean;
  isRefreshing?: boolean;
  onRefresh: (force?: boolean) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedDateFilter: string;
  onDateFilterChange: (date: string) => void;
  completedMap: Record<string, boolean>;
  onToggleCompleted: (id: string) => void;
  onUpdateNote?: (id: string, note: string | null) => void;
  onOpenPreview?: (url: string, filename?: string) => void;
  userSection?: string;
  onNavigate?: (view: string) => void;
}

export const AllHomeworkView: React.FC<AllHomeworkViewProps> = ({
  homework,
  isLoading,
  isRefreshing,
  onRefresh,
  searchQuery,
  onSearchChange,
  selectedDateFilter,
  onDateFilterChange,
  completedMap,
  onToggleCompleted,
  onUpdateNote,
  onOpenPreview,
  userSection,
  onNavigate,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const [sourceFilter, setSourceFilter] = useState<SearchSourceFilter>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [noticeTagFilter, setNoticeTagFilter] = useState<'all' | NoticeTag>('all');
  const [typeFilter, setTypeFilter] = useState<SearchTypeFilter>('all');
  const [classwork, setClasswork] = useState<ClassworkEntry[]>([]);
  const [requests, setRequests] = useState<SectionRequest[]>([]);
  const [isSupportingContentLoading, setIsSupportingContentLoading] = useState(true);

  const {
    notices: circulars,
    isLoading: isCircularsLoading,
    error: circularsError,
    reload: reloadCirculars,
  } = useSchoolNotices('circulars');
  const {
    notices: importantNotices,
    isLoading: isImportantLoading,
    error: importantError,
    reload: reloadImportant,
  } = useSchoolNotices('important');

  const q = useDeferredValue(searchQuery).toLowerCase().trim();
  const hasQuery = q.length > 0;
  const fetchedSectionRef = useRef<string | undefined | null>(null);

  // Classwork/requests are only searched for a non-empty query, so fetch them lazily on first search.
  useEffect(() => {
    if (!hasQuery || fetchedSectionRef.current === (userSection ?? undefined)) return;
    let cancelled = false;
    setIsSupportingContentLoading(true);
    (async () => {
      try {
        const [cw, reqs] = await Promise.all([
          classworkService.getClasswork(userSection),
          requestService.getRequests(userSection),
        ]);
        if (!cancelled) {
          setClasswork(Array.isArray(cw) ? (cw as ClassworkEntry[]) : []);
          setRequests(Array.isArray(reqs) ? (reqs as SectionRequest[]) : []);
          fetchedSectionRef.current = userSection ?? undefined;
        }
      } catch {
        // Search extras are best-effort.
        if (!cancelled) fetchedSectionRef.current = userSection ?? undefined;
      } finally {
        if (!cancelled) setIsSupportingContentLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userSection, hasQuery]);

  const handleSourceFilterChange = useCallback(
    (next: SearchSourceFilter) => {
      if (next === sourceFilter) {
        setSelectedSubject('All');
        setNoticeTagFilter('all');
        return;
      }
      setSourceFilter(next);
      setNoticeTagFilter('all');
      if (next === 'circulars' || next === 'important') {
        setSelectedSubject('All');
      }
    },
    [sourceFilter]
  );

  const handleSelectSubject = useCallback((subject: string) => {
    setNoticeTagFilter('all');
    setSelectedSubject((prev) => (prev === subject ? 'All' : subject));
  }, []);

  const handleSelectNoticeTag = useCallback((tag: NoticeTag) => {
    setSelectedSubject('All');
    setNoticeTagFilter((prev) => (prev === tag ? 'all' : tag));
  }, []);

  const validHomework = useMemo(() => (Array.isArray(homework) ? homework.filter(Boolean) : []), [homework]);

  const availableSubjects = useMemo(() => {
    const fromData = validHomework.map((item) => homeworkSubjectName(item));
    return Array.from(new Set(['School Diary', ...CANONICAL_SUBJECT_NAMES, ...fromData]));
  }, [validHomework]);

  const mainSubjects = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of validHomework) {
      const subject = homeworkSubjectName(item);
      if (subject && subject !== 'School Diary') {
        counts.set(subject, (counts.get(subject) || 0) + 1);
      }
    }
    if (counts.size === 0) return FALLBACK_MAIN_SUBJECTS;

    const mainRank = new Map<string, number>(MAIN_SUBJECT_ORDER.map((name, idx) => [name, idx]));
    return Array.from(counts.keys())
      .sort((a, b) => {
        const ra = mainRank.get(a);
        const rb = mainRank.get(b);
        if (ra !== undefined && rb !== undefined) return ra - rb;
        if (ra !== undefined) return -1;
        if (rb !== undefined) return 1;
        return (counts.get(b) || 0) - (counts.get(a) || 0);
      })
      .slice(0, MAX_ALL_MODE_SUBJECTS);
  }, [validHomework]);

  const recentWindowBounds = useMemo(() => {
    if (typeFilter !== 'recent') return null;
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const windowStart = new Date(todayStart);
    windowStart.setDate(windowStart.getDate() - (RECENT_HOMEWORK_WINDOW_DAYS - 1));
    return { startMs: windowStart.getTime(), endMs: todayStart.getTime() };
  }, [typeFilter]);

  const isInRecentWindow = useCallback(
    (dateStr?: string | null) => {
      if (!recentWindowBounds) return true;
      const time = parseHomeworkDate(dateStr)?.getTime();
      return time !== undefined && time >= recentWindowBounds.startMs && time <= recentWindowBounds.endMs;
    },
    [recentWindowBounds]
  );

  const filteredHomework = useMemo(() => {
    let result = [...validHomework];

    if (selectedSubject !== 'All') {
      result = result.filter((item) => homeworkSubjectName(item) === selectedSubject);
    }

    if (q) {
      result = result.filter((item) => {
        const hwText = item?.homework || '';
        const dateText = item?.date || '';
        const subject = homeworkSubjectName(item).toLowerCase();
        const noteStr = (item?.note || '').toLowerCase();
        return (
          hwText.toLowerCase().includes(q) ||
          subject.includes(q) ||
          dateText.toLowerCase().includes(q) ||
          noteStr.includes(q) ||
          (item?.type && item.type.toLowerCase().includes(q))
        );
      });
    }

    if (selectedDateFilter) {
      result = result.filter((item) => formatToISODate(item?.date) === selectedDateFilter);
    }

    if (typeFilter === 'recent') {
      result = result.filter((item) => isInRecentWindow(item?.date));
    } else if (typeFilter === 'attachment') {
      result = result.filter((item) => Boolean(item?.attachment));
    } else if (typeFilter === 'completed') {
      result = result.filter(
        (item) => Boolean(completedMap[getEntryId(item)]) || item.completed === true
      );
    } else if (typeFilter === 'pending') {
      result = result.filter(
        (item) => !(Boolean(completedMap[getEntryId(item)]) || item.completed === true)
      );
    }

    return result;
  }, [validHomework, selectedSubject, q, selectedDateFilter, typeFilter, completedMap, isInRecentWindow]);

  const filterNotices = useCallback(
    (list: SchoolNotice[]) => {
      if (typeFilter === 'completed' || typeFilter === 'pending') return [];
      return list.filter((notice) => {
        if (!notice) return false;
        if (q && !matchesSchoolNoticeQuery(notice, q)) return false;
        if (selectedDateFilter && formatToISODate(notice.date) !== selectedDateFilter) return false;
        if (typeFilter === 'recent' && !isInRecentWindow(notice.date)) return false;
        if (typeFilter === 'attachment' && getNoticeAttachments(notice).length === 0) return false;
        return true;
      });
    },
    [q, selectedDateFilter, typeFilter, isInRecentWindow]
  );

  const matchingCirculars = useMemo(() => filterNotices(circulars), [circulars, filterNotices]);
  const matchingImportant = useMemo(() => filterNotices(importantNotices), [importantNotices, filterNotices]);

  const matchesActiveNoticeTag = useCallback(
    (notice: SchoolNotice) => {
      if (noticeTagFilter === 'all') return true;
      const tag = getNoticeTag(notice);
      if (sourceFilter === 'all' && noticeTagFilter === 'other') {
        return tag === 'other' || tag === 'circular';
      }
      return tag === noticeTagFilter;
    },
    [noticeTagFilter, sourceFilter]
  );

  const taggedCirculars = useMemo(
    () => matchingCirculars.filter(matchesActiveNoticeTag),
    [matchingCirculars, matchesActiveNoticeTag]
  );

  const taggedImportant = useMemo(
    () => matchingImportant.filter(matchesActiveNoticeTag),
    [matchingImportant, matchesActiveNoticeTag]
  );

  const combinedItems = useMemo<SearchFeedItem[]>(() => {
    const items: SearchFeedItem[] = [];
    let order = 0;

    if (sourceFilter === 'all' || sourceFilter === 'important') {
      const list =
        sourceFilter === 'important'
          ? taggedImportant
          : selectedSubject === 'All'
            ? taggedImportant
            : [];
      for (const notice of list) {
        items.push({
          kind: 'notice',
          date: notice.date || 'School Updates',
          time: parseHomeworkDate(notice.date)?.getTime(),
          rank: 0,
          order: order++,
          notice,
        });
      }
    }

    if (sourceFilter === 'all' || sourceFilter === 'circulars') {
      const list =
        sourceFilter === 'circulars'
          ? taggedCirculars
          : selectedSubject === 'All'
            ? taggedCirculars
            : [];
      for (const notice of list) {
        items.push({
          kind: 'notice',
          date: notice.date || 'School Updates',
          time: parseHomeworkDate(notice.date)?.getTime(),
          rank: 1,
          order: order++,
          notice,
        });
      }
    }

    if (sourceFilter === 'all' || sourceFilter === 'homework') {
      const hwList = sourceFilter === 'all' && noticeTagFilter !== 'all' ? [] : filteredHomework;
      for (const entry of hwList) {
        items.push({
          kind: 'homework',
          date: entry.date || 'School Diary',
          time: parseHomeworkDate(entry.date)?.getTime(),
          rank: 2,
          order: order++,
          entry,
        });
      }
    }

    return items.sort((a, b) => {
      if (a.time !== undefined && b.time !== undefined) {
        if (b.time !== a.time) return b.time - a.time;
        if (a.rank !== b.rank) return a.rank - b.rank;
        return a.order - b.order;
      }
      if (a.time !== undefined) return -1;
      if (b.time !== undefined) return 1;
      if (a.rank !== b.rank) return a.rank - b.rank;
      return a.order - b.order;
    });
  }, [
    sourceFilter,
    selectedSubject,
    noticeTagFilter,
    taggedImportant,
    taggedCirculars,
    filteredHomework,
  ]);

  const matchedClasswork = useMemo(() => {
    if (!q || sourceFilter !== 'all' || noticeTagFilter !== 'all') return [];
    return classwork.filter((item) => {
      const hay = [item.subject, item.title, item.originalFilename, item.filename, item.date, item.studentId]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [classwork, q, sourceFilter, noticeTagFilter]);

  const matchedRequests = useMemo(() => {
    if (!q || sourceFilter !== 'all' || noticeTagFilter !== 'all') return [];
    return requests.filter((item) => {
      const hay = [item.title, item.content, item.category, item.studentId, item.status]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [requests, q, sourceFilter, noticeTagFilter]);

  const { displayedItems, hasMore, isLoadingMore, loadMore, visibleCount, totalCount } = usePagination(combinedItems, 25);

  const grouped = useMemo(() => {
    const groups: { key: string; date: string; items: SearchFeedItem[] }[] = [];
    const map = new Map<string, { key: string; date: string; items: SearchFeedItem[] }>();
    for (const item of displayedItems) {
      const groupKey = formatToISODate(item.date) || item.date;
      let group = map.get(groupKey);
      if (!group) {
        group = { key: groupKey, date: item.date, items: [] };
        map.set(groupKey, group);
        groups.push(group);
      }
      group.items.push(item);
    }
    return groups;
  }, [displayedItems]);

  const hasAnyResults =
    grouped.length > 0 || matchedClasswork.length > 0 || matchedRequests.length > 0;

  const isSourceLoading =
    (sourceFilter === 'circulars' && isCircularsLoading && circulars.length === 0) ||
    (sourceFilter === 'important' && isImportantLoading && importantNotices.length === 0) ||
    (sourceFilter === 'homework' && isLoading && validHomework.length === 0) ||
    (sourceFilter === 'all' &&
      validHomework.length === 0 &&
      circulars.length === 0 &&
      importantNotices.length === 0 &&
      (isLoading || isCircularsLoading || isImportantLoading));

  const isResultLoading =
    isSourceLoading || (hasQuery && isSupportingContentLoading && grouped.length === 0);

  const activeNoticeError =
    sourceFilter === 'circulars' && circularsError && circulars.length === 0
      ? { message: circularsError, retry: () => void reloadCirculars(true), label: 'circulars' }
      : sourceFilter === 'important' && importantError && importantNotices.length === 0
        ? { message: importantError, retry: () => void reloadImportant(true), label: 'important updates' }
        : null;

  const sourceOptions: ReadonlyArray<{
    key: SearchSourceFilter;
    label: string;
    icon: Parameters<typeof Reicon>[0]['name'];
    activeClassName?: string;
    pigmentClassName?: string;
  }> = [
    {
      key: 'all',
      label: 'All',
      icon: 'layers',
    },
    {
      key: 'homework',
      label: 'Homework',
      icon: 'notebook-pen',
      activeClassName:
        'border-emerald-300/80 text-emerald-800 dark:border-emerald-700/60 dark:text-emerald-300 shadow-2xs font-semibold',
      pigmentClassName: 'bg-emerald-100/90 dark:bg-emerald-950/60',
    },
    {
      key: 'circulars',
      label: 'Circulars',
      icon: 'scroll-text',
      activeClassName:
        'border-sky-300/80 text-sky-800 dark:border-sky-700/60 dark:text-sky-300 shadow-2xs font-semibold',
      pigmentClassName: 'bg-sky-100/90 dark:bg-sky-950/60',
    },
    {
      key: 'important',
      label: 'Important',
      icon: 'megaphone',
      activeClassName:
        'border-rose-300/80 text-rose-800 dark:border-rose-700/60 dark:text-rose-300 shadow-2xs font-semibold',
      pigmentClassName: 'bg-rose-100/90 dark:bg-rose-950/60',
    },
  ];

  const aheadPills = useMemo(() => {
    if (sourceFilter === 'homework') {
      return availableSubjects.map((subject) => ({
        key: `subject:${subject}`,
        label: subject,
        isSelected: selectedSubject === subject,
        activeClassName: subjectActiveClass(subject),
        onClick: () => handleSelectSubject(subject),
      }));
    }
    if (sourceFilter === 'circulars') {
      return CIRCULAR_NOTICE_FILTERS.filter((f) => f.key !== 'all').map((filter) => ({
        key: `circular-tag:${filter.key}`,
        label: filter.label,
        isSelected: noticeTagFilter === filter.key,
        activeClassName: noticeActiveClass(filter.key as NoticeTag),
        onClick: () => handleSelectNoticeTag(filter.key as NoticeTag),
      }));
    }
    if (sourceFilter === 'important') {
      return IMPORTANT_NOTICE_FILTERS.filter((f) => f.key !== 'all').map((filter) => ({
        key: `important-tag:${filter.key}`,
        label: filter.label,
        isSelected: noticeTagFilter === filter.key,
        activeClassName: noticeActiveClass(filter.key as NoticeTag),
        onClick: () => handleSelectNoticeTag(filter.key as NoticeTag),
      }));
    }
    return [
      ...mainSubjects.map((subject) => ({
        key: `subject:${subject}`,
        label: subject,
        isSelected: selectedSubject === subject,
        activeClassName: subjectActiveClass(subject),
        onClick: () => handleSelectSubject(subject),
      })),
      ...ALL_NOTICE_TAG_FILTERS.map((filter) => ({
        key: `notice-tag:${filter.key}`,
        label: filter.label,
        isSelected: noticeTagFilter === filter.key,
        activeClassName: noticeActiveClass(filter.key),
        onClick: () => handleSelectNoticeTag(filter.key),
      })),
    ];
  }, [
    sourceFilter,
    availableSubjects,
    mainSubjects,
    selectedSubject,
    noticeTagFilter,
    handleSelectSubject,
    handleSelectNoticeTag,
  ]);

  const aheadAriaLabel =
    sourceFilter === 'circulars'
      ? 'Filter circulars'
      : sourceFilter === 'important'
        ? 'Filter important updates'
        : sourceFilter === 'homework'
          ? 'Filter by subject'
          : 'Filter by subject or update category';

  const pillClassName = (isSelected: boolean, customActive?: string) =>
    cn(
      'relative overflow-hidden px-3.5 py-1.5 sm:px-3 sm:py-1 rounded-full text-xs font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-300 ease-out motion-reduce:transition-none shrink-0 cursor-pointer touch-manipulation active:scale-[0.98] inline-flex items-center gap-1.5 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400/40 dark:focus-visible:ring-neutral-600/50',
      isSelected
        ? customActive ||
            'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white shadow-2xs font-semibold'
        : 'bg-neutral-100/80 text-neutral-600 border-neutral-200/60 dark:bg-neutral-800/60 dark:text-neutral-400 dark:border-neutral-800 hover:bg-neutral-200/80 dark:hover:bg-neutral-700/80 hover:text-neutral-900 dark:hover:text-neutral-100'
    );

  const feedHeading =
    sourceFilter === 'homework'
      ? 'Homework'
      : sourceFilter === 'circulars'
        ? 'Circulars'
        : sourceFilter === 'important'
          ? 'Important'
          : 'Results';

  const loadingLabel = q
    ? 'Searching homework, circulars, important, classwork, and requests…'
    : sourceFilter === 'circulars'
      ? 'Loading circulars…'
      : sourceFilter === 'important'
        ? 'Loading important updates…'
        : sourceFilter === 'homework'
          ? 'Loading homework…'
          : 'Loading homework and school updates…';

  const emptyTitle = q
    ? 'Nothing matched'
    : sourceFilter === 'circulars'
      ? 'No circulars found'
      : sourceFilter === 'important'
        ? 'No important updates found'
        : sourceFilter === 'homework'
          ? 'No homework found'
          : 'No results found';

  const emptySubtitle = q
    ? 'Try another word - search covers homework, circulars, important updates, classwork, and requests.'
    : 'No items match your active filters.';

  const handleRefreshAll = () => {
    onRefresh(true);
    void reloadCirculars(true);
    void reloadImportant(true);
  };

  const feedTransitionKey = `${isResultLoading ? 'loading' : 'ready'}:${sourceFilter}:${selectedSubject}:${noticeTagFilter}:${typeFilter}:${selectedDateFilter}`;
  let cardStaggerIndex = 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Search"
        description="Find homework, circulars, important updates, classwork, and requests in one place"
        actions={
          <RefreshButton
            onRefresh={handleRefreshAll}
            isRefreshing={isLoading || isRefreshing || isCircularsLoading || isImportantLoading}
          />
        }
      />

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <SearchBar
          value={searchQuery}
          onChange={onSearchChange}
          inputRef={searchInputRef}
          typeFilter={typeFilter}
          onTypeFilterChange={setTypeFilter}
        />
        <DateFilter value={selectedDateFilter} onChange={onDateFilterChange} />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-0.5 max-w-full no-scrollbar scroll-smooth touch-pan-x -mx-4 px-4 sm:mx-0 sm:px-0">
        <div
          className="flex items-center gap-1.5 shrink-0"
          role="group"
          aria-label="Filter by content type"
        >
          {sourceOptions.map((option) => {
            const isSelected = sourceFilter === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => handleSourceFilterChange(option.key)}
                aria-pressed={isSelected}
                className={pillClassName(isSelected, option.activeClassName)}
              >
                <AnimatePresence initial={false}>
                  {isSelected && option.pigmentClassName && (
                    <motion.span
                      key={`${option.key}-pigment`}
                      aria-hidden="true"
                      data-testid="source-pill-pigment"
                      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.72 }}
                      animate={{
                        opacity: 1,
                        scale: 1,
                        transition: { duration: prefersReducedMotion ? 0 : 0.26, ease: BLUR_EASE },
                      }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0, transition: { duration: 0 } }
                          : { opacity: 0, scale: 0.9, transition: { duration: 0.16, ease: BLUR_EASE } }
                      }
                      className={cn(
                        'pointer-events-none absolute inset-0 rounded-full',
                        option.pigmentClassName
                      )}
                    />
                  )}
                </AnimatePresence>
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <Reicon name={option.icon} size={13} />
                  <span>{option.label}</span>
                </span>
              </button>
            );
          })}
        </div>

        <span
          aria-hidden="true"
          data-testid="search-filter-divider"
          className="h-4 w-px shrink-0 bg-neutral-300/80 dark:bg-neutral-700/80 mx-0.5"
        />

        <div className="relative flex items-center min-w-0 shrink-0">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={sourceFilter}
              role="group"
              aria-label={aheadAriaLabel}
              initial={
                prefersReducedMotion
                  ? false
                  : { opacity: 0, filter: 'blur(8px)', x: 8 }
              }
              animate={{
                opacity: 1,
                filter: 'blur(0px)',
                x: 0,
                transition: { duration: prefersReducedMotion ? 0 : 0.22, ease: BLUR_EASE },
              }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, transition: { duration: 0 } }
                  : {
                      opacity: 0,
                      filter: 'blur(8px)',
                      x: -6,
                      transition: { duration: 0.16, ease: BLUR_EASE },
                    }
              }
              className="flex items-center gap-1.5"
            >
              {aheadPills.map((pill, index) => (
                <motion.button
                  key={pill.key}
                  type="button"
                  onClick={pill.onClick}
                  aria-pressed={pill.isSelected}
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, filter: 'blur(6px)', x: 6 }
                  }
                  animate={{
                    opacity: 1,
                    filter: 'blur(0px)',
                    x: 0,
                    transition: {
                      duration: prefersReducedMotion ? 0 : 0.2,
                      delay: prefersReducedMotion ? 0 : Math.min(index, 10) * 0.018,
                      ease: BLUR_EASE,
                    },
                  }}
                  className={pillClassName(pill.isSelected, pill.activeClassName)}
                >
                  {pill.label}
                </motion.button>
              ))}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="relative">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={feedTransitionKey}
            data-testid="search-results-transition"
            initial={prefersReducedMotion ? false : { opacity: 0, filter: 'blur(8px)', y: 8 }}
            animate={{
              opacity: 1,
              filter: 'blur(0px)',
              y: 0,
              transition: { duration: prefersReducedMotion ? 0 : 0.22, ease: BLUR_EASE },
            }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0 } }
                : {
                    opacity: 0,
                    filter: 'blur(8px)',
                    y: -4,
                    transition: { duration: 0.11, ease: BLUR_EASE },
                  }
            }
            className="w-full"
          >
            {isResultLoading ? (
              <LoadingSkeleton label={loadingLabel} />
            ) : activeNoticeError ? (
                <EmptyState
                  type="notices"
                  illustration="error-warning"
                  title={`Could not load ${activeNoticeError.label}`}
                  description={activeNoticeError.message}
                  action={
                    <button
                      type="button"
                      onClick={activeNoticeError.retry}
                      className="rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-neutral-900 cursor-pointer"
                    >
                      Try again
                    </button>
                  }
                />
              ) : !hasAnyResults ? (
                <EmptyState
                  type="search"
                  title={emptyTitle}
                  subtitle={emptySubtitle}
                />
              ) : (
                <div key={`q:${q}`} className="blur-reveal-enter motion-reduce:animate-none space-y-8">
                  {grouped.length > 0 && (
                    <div className="space-y-6">
                      {q && (
                        <h2 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                          {feedHeading}
                          <span className="tabular-nums font-medium">({combinedItems.length})</span>
                        </h2>
                      )}
                      {grouped.map((group) => {
                        const hasHw = group.items.some((item) => item.kind === 'homework');
                        const hasNotice = group.items.some((item) => item.kind === 'notice');
                        const singularLabel = hasHw && !hasNotice ? 'assignment' : !hasHw && hasNotice ? 'update' : 'item';
                        const pluralLabel = hasHw && !hasNotice ? 'assignments' : !hasHw && hasNotice ? 'updates' : 'items';

                        return (
                          <section key={group.key} className="space-y-3">
                            <DateHeader
                              dateStr={group.date}
                              count={group.items.length}
                              singularLabel={singularLabel}
                              pluralLabel={pluralLabel}
                            />
                            <div className="space-y-2.5">
                              {group.items.map((item, idx) => {
                                const staggerIndex = cardStaggerIndex++;
                                const cardKey =
                                  item.kind === 'notice'
                                    ? `notice-${item.notice.kind}-${item.notice.id}`
                                    : `hw-${item.entry.id || getEntryId(item.entry) || idx}`;

                                return (
                                  <motion.div
                                    key={cardKey}
                                    initial={
                                      prefersReducedMotion
                                        ? false
                                        : { opacity: 0, filter: 'blur(6px)', y: 8 }
                                    }
                                    animate={{
                                      opacity: 1,
                                      filter: 'blur(0px)',
                                      y: 0,
                                      transition: {
                                        duration: prefersReducedMotion ? 0 : 0.22,
                                        delay: prefersReducedMotion
                                          ? 0
                                          : Math.min(staggerIndex, 8) * 0.025,
                                        ease: BLUR_EASE,
                                      },
                                    }}
                                  >
                                    {item.kind === 'notice' ? (
                                      <NoticeCard
                                        notice={item.notice}
                                        onOpenPreview={onOpenPreview || (() => undefined)}
                                        showKindBadge
                                      />
                                    ) : (
                                      <HomeworkCard
                                        item={item.entry}
                                        isCompleted={
                                          Boolean(completedMap[getEntryId(item.entry)]) ||
                                          item.entry.completed === true
                                        }
                                        onToggleCompleted={() =>
                                          onToggleCompleted(getEntryId(item.entry))
                                        }
                                        onUpdateNote={onUpdateNote}
                                        onOpenPreview={onOpenPreview}
                                      />
                                    )}
                                  </motion.div>
                                );
                              })}
                            </div>
                          </section>
                        );
                      })}

                      <LoadMoreButton
                        hasMore={hasMore}
                        isLoadingMore={isLoadingMore}
                        onLoadMore={loadMore}
                        visibleCount={visibleCount}
                        totalCount={totalCount}
                      />
                    </div>
                  )}

                  {matchedClasswork.length > 0 && (
                    <section className="space-y-3">
                      <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                        <Reicon name="upload" size={14} preset="lift" className="w-3.5 h-3.5" /> Classwork
                        <span className="tabular-nums normal-case tracking-normal font-medium">({matchedClasswork.length})</span>
                      </h2>
                      <div className="space-y-2">
                        {matchedClasswork.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              const filename = item.originalFilename || item.filename || '';
                              const previewable = item.mimeType?.startsWith('image/') || /\.(?:png|jpe?g|webp|gif|svg|pdf|docx?)$/i.test(filename);
                              if (previewable && item.fileUrl && onOpenPreview) onOpenPreview(item.fileUrl, filename);
                              else onNavigate?.('classwork');
                            }}
                            className={cn(
                              'w-full text-left rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#141417] p-3.5',
                              'hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors cursor-pointer'
                            )}
                          >
                            <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-50">{item.subject}</p>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-2">
                              {item.title || item.originalFilename || item.filename || 'Classwork file'}
                            </p>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {matchedRequests.length > 0 && (
                    <section className="space-y-3">
                      <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                        <Reicon name="heart-handshake" size={14} preset="scale" className="w-3.5 h-3.5" /> Requests
                        <span className="tabular-nums normal-case tracking-normal font-medium">({matchedRequests.length})</span>
                      </h2>
                      <div className="space-y-2">
                        {matchedRequests.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onNavigate?.('requests')}
                            className={cn(
                              'w-full text-left rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-[#141417] p-3.5',
                              'hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors cursor-pointer'
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-50 truncate">{item.title}</p>
                              <span className="text-[10px] font-medium capitalize text-neutral-400 shrink-0">
                                {item.status}
                              </span>
                            </div>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-2">{item.content}</p>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      <ScrollToTopButton />
    </div>
  );
};

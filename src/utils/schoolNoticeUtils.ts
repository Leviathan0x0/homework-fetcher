import { SchoolNotice } from '../types/homework';
import { parseHomeworkDate } from './dateUtils';
import { getNoticeTag, NOTICE_TAG_META } from './noticeTags';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export const RECENT_SCHOOL_NOTICE_MAX_AGE_DAYS = 3;

function calendarDayNumber(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MILLISECONDS_PER_DAY;
}

export function isRecentSchoolNotice(
  dateValue: string | null | undefined,
  today = new Date(),
  maxAgeDays = RECENT_SCHOOL_NOTICE_MAX_AGE_DAYS
): boolean {
  const publishedAt = parseHomeworkDate(dateValue);
  if (!publishedAt) return false;

  const ageInDays = calendarDayNumber(today) - calendarDayNumber(publishedAt);
  return ageInDays >= 0 && ageInDays <= maxAgeDays;
}

export function countRecentSchoolNotices(
  notices: SchoolNotice[],
  today = new Date(),
  maxAgeDays = RECENT_SCHOOL_NOTICE_MAX_AGE_DAYS
): number {
  return notices.filter((notice) => isRecentSchoolNotice(notice.date, today, maxAgeDays)).length;
}

export function matchesSchoolNoticeQuery(notice: SchoolNotice, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const tagLabel = NOTICE_TAG_META[getNoticeTag(notice)]?.label;
  const attachmentNames = (notice.attachments || [])
    .map((attachment) => attachment?.name)
    .filter(Boolean);

  const haystack = [
    notice.title,
    notice.content,
    notice.date,
    notice.type,
    notice.kind === 'circulars' ? 'circular circulars' : 'important',
    tagLabel,
    notice.attachmentName,
    ...attachmentNames,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return haystack.includes(q);
}

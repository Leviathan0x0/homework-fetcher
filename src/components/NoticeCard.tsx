import React from 'react';
import type { SchoolNotice, SchoolNoticeAttachment } from '../types/homework';
import { cn } from '../utils/cn';
import { formatNoticeContent } from '../utils/noticeFormatting';
import { getNoticeTag, NOTICE_TAG_META } from '../utils/noticeTags';
import { AttachmentPreviewRow } from './AttachmentPreviewRow';
import { MarkdownRenderer } from './MarkdownRenderer';

export function getNoticeAttachments(notice: SchoolNotice): SchoolNoticeAttachment[] {
  if (Array.isArray(notice.attachments) && notice.attachments.length > 0) {
    return notice.attachments.filter((item) => Boolean(item?.url));
  }
  return notice.attachment
    ? [{ url: notice.attachment, name: notice.attachmentName || null }]
    : [];
}

interface NoticeCardProps {
  notice: SchoolNotice;
  onOpenPreview: (url: string, filename?: string) => void;
  /** Kept for caller compatibility; source pill ("Circular" / "Important") now renders on the right header cluster to match HomeworkCard. */
  showKindBadge?: boolean;
}

export const NoticeCard = React.memo(function NoticeCard({
  notice,
  onOpenPreview,
}: NoticeCardProps) {
  const tag = getNoticeTag(notice);
  const tagMeta = NOTICE_TAG_META[tag];
  const attachments = getNoticeAttachments(notice);

  const kindLabel = notice.kind === 'important' ? 'Important' : 'Circular';
  const topicLabel = tag === 'circular' ? 'Other' : tagMeta.label;

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-2xs transition-shadow duration-200 hover:border-neutral-300 hover:shadow-md dark:border-neutral-800/80 dark:bg-[#141417] dark:hover:border-neutral-700">
      <div className="p-3.5 sm:p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <span
            className={cn(
              'inline-flex cursor-default items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold',
              tagMeta.badgeClass
            )}
          >
            {topicLabel}
          </span>

          <div className="flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-neutral-500 dark:text-neutral-400 sm:text-[11px]">
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-neutral-600 dark:bg-neutral-800/80 dark:text-neutral-400">
              {kindLabel}
            </span>
            {notice.date && <span>{notice.date}</span>}
          </div>
        </div>

        {notice.title && (
          <h2 className="mb-1 text-sm font-semibold leading-snug tracking-tight text-neutral-900 dark:text-neutral-50">
            {notice.title}
          </h2>
        )}
        <div className="max-w-3xl whitespace-pre-wrap break-words text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
          <MarkdownRenderer content={formatNoticeContent(notice.content)} />
        </div>
      </div>

      {attachments.length > 0 && (
        <div className="border-t border-neutral-200 px-3.5 py-2 dark:border-neutral-800/80 sm:px-4">
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800/80">
            {attachments.map((attachment, index) => {
              const name = attachment.name || `Attachment ${index + 1}`;
              return (
                <AttachmentPreviewRow
                  key={`${attachment.url}-${index}`}
                  url={attachment.url}
                  name={name}
                  onOpenPreview={onOpenPreview}
                  iconColorClassName={tagMeta.iconColorClassName}
                  iconPrimaryColor={tagMeta.iconPrimaryColor}
                  iconSecondaryColor={tagMeta.iconSecondaryColor}
                  actionClassName={tagMeta.iconColorClassName}
                  fallbackDetail="School attachment"
                />
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
});

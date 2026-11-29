import React from 'react';
import { cn } from '../utils/cn';
import type { NoticeTag } from '../utils/noticeTags';

export interface NoticeTagFilterOption {
  key: 'all' | NoticeTag;
  label: string;
}

interface NoticeTagFilterPillsProps {
  options: ReadonlyArray<NoticeTagFilterOption>;
  selectedTag: 'all' | NoticeTag;
  onSelectTag: (tag: 'all' | NoticeTag) => void;
  ariaLabel: string;
}

export const NoticeTagFilterPills: React.FC<NoticeTagFilterPillsProps> = React.memo(({
  options,
  selectedTag,
  onSelectTag,
  ariaLabel,
}) => (
  <div
    className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full no-scrollbar"
    role="group"
    aria-label={ariaLabel}
  >
    {options.map((filter) => {
      const isSelected = selectedTag === filter.key;
      return (
        <button
          key={filter.key}
          type="button"
          onClick={() => onSelectTag(filter.key)}
          aria-pressed={isSelected}
          className={cn(
            'px-3 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 shrink-0 cursor-pointer active:scale-95 inline-flex items-center gap-1.5',
            isSelected
              ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-2xs font-semibold'
              : 'bg-neutral-200/70 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-800'
          )}
        >
          <span>{filter.label}</span>
        </button>
      );
    })}
  </div>
));
NoticeTagFilterPills.displayName = 'NoticeTagFilterPills';

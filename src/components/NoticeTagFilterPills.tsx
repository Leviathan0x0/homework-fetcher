import React from 'react';
import { NOTICE_TAG_META, type NoticeTag } from '../utils/noticeTags';
import { filterPillClass } from './SubjectFilterPills';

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
    className="flex items-center gap-2 overflow-x-auto pb-0.5 max-w-full no-scrollbar scroll-smooth touch-pan-x"
    role="group"
    aria-label={ariaLabel}
  >
    {options.map((filter) => {
      const isSelected = selectedTag === filter.key;
      const tagClass =
        isSelected && filter.key !== 'all' ? NOTICE_TAG_META[filter.key].badgeClass : undefined;
      return (
        <button
          key={filter.key}
          type="button"
          onClick={() => onSelectTag(filter.key)}
          aria-pressed={isSelected}
          className={filterPillClass(isSelected, tagClass)}
        >
          <span>{filter.label}</span>
        </button>
      );
    })}
  </div>
));
NoticeTagFilterPills.displayName = 'NoticeTagFilterPills';

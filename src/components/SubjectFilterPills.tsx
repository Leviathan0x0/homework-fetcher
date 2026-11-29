import React from 'react';
import { cn } from '../utils/cn';
import { detectSubject } from '../utils/subjectDetector';

const FILTER_PILL_BASE_CLASS =
  'px-3.5 py-1.5 sm:px-3 sm:py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer touch-manipulation active:scale-[0.98] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400/40 dark:focus-visible:ring-neutral-600/50';

const FILTER_PILL_ACTIVE_CLASS =
  'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-neutral-900 dark:border-white shadow-2xs font-semibold';

const FILTER_PILL_INACTIVE_CLASS =
  'bg-neutral-100/80 text-neutral-600 border-neutral-200/60 dark:bg-neutral-800/60 dark:text-neutral-400 dark:border-neutral-800 hover:bg-neutral-200/80 dark:hover:bg-neutral-700/80 hover:text-neutral-900 dark:hover:text-neutral-100';

/** Returns the shared filter pill classes used in Attachments, Classwork, and Requests. */
export function filterPillClass(isActive: boolean, extraClassName?: string): string {
  return cn(
    FILTER_PILL_BASE_CLASS,
    isActive ? FILTER_PILL_ACTIVE_CLASS : FILTER_PILL_INACTIVE_CLASS,
    extraClassName
  );
}

interface SubjectFilterPillsProps {
  subjects: string[];
  selectedSubject: string;
  onSelectSubject: (subject: string) => void;
}

export const SubjectFilterPills: React.FC<SubjectFilterPillsProps> = React.memo(({
  subjects,
  selectedSubject,
  onSelectSubject,
}) => {
  if (subjects.length <= 1) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar scroll-smooth touch-pan-x -mx-4 px-4 sm:mx-0 sm:px-0">
      <button
        onClick={() => onSelectSubject('All')}
        className={filterPillClass(selectedSubject === 'All')}
      >
        All Subjects
      </button>

      {subjects.map((subject) => {
        const isSelected = selectedSubject === subject;
        return (
          <button
            key={subject}
            onClick={() => onSelectSubject(subject)}
            className={filterPillClass(
              isSelected,
              isSelected ? detectSubject('', subject).badgeClass : undefined
            )}
          >
            {subject}
          </button>
        );
      })}
    </div>
  );
});
SubjectFilterPills.displayName = 'SubjectFilterPills';

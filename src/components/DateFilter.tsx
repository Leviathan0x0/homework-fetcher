import React, { useRef } from 'react';
import { cn } from '../utils/cn';
import { SEARCH_TOOLBAR_CONTROL_CLASS } from './SearchBar';
import { Reicon } from './ui/reicon';

interface DateFilterProps {
  value: string;
  onChange: (val: string) => void;
}

export const DateFilter: React.FC<DateFilterProps> = React.memo(({ value, onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleOpenPicker = () => {
    try {
      inputRef.current?.showPicker?.();
    } catch {
      inputRef.current?.focus();
    }
  };

  return (
    <div
      onClick={handleOpenPicker}
      className={cn(
        'group/datefilter relative flex items-center gap-2.5 pl-3.5 pr-3 w-full sm:w-auto shrink-0 cursor-pointer',
        value && 'pr-2',
        SEARCH_TOOLBAR_CONTROL_CLASS
      )}
    >
      <Reicon
        name="calendar"
        size={16}
        className="text-neutral-400 shrink-0 pointer-events-none transition-colors duration-200 group-focus-within/datefilter:text-neutral-700 dark:group-focus-within/datefilter:text-neutral-200"
      />
      <input
        ref={inputRef}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Filter by date"
        className={cn(
          'app-date-input h-full flex-1 sm:flex-none sm:w-[7rem] bg-transparent border-0 outline-none p-0 text-sm leading-none cursor-pointer appearance-none focus:ring-0 focus:border-0',
          value
            ? 'text-neutral-900 dark:text-neutral-100'
            : 'text-neutral-400 focus:text-neutral-900 dark:focus:text-neutral-100'
        )}
        title="Filter by date"
      />
      {value && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onChange('');
          }}
          aria-label="Clear date filter"
          className="group/clear shrink-0 inline-flex items-center justify-center size-7 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-lg touch-manipulation cursor-pointer active:scale-90 transition-transform duration-150"
          title="Clear date filter"
        >
          <Reicon name="x" size={14} className="transition-transform duration-200 group-hover/clear:rotate-90" />
        </button>
      )}
    </div>
  );
});
DateFilter.displayName = 'DateFilter';

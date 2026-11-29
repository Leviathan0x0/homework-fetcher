import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DateFilter } from '../components/DateFilter';
import { SearchBar } from '../components/SearchBar';

describe('SearchBar', () => {
  it('uses one accessible clear control and suppresses the native search control', () => {
    const onChange = vi.fn();
    render(<SearchBar value="history" onChange={onChange} />);

    const input = screen.getByRole('searchbox');
    expect(input.className).toContain('app-search-input');

    const clearButton = screen.getByRole('button', { name: 'Clear search' });
    fireEvent.click(clearButton);
    expect(onChange).toHaveBeenCalledWith('');
    expect(screen.getAllByRole('button', { name: 'Clear search' })).toHaveLength(1);
  });

  it('renders the filter icon at the same 16px weight as the search and calendar icons', () => {
    render(<SearchBar value="" onChange={vi.fn()} typeFilter="all" onTypeFilterChange={vi.fn()} />);

    const filterButton = screen.getByRole('button', { name: 'Search filters' });
    const filterSvg = filterButton.querySelector('svg');
    expect(filterSvg).toHaveAttribute('width', '16');
    expect(filterSvg).toHaveAttribute('height', '16');
  });

  it('gives DateFilter the same border, radius, height, and muted icon/placeholder colors as SearchBar', () => {
    const { container: searchContainer } = render(
      <SearchBar value="" onChange={vi.fn()} typeFilter="all" onTypeFilterChange={vi.fn()} />
    );
    const { container: dateContainer } = render(<DateFilter value="" onChange={vi.fn()} />);

    const searchShell = searchContainer.firstElementChild as HTMLElement;
    const dateShell = dateContainer.firstElementChild as HTMLElement;
    const filterButton = screen.getByRole('button', { name: 'Search filters' });
    const dateInput = dateContainer.querySelector('input[type="date"]') as HTMLInputElement;

    for (const cls of [
      'h-11',
      'sm:h-10',
      'rounded-xl',
      'border',
      'border-neutral-300/80',
      'dark:border-neutral-800',
      'shadow-2xs',
    ]) {
      expect(searchShell.className).toContain(cls);
      expect(dateShell.className).toContain(cls);
    }

    expect(filterButton.className).toContain('text-neutral-400');
    expect(dateInput.className).toContain('text-neutral-400');
    expect(dateInput.className).toContain('text-sm');
  });
});

/**
 * r369 — a failed research load must not paint fabricated zeros in the
 * library's research KPI band: the cells ride the honest «—» register
 * (data-empty), the same one pending uses.
 */
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LibraryPage from '../../src/pages/student/LibraryPage';

vi.mock('../../src/hooks/useResources', () => ({
  useBooks: () => ({
    data: { data: [], meta: { page: 1, limit: 24, total: 0, totalPages: 1 } },
    isPending: false, isError: false, error: null, refetch: vi.fn(),
  }),
  usePublishedResearch: () => ({ data: undefined, isPending: false, isError: true, error: new Error('boom'), refetch: vi.fn() }),
  useResearchSearch: () => ({ data: undefined, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useMyLoans: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useBorrowBook: () => ({ mutateAsync: vi.fn(), mutate: vi.fn(), isPending: false }),
  useReturnLoan: () => ({ mutateAsync: vi.fn(), mutate: vi.fn(), isPending: false }),
}));

describe('LibraryPage — failed research load (r369)', () => {
  it('the research band shows «—» cells, never fabricated zeros', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/student/library?tab=research']}>
        <LibraryPage />
      </MemoryRouter>,
    );
    const cells = container.querySelectorAll('.sg-kpi[data-empty="true"]');
    expect(cells.length).toBe(4);
    for (const c of Array.from(cells)) expect(c.querySelector('.sg-kpi-value')?.textContent).toBe('—');
  });
});

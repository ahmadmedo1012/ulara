import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../src/lib/api', () => ({
  api: {
    get: vi.fn(async (url: string) => {
      if (url === '/teacher/me/offerings') {
        return { data: { data: [{ id: 'o1', term: '2026-F', course: { name: 'شبكات', code: 'CS1' } }] } };
      }
      if (url.endsWith('/analytics')) throw new Error('analytics down');
      return { data: { data: [] } };
    }),
    post: vi.fn(),
  },
  unwrap: <T,>(promise: Promise<{ data: { data: T } }>): Promise<T> => promise.then((r) => r.data.data),
}));

import { PerformancePage } from '../../src/pages/teacher/TeacherPages';

describe('PerformancePage', () => {
  it('shows the roster-derived page when analytics is down', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <PerformancePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(await screen.findByText(/توزيع الدرجات: شبكات/)).toBeInTheDocument();
  });
});

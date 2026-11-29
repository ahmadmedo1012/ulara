/**
 * r369 — a failed roster load must not paint fabricated zeros in the
 * teacher students KPI band: the cells ride the honest «—» register
 * (data-empty), the same one pending uses.
 */
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { StudentsListPage } from '../../src/pages/teacher/TeacherPages';

vi.mock('../../src/hooks/resources/invites', () => ({
  useInvites: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useCreateInvite: () => ({ mutate: vi.fn(), isPending: false, isError: false, error: null }),
  useRevokeInvite: () => ({ mutate: vi.fn(), isPending: false, isError: false, error: null }),
}));

vi.mock('../../src/hooks/useResources', () => ({
  useTeacherOfferings: () => ({
    data: [{
      id: 'off1', term: '2026-1', room: 'قاعة 12', capacity: 40,
      course: { id: 'c1', code: 'SE101', name: 'هندسة البرمجيات', iconEmoji: null, themeColor: null, credits: 3 },
      _count: { enrollments: 2, assignments: 1, lectures: 4, examTemplates: 0 }, schedule: [],
    }],
    isPending: false, isError: false, error: null, refetch: vi.fn(),
  }),
  useTeacherStudents: () => ({ data: undefined, isPending: false, isError: true, error: new Error('boom'), refetch: vi.fn() }),
}));

describe('StudentsListPage — failed roster load (r369)', () => {
  it('the band shows «—» cells, never fabricated zeros', () => {
    const { container } = render(<MemoryRouter><StudentsListPage /></MemoryRouter>);
    const cells = container.querySelectorAll('.sg-kpi[data-empty="true"]');
    expect(cells.length).toBe(2);
    for (const c of Array.from(cells)) expect(c.querySelector('.sg-kpi-value')?.textContent).toBe('—');
  });
});

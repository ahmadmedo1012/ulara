/** r425 FS3 — «العمل الآن»: the teacher home's decision strip.
 * Pure helpers (attendance-alert count, day total) + feed rows that
 * carry course context and relative time (r391 hid both). */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  TeacherDashboardPage,
  visibleAttendanceAlerts,
  workNowTotal,
} from '../../src/pages/teacher/TeacherDashboardPage';

const mocks = vi.hoisted(() => ({
  dashboard: null as Record<string, unknown> | null,
  pending: [] as Array<Record<string, unknown>>,
  research: [] as Array<Record<string, unknown>>,
}));

vi.mock('../../src/hooks/useResources', () => ({
  useTeacherDashboard: () => ({
    data: mocks.dashboard,
    isPending: !mocks.dashboard,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useTeacherOfferings: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  usePendingSubmissions: () => ({ data: mocks.pending, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useResearchQueue: () => ({ data: mocks.research, isPending: false, isError: false, error: null, refetch: vi.fn() }),
}));

function feedRow(kind: string, extra: Record<string, unknown> = {}) {
  return {
    kind,
    id: `${kind}-1`,
    author: { firstName: 'سارة', lastName: 'خالد', avatarInitials: null, avatarColor: null },
    meta: 'SE101 · 2026-1',
    when: new Date(Date.now() - 3_600_000).toISOString(),
    title: 'سلّم سارة خالد واجب الوحدة الثالثة',
    actionTo: '/teacher/assignments',
    ...extra,
  };
}

function dashboardWith(feed: Array<Record<string, unknown>>) {
  return {
    kpi: { studentCount: 12, avgGradePct: 80, attendancePct: 90, needsReview: 0 },
    pendingGrading: [],
    trend: [],
    feed,
  };
}

describe('r425 FS3 — pure helpers', () => {
  it('visibleAttendanceAlerts counts only attendance rows', () => {
    const feed = [
      feedRow('submissions'),
      feedRow('attendance'),
      feedRow('attendance'),
      feedRow('research'),
    ] as never;
    expect(visibleAttendanceAlerts(feed)).toBe(2);
  });

  it('workNowTotal sums the three streams and never goes negative', () => {
    expect(workNowTotal(3, 1, 2)).toBe(6);
    expect(workNowTotal(-5, 0, 0)).toBe(0);
    expect(workNowTotal(0, 0, 0)).toBe(0);
  });
});

describe('r425 FS3 — the WorkNow strip on the home', () => {
  it('renders the decision line with direct queues when work waits', () => {
    mocks.dashboard = dashboardWith([
      feedRow('submissions', { late: true }),
      feedRow('attendance'),
    ]);
    mocks.pending = [{ id: 'p1' }, { id: 'p2' }];
    mocks.research = [{ id: 'r1', status: 'CHECKS_PASSED' }];

    render(
      <MemoryRouter>
        <TeacherDashboardPage />
      </MemoryRouter>,
    );

    const strip = screen.getByText(/العمل الآن/).closest('[role="status"]');
    expect(strip).not.toBeNull();
    expect(strip!.textContent).toContain('العمل الآن');
    expect(screen.getByRole('link', { name: 'ابدأ التصحيح' })).toHaveAttribute('href', '/teacher/assignments');
    expect(screen.getByRole('link', { name: 'راجِع البحوث' })).toHaveAttribute('href', '/teacher/research');
    expect(screen.getByRole('link', { name: 'تنبيهات الحضور' })).toHaveAttribute('href', '/teacher/alerts');
  });

  it('feed rows carry course context + relative time + the late chip', () => {
    mocks.dashboard = dashboardWith([feedRow('submissions', { late: true })]);
    mocks.pending = [];
    mocks.research = [];

    render(
      <MemoryRouter>
        <TeacherDashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getAllByText('SE101 · 2026-1').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/منذ/).length).toBeGreaterThan(0);
    expect(screen.getAllByText('متأخر').length).toBeGreaterThan(0);
  });

  it('zero waiting work renders no strip (the honest-empty board speaks)', () => {
    mocks.dashboard = dashboardWith([]);
    mocks.pending = [];
    mocks.research = [];

    render(
      <MemoryRouter>
        <TeacherDashboardPage />
      </MemoryRouter>,
    );

    expect(screen.queryByText(/العمل الآن/)).not.toBeInTheDocument();
  });
});

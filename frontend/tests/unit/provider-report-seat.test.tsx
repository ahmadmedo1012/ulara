/** The provider run report on the web, and giving up an approved seat. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  report: {} as Record<string, unknown>,
  pages: [] as number[],
  mine: [] as unknown[],
  leave: vi.fn(async (_id: string) => undefined),
}));
vi.mock('../../src/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../src/hooks/useResources', () => ({
  apiErrorMessage: (e: { message?: string }) => e.message,
  useCourseRuns: () => ({ data: [], isPending: false, isError: false }),
}));
vi.mock('../../src/hooks/resources/provider', () => ({
  useRunReport: (page: number) => {
    mocks.pages.push(page);
    return mocks.report;
  },
  useWithdrawSeat: () => ({ mutateAsync: mocks.leave, isPending: false }),
}));
vi.mock('../../src/hooks/resources/applications', () => ({
  useOpenRuns: () => ({ data: [], isPending: false, isError: false }),
  useMyApplications: () => ({ data: mocks.mine, isError: false }),
  useApply: () => ({ mutate: vi.fn(), isPending: false }),
  useCancelApplication: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('../../src/components/student/MyCertificates', () => ({ MyCertificates: () => null }));

import AdminRunReportPage from '../../src/pages/admin/AdminRunReportPage';
import OpenRunsPage from '../../src/pages/student/OpenRunsPage';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.pages.length = 0;
});

const show = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);
const run = (id: string, ratePct: number | null) => ({
  id, term: `دفعة ${id}`, capacity: 20, startsAt: null, endsAt: null, runStatus: 'OPEN', teacher: 'سالم',
  course: { id: `c-${id}`, code: id, name: `دورة ${id}` }, enrolled: 12, sessions: 5, rollsTaken: 4,
  attendance: { late: 2, absent: 3, unmarked: 1, ratePct },
});

describe('run report', () => {
  it('shows each run with its seats and attendance, and says when there is no rate', () => {
    mocks.report = { data: { data: [run('أ', 87), run('ب', null)], meta: { page: 1, totalPages: 2, total: 22 } }, isPending: false, isError: false };
    const { container } = show(<AdminRunReportPage />);
    expect(container.textContent).toContain('المتدرّبون 12 من 20 · الجلسات 5 · رُصد منها 4');
    expect(container.textContent).toContain('حضور الجلسات المجدولة 87% · غياب 3 · تأخّر 2 · بلا رصد 1');
    expect(container.textContent).toContain('لا توجد نسبة حضور بعد');
    fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
    expect(mocks.pages.at(-1)).toBe(2);
  });

  it('opens the course runs from a row', () => {
    mocks.report = { data: { data: [run('أ', 87)], meta: { page: 1, totalPages: 1, total: 1 } }, isPending: false, isError: false };
    show(<AdminRunReportPage />);
    fireEvent.click(screen.getByRole('button', { name: 'إدارة دفعات دورة أ' }));
    expect(screen.getByRole('dialog', { name: 'دفعات المقرّر' })).toHaveTextContent('دفعات «دورة أ»');
  });

  it('says why when the server refuses, instead of an empty report', () => {
    mocks.report = { isPending: false, isError: true, error: new Error('تقرير الدفعات متاح لمزوّدي التدريب فقط'), refetch: vi.fn() };
    show(<AdminRunReportPage />);
    expect(screen.getByText('تقرير الدفعات متاح لمزوّدي التدريب فقط')).toBeInTheDocument();
    expect(screen.queryByText('لا دفعات بعد')).toBeNull();
  });
});

describe('giving up a seat', () => {
  const row = (id: string, canWithdraw: boolean) => ({
    id, offeringId: id, status: 'APPROVED', position: null, canWithdraw,
    offering: { id, term: 'دفعة الشتاء', capacity: 10, runStatus: 'OPEN', startsAt: null, endsAt: null, registrationClosesAt: null, deliveryMode: null, priceMillimes: null, course: { code: id, name: `دورة ${id}` } },
  });

  it('is offered only where the server allows it, and only sent after a confirm', async () => {
    mocks.mine = [row('a', true), row('b', false)];
    show(<OpenRunsPage />);
    expect(screen.queryByRole('button', { name: 'التخلّي عن مقعدي في دورة b' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'التخلّي عن مقعدي في دورة a' }));
    fireEvent.click(screen.getByRole('button', { name: 'الإبقاء على مقعدي' }));
    expect(mocks.leave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'التخلّي عن مقعدي في دورة a' }));
    fireEvent.click(screen.getByRole('button', { name: 'التخلّي عن المقعد' }));
    await waitFor(() => expect(mocks.leave).toHaveBeenCalledWith('a'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

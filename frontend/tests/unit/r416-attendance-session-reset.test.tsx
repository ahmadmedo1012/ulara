/**
 * r416 (role-workspaces audit) — the attendance sheet's marks belong to
 * ONE session (offering, date) — the backend's `@@unique([offeringId,
 * date])` upsert replaces the whole session, so marks picked for another
 * offering or another day used to leak into the new session's save
 * payload and silently pre-decide students' status (T-D3).
 *
 * The roster resets on BOTH switches now: the offering select and the
 * date input each clear `statusByStudent`. This suite drives the real
 * AttendancePage against module-boundary hook mocks and walks the
 * leak's exact reproduction: mark a student غائب in offering A, switch
 * to offering B — the summary must read all-present again, and the
 * saved payload for B must not carry A's mark.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  offerings: [
    {
      id: 'offA',
      term: 'ربيع 2026',
      course: { id: 'cA', name: 'شبكات الحاسوب', code: 'CS301' },
    },
    {
      id: 'offB',
      term: 'ربيع 2026',
      course: { id: 'cB', name: 'قواعد البيانات', code: 'CS310' },
    },
  ],
  record: { mutate: vi.fn(), isPending: false, isError: false },
  /* r451 — the session READ the sheet now consumes (GET /offerings/:id/
   * attendance). Empty by default: the leak suites run against an
   * unrecorded date, exactly the pre-read behavior. The seeding suite
   * below repoints this object per test. */
  sessions: { data: [] as unknown[], isPending: false, isError: false, error: null, refetch: vi.fn() },
}));

vi.mock('../../src/hooks/useResources', () => ({
  useTeacherOfferings: () => ({
    data: mocks.offerings,
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  // The same two students are enrolled in both offerings — the leak's
  // exact shape (a student in both inherits the other course's mark).
  useTeacherStudents: (offeringId?: string) => ({
    data: [
      { studentId: 's1', name: 'آمنة العبيدي', universityId: '2026001', avatarInitials: null, avatarColor: null },
      { studentId: 's2', name: 'سالم الطاهر', universityId: '2026002', avatarInitials: null, avatarColor: null },
    ],
    isPending: false,
    isError: offeringId === undefined,
    error: null,
    refetch: vi.fn(),
  }),
  useRecordAttendance: () => mocks.record,
  useOfferingAttendance: () => mocks.sessions,
}));

import { AttendancePage } from '../../src/pages/teacher/TeacherPages';
import { tripoliDayKey } from '../../src/lib/calendar';

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AttendancePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const summaryValue = (label: string) => {
  const strip = screen.getByRole('status', { name: 'ملخّص الجلسة الحاليّ' });
  const item = within(strip).getByText(label).closest('.tpg-att-summary-item') as HTMLElement;
  return within(item).getByText((_, el) => el?.classList.contains('tpg-att-summary-value') ?? false).textContent;
};

beforeEach(() => {
  mocks.record = { mutate: vi.fn(), isPending: false, isError: false };
  mocks.sessions = { data: [], isPending: false, isError: false, error: null, refetch: vi.fn() };
});

describe('r416 — attendance marks reset on the session switches (T-D3)', () => {
  it('marks picked in offering A do not leak into offering B (the summary + the save payload)', async () => {
    renderPage();

    // Pick offering A, mark آمنة غائب.
    const select = await screen.findByLabelText('المقرّر');
    fireEvent.change(select, { target: { value: 'offA' } });
    const group = await screen.findByRole('group', { name: 'حضور آمنة العبيدي' });
    fireEvent.click(within(group).getByRole('button', { name: 'غائب' }));

    await waitFor(() => {
      expect(summaryValue('حاضر')).toBe('1');
      expect(summaryValue('غائب')).toBe('1');
    });

    // Switch to offering B: the sheet is a NEW session — the leak used
    // to carry آمنة's غائب mark into B's roster and payload.
    fireEvent.change(select, { target: { value: 'offB' } });

    await waitFor(() => {
      expect(summaryValue('حاضر')).toBe('2');
    });
    expect(summaryValue('غائب')).toBe('0');

    // And the payload B saves carries no inherited mark.
    const save = screen.getByRole('button', { name: 'حفظ السجلّ' });
    fireEvent.click(save);
    await waitFor(() => {
      expect(mocks.record.mutate).toHaveBeenCalledTimes(1);
    });
    const payload = mocks.record.mutate.mock.calls[0]![0];
    expect(payload.offeringId).toBe('offB');
    expect(payload.records).toEqual([
      { studentId: 's1', status: 'PRESENT' },
      { studentId: 's2', status: 'PRESENT' },
    ]);
  });

  it('switching the date resets the marks the same way (one record per offering+date)', async () => {
    renderPage();

    const select = await screen.findByLabelText('المقرّر');
    fireEvent.change(select, { target: { value: 'offA' } });
    const group = await screen.findByRole('group', { name: 'حضور سالم الطاهر' });
    fireEvent.click(within(group).getByRole('button', { name: 'متأخّر' }));
    await waitFor(() => {
      expect(summaryValue('متأخّر')).toBe('1');
    });

    const date = screen.getByLabelText('تاريخ الجلسة');
    fireEvent.change(date, { target: { value: '2026-12-25' } });

    await waitFor(() => {
      expect(summaryValue('حاضر')).toBe('2');
      expect(summaryValue('متأخّر')).toBe('0');
    });
  });
});

/* r451 — the sheet reads the sessions it writes. A recorded session for
 * the picked (offering, date) seeds the roster from the recorded marks
 * (editing yesterday's session starts from the truth, not an implicit
 * all-PRESENT) and names the overwrite BEFORE the save, since the
 * backend's @@unique([offeringId, date]) upsert replaces the session. */
describe('r451 — a recorded session seeds its sheet and names the overwrite', () => {
  const todayKey = () => tripoliDayKey(new Date());

  it('blocks editing and saving until the recorded attendance request completes', () => {
    mocks.sessions.isPending = true;
    renderPage();
    expect(screen.queryByRole('group', { name: 'حضور آمنة العبيدي' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'حفظ السجلّ' })).toBeDisabled();
    expect(screen.getByLabelText('الموضوع (اختياريّ)')).toBeDisabled();
    expect(mocks.record.mutate).not.toHaveBeenCalled();
  });

  it('keeps existing attendance notes when changing a mark', () => {
    mocks.sessions.data = [{
      id: 'sess-notes', date: `${todayKey()}T00:00:00.000Z`, topic: null,
      records: [{ studentId: 's1', status: 'ABSENT', notes: 'بعذر طبي' }],
    }];
    renderPage();
    const group = screen.getByRole('group', { name: 'حضور آمنة العبيدي' });
    fireEvent.click(within(group).getByRole('button', { name: 'بعذر' }));
    fireEvent.click(screen.getByRole('button', { name: 'تحديث السجلّ' }));
    expect(mocks.record.mutate).toHaveBeenCalledWith(expect.objectContaining({
      records: [
        { studentId: 's1', status: 'EXCUSED', notes: 'بعذر طبي' },
        { studentId: 's2', status: 'PRESENT' },
      ],
    }));
  });

  it('seeds the recorded marks, shows the recorded note, and the save button reads «تحديث السجلّ»', async () => {
    mocks.sessions = {
      data: [
        {
          id: 'sess-1',
          date: `${todayKey()}T00:00:00.000Z`,
          topic: 'مراجعة الفصل الثالث',
          records: [
            { studentId: 's1', status: 'ABSENT' },
            { studentId: 's2', status: 'LATE' },
          ],
        },
      ],
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
    renderPage();

    // The recorded marks ARE the sheet's starting truth — آمنة غائب،
    // سالم متأخّر (not the implicit all-PRESENT the old sheet painted).
    await waitFor(() => {
      expect(summaryValue('غائب')).toBe('1');
      expect(summaryValue('متأخّر')).toBe('1');
    });

    // The overwrite is named before the save, with the recorded count.
    const note = screen.getByText(/سجلّ محفوظ/).closest('.hr-note') as HTMLElement;
    expect(note).toHaveTextContent('علامتان');

    expect(screen.getByRole('button', { name: 'تحديث السجلّ' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حفظ السجلّ' })).toBeNull();
  });

  it('switching to an unrecorded date releases the seed — a fresh all-PRESENT sheet with a plain save', async () => {
    mocks.sessions = {
      data: [
        {
          id: 'sess-1',
          date: `${todayKey()}T00:00:00.000Z`,
          topic: null,
          records: [{ studentId: 's1', status: 'ABSENT' }, { studentId: 's2', status: 'ABSENT' }],
        },
      ],
      isPending: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    };
    renderPage();

    await waitFor(() => {
      expect(summaryValue('غائب')).toBe('2');
    });

    fireEvent.change(screen.getByLabelText('تاريخ الجلسة'), { target: { value: '2030-01-01' } });

    await waitFor(() => {
      expect(summaryValue('حاضر')).toBe('2');
      expect(summaryValue('غائب')).toBe('0');
    });
    expect(screen.queryByText('مسجَّل سابقًا')).toBeNull();
    expect(screen.getByRole('button', { name: 'حفظ السجلّ' })).toBeInTheDocument();

    // And the fresh sheet saves as a fresh session — no inherited mark.
    fireEvent.click(screen.getByRole('button', { name: 'حفظ السجلّ' }));
    await waitFor(() => {
      expect(mocks.record.mutate).toHaveBeenCalledTimes(1);
    });
    const payload = mocks.record.mutate.mock.calls[0]![0];
    expect(payload.records).toEqual([
      { studentId: 's1', status: 'PRESENT' },
      { studentId: 's2', status: 'PRESENT' },
    ]);
  });
});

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
  sessions: { data: [] as unknown[] },
  att: { data: [] as unknown[], isPending: false, isError: false, error: null as unknown, refetch: vi.fn() },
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
  useRunSessions: () => mocks.sessions,
  useSubstituteSessions: () => ({ data: [] }),
  useSessionRoll: () => ({ data: [], isPending: false, isError: false, error: null }),
  useSaveRoll: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useOfferingAttendance: () => mocks.att,
}));

import { AttendancePage } from '../../src/pages/teacher/TeacherPages';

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
  mocks.sessions = { data: [] };
  mocks.record = { mutate: vi.fn(), isPending: false, isError: false };
  mocks.att = { data: [], isPending: false, isError: false, error: null, refetch: vi.fn() };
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
    const date = screen.getByLabelText<HTMLInputElement>('تاريخ الجلسة');
    // Start from a known date so the next value always exercises onChange.
    fireEvent.change(date, { target: { value: '2026-01-15' } });
    expect(date.value).toBe('2026-01-15');
    const group = await screen.findByRole('group', { name: 'حضور سالم الطاهر' });
    fireEvent.click(within(group).getByRole('button', { name: 'متأخّر' }));
    await waitFor(() => {
      expect(summaryValue('متأخّر')).toBe('1');
    });

    fireEvent.change(date, { target: { value: '2026-01-16' } });
    expect(date.value).toBe('2026-01-16');

    await waitFor(() => {
      expect(summaryValue('حاضر')).toBe('2');
      expect(summaryValue('متأخّر')).toBe('0');
    });
  });
});

describe('a date that already has a saved session', () => {
  const today = () => (screen.getByLabelText('تاريخ الجلسة') as HTMLInputElement).value;
  const save = () => screen.getByRole('button', { name: /السجلّ$/ });
  const session = (date: string) => ({
    id: 'sess1',
    date: `${date}T00:00:00.000Z`,
    topic: 'الطبقة الثالثة',
    records: [
      { studentId: 's1', status: 'ABSENT', notes: 'بلا عذر' },
      { studentId: 's2', status: 'LATE', notes: null },
    ],
  });

  it('shows the saved marks and topic, and a save keeps them', () => {
    const probe = renderPage();
    const date = today();
    probe.unmount();
    mocks.att.data = [session(date)];
    renderPage();
    expect(summaryValue('غائب')).toBe('1');
    expect(summaryValue('متأخّر')).toBe('1');
    expect(screen.getByDisplayValue('الطبقة الثالثة')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'تحديث السجلّ' }));
    expect(mocks.record.mutate).toHaveBeenCalledWith(expect.objectContaining({
      topic: 'الطبقة الثالثة',
      records: [
        { studentId: 's1', status: 'ABSENT', notes: 'بلا عذر' },
        { studentId: 's2', status: 'LATE', notes: undefined },
      ],
    }));
  });

  it.each([['loading', true, false], ['failed', false, true]])(
    'cannot save while the saved sessions are %s',
    (_, isPending, isError) => {
      mocks.att = { ...mocks.att, isPending, isError, error: isError ? new Error('x') : null };
      renderPage();
      expect(save()).toBeDisabled();
      fireEvent.click(save());
      expect(mocks.record.mutate).not.toHaveBeenCalled();
    },
  );
});

describe('before the run sessions are read', () => {
  it.each([['loading', true, false], ['failed', false, true]])(
    'cannot save a date sheet while they are %s',
    (_, isPending, isError) => {
      mocks.sessions = { data: undefined, isPending, isError, error: isError ? new Error('x') : null, refetch: vi.fn() } as never;
      renderPage();
      const save = screen.getByRole('button', { name: /السجلّ$/ });
      expect(save).toBeDisabled();
      expect(screen.queryByRole('group', { name: 'حضور آمنة العبيدي' })).toBeNull();
    },
  );
});

describe('clearing a saved topic', () => {
  it('sends "" and still confirms the save', () => {
    const probe = renderPage();
    const day = (screen.getByLabelText('تاريخ الجلسة') as HTMLInputElement).value;
    probe.unmount();
    mocks.att.data = [{ id: 'x', date: `${day}T00:00:00.000Z`, topic: 'قديم', records: [] }];
    renderPage();
    fireEvent.change(screen.getByDisplayValue('قديم'), { target: { value: '' } });
    const mutate = mocks.record.mutate as ReturnType<typeof vi.fn>;
    mutate.mockImplementation((variables: unknown) => {
      Object.assign(mocks.record, { isSuccess: true, variables });
    });
    fireEvent.click(screen.getByRole('button', { name: 'تحديث السجلّ' }));
    expect(mutate.mock.calls.at(-1)![0]).toMatchObject({ topic: '' });
    fireEvent.click(screen.getAllByRole('button', { name: /حاضر/ })[0]!);
    expect(screen.getByText('تمّ حفظ سجلّ الحضور لهذا التاريخ.')).toBeInTheDocument();
  });
});

describe('provider runs — a day with a scheduled session is rolled on the session', () => {
  it('blocks the day sheet for that date and offers the session roll call', async () => {
    mocks.sessions = {
      data: [{ id: 'x1', startsAt: '2026-01-15T10:00:00', endsAt: '2026-01-15T12:00:00', room: 'قاعة 2', cancelledAt: null }],
    };
    renderPage();
    const date = await screen.findByLabelText<HTMLInputElement>('تاريخ الجلسة');
    fireEvent.change(date, { target: { value: '2026-01-15' } });

    const save = screen.getByRole('button', { name: 'حفظ السجلّ' });
    expect(save).toBeDisabled();
    fireEvent.click(save);
    expect(mocks.record.mutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /^حضور جلسة/ }));
    expect(screen.getByRole('button', { name: 'رجوع' })).toBeInTheDocument();

    fireEvent.change(date, { target: { value: '2026-01-16' } });
    expect(screen.getByRole('button', { name: 'حفظ السجلّ' })).toBeEnabled();
  });

  it('a cancelled session leaves the day sheet open and lists nothing', async () => {
    mocks.sessions = {
      data: [{ id: 'x1', startsAt: '2026-01-15T10:00:00', endsAt: '2026-01-15T12:00:00', cancelledAt: '2026-01-10T00:00:00Z' }],
    };
    renderPage();
    const date = await screen.findByLabelText<HTMLInputElement>('تاريخ الجلسة');
    fireEvent.change(date, { target: { value: '2026-01-15' } });
    expect(screen.getByRole('button', { name: 'حفظ السجلّ' })).toBeEnabled();
    expect(screen.queryByText('جلسات الدفعة')).not.toBeInTheDocument();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  queue: [] as unknown[],
  courseRuns: [] as unknown[],
  runs: [] as unknown[],
  mine: [] as unknown[],
  mineError: false,
  refetchMine: vi.fn(),
  toast: vi.fn(),
  decide: vi.fn(),
  apply: vi.fn(),
  cancel: vi.fn(),
}));
vi.mock('../../src/lib/toast', () => ({ toast: { success: mocks.toast, error: vi.fn() } }));
vi.mock('../../src/hooks/useResources', () => ({
  apiErrorMessage: () => 'خطأ',
  useCourseRuns: () => ({ data: mocks.courseRuns, isPending: false, isError: false }),
  useUpdateRun: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
}));
vi.mock('../../src/hooks/resources/applications', () => ({
  useRunApplications: () => ({ data: mocks.queue, isPending: false, isError: false }),
  useDecideApplication: () => ({ mutate: mocks.decide, isPending: false, isError: false }),
  useOpenRuns: () => ({ data: mocks.runs, isPending: false, isError: false }),
  useMyApplications: () => (mocks.mineError
    ? { data: undefined, isError: true, error: new Error('x'), refetch: mocks.refetchMine }
    : { data: mocks.mine, isError: false }),
  useApply: () => ({ mutate: mocks.apply, isPending: false }),
  useCancelApplication: () => ({ mutate: mocks.cancel, isPending: false }),
}));

vi.mock('../../src/components/student/MyCertificates', () => ({ MyCertificates: () => <p>شهاداتي</p> }));
import { CourseRunsModal } from '../../src/components/institutional/CourseRunsModal';
import { RunApplications } from '../../src/components/institutional/RunApplications';
import { OpenRunsNotice } from '../../src/components/student/OpenRunsNotice';
import OpenRunsPage from '../../src/pages/student/OpenRunsPage';
import { runChanges, runEditDraft } from '../../src/lib/offering-run';

const queued = (id: string, firstName: string, status: string) => ({
  id, status, student: { id: `s-${id}`, firstName, lastName: 'الليبي', email: `${id}@example.ly` },
});
const summary = (id: string, name: string) => ({
  id, term: 'دفعة', capacity: 1, startsAt: null, endsAt: null, registrationClosesAt: null, deliveryMode: null, priceMillimes: null,
  course: { code: id, name },
});
const open = (id: string, name: string, over: object = {}) => ({ ...summary(id, name), full: false, enrolled: false, application: null, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(mocks, { queue: [], runs: [], mine: [], mineError: false });
});

describe('admin queue', () => {
  it('says on the run how many applications wait', () => {
    const run = (id: string, term: string, applications: number) => ({ id, term, applications, capacity: 5, enrolled: 0, teacher: null, runStatus: 'OPEN' });
    mocks.courseRuns = [run('r1', 'أ', 2), run('r2', 'ب', 0)];
    render(<CourseRunsModal course={{ id: 'c', name: 'دورة' } as never} onClose={() => {}} />);
    expect(screen.getByRole('button', { name: 'طلبات التسجيل في دفعة أ، 2 تنتظر' })).toHaveTextContent('الطلبات (2)');
    expect(screen.getByRole('button', { name: 'طلبات التسجيل في دفعة ب' }).textContent).toBe('الطلبات');
  });

  it('numbers only the waiting list, approves in one press and rejects in two', () => {
    mocks.queue = [queued('a', 'آمنة', 'PENDING'), queued('b', 'سالم', 'WAITLISTED'), queued('c', 'هدى', 'WAITLISTED')];
    render(<RunApplications run={{ id: 'r1', term: 'دفعة مارس' } as never} onDone={() => {}} />);
    expect(screen.getByText(/قائمة الانتظار، رقم 1/)).toBeInTheDocument();
    expect(screen.getByText(/قائمة الانتظار، رقم 2/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'قبول آمنة الليبي' }));
    expect(mocks.decide.mock.calls[0]![0]).toEqual({ id: 'a', decision: 'approve' });
    fireEvent.click(screen.getByRole('button', { name: 'رفض سالم الليبي' }));
    expect(mocks.decide).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد رفض سالم الليبي' }), { detail: 2 });
    expect(mocks.decide).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد رفض سالم الليبي' }), { detail: 1 });
    expect(mocks.decide.mock.calls[1]![0]).toEqual({ id: 'b', decision: 'reject' });
  });
});

describe('learner open runs', () => {
  const page = () => render(<MemoryRouter><OpenRunsPage /></MemoryRouter>);

  it('applies, joins a full run’s queue, and offers nothing where it cannot', () => {
    mocks.runs = [
      open('r1', 'السلامة'),
      open('r2', 'اللحام', { full: true }),
      open('r3', 'المحاسبة', { application: { id: 'x', status: 'REJECTED' } }),
      open('r4', 'الشبكات', { enrolled: true }),
    ];
    page();
    fireEvent.click(screen.getByRole('button', { name: 'طلب التسجيل في السلامة' }));
    fireEvent.click(screen.getByRole('button', { name: 'الانضمام إلى قائمة انتظار اللحام' }));
    expect(mocks.apply.mock.calls.map((c) => c[0])).toEqual(['r1', 'r2']);
    expect(screen.getByText('شهاداتي')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /المحاسبة|الشبكات/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'أنت مسجّل، افتح الدورة' })).toHaveAttribute('href', '/student/courses/r4');
  });

  it('shows the queue place and cancels only a waiting application', () => {
    mocks.mine = [
      { id: 'w', offeringId: 'r2', status: 'WAITLISTED', position: 3, offering: summary('r2', 'اللحام') },
      { id: 'd', offeringId: 'r3', status: 'APPROVED', position: null, offering: summary('r3', 'المحاسبة') },
    ];
    page();
    expect(screen.getByText(/في قائمة الانتظار، رقم 3/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'إلغاء طلب المحاسبة' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'إلغاء طلب اللحام' }));
    expect(mocks.cancel.mock.calls[0]![0]).toBe('w');
  });

  it('says a cancelled run is cancelled instead of showing it as still waiting', () => {
    const offering = { ...summary('r2', 'اللحام'), runStatus: 'CANCELLED' };
    mocks.mine = [{ id: 'w', offeringId: 'r2', status: 'WAITLISTED', position: 3, offering }];
    page();
    expect(screen.getByText('دفعة · أُلغيت الدورة')).toBeInTheDocument();
    expect(screen.queryByText(/قائمة الانتظار، رقم/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'إلغاء طلب اللحام' })).toBeNull();
  });

  it('words the confirmation from the server answer, not the list it loaded', () => {
    mocks.runs = [open('r1', 'السلامة')];
    mocks.apply.mockImplementation((_id, options) => options.onSuccess({ status: 'WAITLISTED' }));
    page();
    fireEvent.click(screen.getByRole('button', { name: 'طلب التسجيل في السلامة' }));
    expect(mocks.toast.mock.calls[0]![0]).toBe('أنت الآن في قائمة الانتظار.');
  });

  it('says so and offers a retry when the learner’s applications do not load', () => {
    mocks.mineError = true;
    page();
    expect(screen.getByText(/تعذّر تحميل طلباتك/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /المحاولة/ }));
    expect(mocks.refetchMine).toHaveBeenCalled();
  });

  it('stays out of the catalogue when there is nothing to apply for', () => {
    const { container } = render(<MemoryRouter><OpenRunsNotice /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('run visibility', () => {
  it('sends it only when the admin changes it, and reads a missing one as closed', () => {
    const before = runEditDraft({ startsAt: null, endsAt: null, deliveryMode: null, priceMillimes: null, runStatus: 'OPEN', capacity: 5 });
    expect(before.visibility).toBe('PRIVATE');
    expect(runChanges(before, before)).toEqual({});
    expect(runChanges(before, { ...before, visibility: 'PUBLIC' })).toEqual({ visibility: 'PUBLIC' });
  });
});

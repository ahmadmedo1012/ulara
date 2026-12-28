import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api, ApiError } from '../../src/lib/api';

const mocks = vi.hoisted(() => ({
  data: null as unknown,
  rule: vi.fn(),
  issue: vi.fn(),
  revoke: vi.fn(),
}));
vi.mock('../../src/hooks/useResources', () => ({
  apiErrorMessage: () => 'خطأ',
  useRunCompletion: () => ({ data: mocks.data, isPending: false, isError: false }),
  useSetCompletionRule: () => ({ mutate: mocks.rule, isPending: false, isError: false }),
  useIssueCertificates: () => ({ mutate: mocks.issue, isPending: false, isError: false }),
  useRevokeCertificate: () => ({ mutate: mocks.revoke, isPending: false, isError: false }),
}));

import { RunCompletion } from '../../src/components/institutional/RunCompletion';
import VerifyCertificatePage from '../../src/pages/VerifyCertificatePage';

const run = { id: 'r1', term: 'دفعة مارس' } as never;
const student = (id: string, name: string, over: object) => ({ studentId: id, name, attendancePct: 100, eligible: true, certificate: null, ...over });

beforeEach(() => vi.clearAllMocks());

describe('run completion', () => {
  it('issues only to the eligible who have none, and locks the rule once issued', () => {
    mocks.data = {
      minAttendancePct: 75,
      sessionCount: 2,
      licence: 'VERIFIED',
      blocker: null,
      students: [
        student('a', 'آمنة', {}),
        student('b', 'سالم', { attendancePct: 50, eligible: false }),
        student('c', 'هدى', { certificate: { id: 'k1', studentId: 'c', code: 'ABCDEFGH23456789', issuedAt: '2027-03-03T00:00:00Z' } }),
      ],
    };
    render(<RunCompletion run={run} onDone={() => {}} />);
    expect(screen.getByRole('spinbutton')).toBeDisabled();
    expect(screen.getByText(/تحقّقت منه ULARA/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /ABCD-EFGH-2345-6789/ })).toHaveAttribute('href', '/verify/ABCDEFGH23456789');
    fireEvent.click(screen.getByRole('button', { name: 'إصدار الشهادات للمستوفين (1)' }));
    expect(mocks.issue.mock.calls[0]![0]).toEqual(['a']);

    fireEvent.click(screen.getByRole('button', { name: 'إلغاء شهادة هدى' }));
    const confirm = screen.getByRole('button', { name: 'تأكيد إلغاء الشهادة' });
    expect(confirm).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ' خطأ في الاسم ' } });
    fireEvent.click(confirm);
    expect(mocks.revoke.mock.calls[0]![0]).toEqual({ id: 'k1', reason: 'خطأ في الاسم' });
  });

  it('offers no issuing while the licence is unchecked', () => {
    mocks.data = { minAttendancePct: 75, sessionCount: 2, licence: 'DECLARED', blocker: null, students: [student('a', 'آمنة', {})] };
    render(<RunCompletion run={run} onDone={() => {}} />);
    expect(screen.getByText(/لم تتحقّق منه ULARA بعد/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /إصدار الشهادات/ })).not.toBeInTheDocument();
  });

  it('shows why nothing can be issued and saves the rule', () => {
    mocks.data = { minAttendancePct: null, sessionCount: 1, blocker: 'لم تنته جلسات الدفعة بعد', students: [student('a', 'آمنة', { eligible: false })] };
    render(<RunCompletion run={run} onDone={() => {}} />);
    expect(screen.getByRole('status')).toHaveTextContent('لم تنته جلسات الدفعة بعد');
    expect(screen.queryByRole('button', { name: /^إصدار/ })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ الشرط' }));
    expect(mocks.rule.mock.calls[0]![0]).toBe(80);
  });
});

function open(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/verify" element={<VerifyCertificatePage />} />
          <Route path="/verify/:code" element={<VerifyCertificatePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('public certificate check', () => {
  it('normalises the typed code and shows the answer', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({
      data: { data: { holderName: 'آمنة العبيدي', courseName: 'السلامة المهنية', institutionName: 'مركز', runStartsAt: null, runEndsAt: null, issuedAt: '2027-03-03T00:00:00Z', revokedAt: null, status: 'VALID' } },
    } as never);
    open('/verify');
    expect(document.title).toBe('التحقّق من شهادة · أُلارا');
    fireEvent.change(screen.getByLabelText('رمز الشهادة'), { target: { value: 'abcd-efgh-2345-6789' } });
    fireEvent.click(screen.getByRole('button', { name: 'تحقّق' }));
    expect(await screen.findByText('شهادة حضور سارية')).toBeInTheDocument();
    expect(get.mock.calls[0]![0]).toBe('/certificates/verify/ABCDEFGH23456789');
  });

  it('says a provider is suspended now, and drops the unchecked-licence line only when it was checked', async () => {
    const found = { holderName: 'آمنة', courseName: 'السلامة', institutionName: 'مركز', runStartsAt: null, runEndsAt: null, issuedAt: '2027-03-03T00:00:00Z', revokedAt: null, status: 'VALID' };
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: { data: found } } as never);
    const first = open('/verify/ABCDEFGH23456789');
    expect(await screen.findByText(/لم تتحقّق ULARA من ترخيص الجهة/)).toBeInTheDocument();
    expect(screen.queryByText('الجهة المصدرة موقوفة حاليًا.')).not.toBeInTheDocument();
    first.unmount();
    get.mockResolvedValue({ data: { data: { ...found, providerSuspended: true, licenceVerifiedAtIssue: true } } } as never);
    open('/verify/ABCDEFGH23456789');
    expect(await screen.findByRole('alert')).toHaveTextContent('الجهة المصدرة موقوفة حاليًا. هذه الشهادة صدرت قبل الإيقاف وتبقى سارية.');
    expect(screen.queryByText(/لم تتحقّق ULARA من ترخيص الجهة/)).not.toBeInTheDocument();
  });

  it('says so when no certificate has the code, and does not call it missing on other failures', async () => {
    const get = vi.spyOn(api, 'get');
    const refusal = (status: number) => Object.assign(Object.create(ApiError.prototype), { response: { status } });
    get.mockRejectedValue(refusal(404));
    const first = open('/verify/AAAA');
    expect(await screen.findByText('لا توجد شهادة بهذا الرمز.')).toBeInTheDocument();
    first.unmount();
    get.mockRejectedValue(refusal(503));
    open('/verify/AAAA');
    expect(await screen.findByText(/تعذّر التحقّق الآن/)).toBeInTheDocument();
    expect(screen.queryByText('لا توجد شهادة بهذا الرمز.')).not.toBeInTheDocument();
  });
});

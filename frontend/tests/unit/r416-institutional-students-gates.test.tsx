/**
 * r416 (role-workspaces audit) — the institutional students page's
 * destructive-verb gates and the register's honest status filter.
 *
 * 1. Credential revoke («سحب») is irreversible and audited server-side —
 *    it used to fire on one click with no confirm. It now rides
 *    InstConfirm with the serial named in the consequence sentence.
 * 2. The terminal/legal enrollment transitions (WITHDRAWN terminal,
 *    SUSPENDED the legal-discipline seat) ask first; routine steps
 *    (COMPLETED → GRADUATED etc.) keep their one-click flow.
 * 3. The "general register" hardcoded status='ACTIVE' and could only
 *    ever show «نشط» in its status column — it now lists every status
 *    by default and carries its own filter; the award/enroll pickers
 *    stay ACTIVE-only (the backend 400s a non-ACTIVE learner there).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => {
  const learnersCalls: Array<Record<string, unknown>> = [];
  const setStatus = vi.fn().mockResolvedValue(undefined);
  const revoke = vi.fn().mockResolvedValue(undefined);
  return {
    learnersCalls,
    setStatus,
    revoke,
    enrollments: [] as Array<Record<string, unknown>>,
    credentials: [] as Array<Record<string, unknown>>,
    learners: {
      data: [] as Array<Record<string, unknown>>,
      meta: { page: 1, limit: 100, total: 0, totalPages: 1 },
    },
  };
});

vi.mock('../../src/hooks/institutional/queries', () => ({
  useMyCapabilities: () => ({ data: { has: () => true } }),
  useLearners: (params: Record<string, unknown>) => {
    mocks.learnersCalls.push(params);
    return { data: mocks.learners, isPending: false, isError: false, error: null, refetch: vi.fn() };
  },
  useActiveLearnerOptions: (enabled: boolean) => ({
    data: enabled ? mocks.learners.data.filter((row) => row.status === 'ACTIVE').map((row) => ({
      value: row.id, label: row.fullNameAr,
    })) : undefined,
    isError: false, refetch: vi.fn(),
  }),
  useEnrollments: () => ({
    data: { data: mocks.enrollments, meta: { page: 1, limit: 20, total: mocks.enrollments.length, totalPages: 1 } },
    isPending: false, isError: false, error: null, refetch: vi.fn(),
  }),
  useCredentials: () => ({
    data: { data: mocks.credentials, meta: { page: 1, limit: 20, total: mocks.credentials.length, totalPages: 1 } },
    isPending: false, isError: false, error: null, refetch: vi.fn(),
  }),
  useStudentProgramOptions: () => ({ data: { data: [], meta: { page: 1, limit: 100, total: 0, totalPages: 1 } }, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useCredentialTypes: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useOrgUnitTree: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useInstActions: (family: string[]) => ({
    create: vi.fn(),
    update: vi.fn(),
    setStatus: family.includes('enrollments') ? mocks.setStatus : vi.fn(),
    award: vi.fn(),
    revoke: family.includes('credentials') ? mocks.revoke : vi.fn(),
  }),
}));

import { InstitutionStudentsPage } from '../../src/pages/institutional/StudentsPage';
import { useAuthStore } from '../../src/stores/auth.store';

const ENROLLMENT_ACTIVE = {
  id: 'enr1',
  programId: 'prg1',
  program: { id: 'prg1', nameAr: 'هندسة المعلومات' },
  entryDate: '2026-09-01',
  status: 'ACTIVE',
  student: { id: 'st1', firstName: 'آمنة', lastName: 'العبيدي' },
  studentProfileId: 'sp1',
};

const CREDENTIAL_AWARDED = {
  id: 'cred1',
  credentialTypeId: 'ct1',
  credentialType: { id: 'ct1', code: 'BSC', nameAr: 'بكالوريوس' },
  serialNumber: 'SN-2026-001',
  conferredAt: '2026-06-30',
  status: 'AWARDED',
  student: { id: 'st1', firstName: 'آمنة', lastName: 'العبيدي' },
  studentProfileId: 'sp1',
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <InstitutionStudentsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mocks.learnersCalls.length = 0;
  mocks.setStatus.mockClear().mockResolvedValue(undefined);
  mocks.revoke.mockClear().mockResolvedValue(undefined);
  mocks.enrollments = [{ ...ENROLLMENT_ACTIVE }];
  mocks.credentials = [{ ...CREDENTIAL_AWARDED }];
  mocks.learners = {
    data: [
      { id: 'l1', fullNameAr: 'آمنة العبيدي', learnerNumber: 'L-001', category: 'STUDENT', status: 'ACTIVE', user: null, orgUnit: null },
      { id: 'l2', fullNameAr: 'سالم الطاهر', learnerNumber: 'L-002', category: 'TRAINEE', status: 'SUSPENDED', user: null, orgUnit: null },
    ],
    meta: { page: 1, limit: 100, total: 2, totalPages: 1 },
  };
  act(() => {
    useAuthStore.setState({
      user: { id: 'a1', email: 'admin@test.ly', firstName: 'أ', lastName: 'ب', role: 'ADMIN' },
      accessToken: 'tok',
      memberships: [{ institutionId: 'i1', name: 'الجامعة الوطنية', slug: 'national', role: 'ADMIN', isActive: true }],
      currentInstitution: { id: 'i1', name: 'الجامعة الوطنية', slug: 'national' },
    });
  });
});

describe('r416 — the credential revoke gate (A-D4)', () => {
  it('«سحب» opens the confirm with the serial named; the DELETE only fires from the confirm', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: 'الشهادات الممنوحة' }));
    fireEvent.click(await screen.findByRole('button', { name: 'سحب' }));

    const dialog = await screen.findByRole('alertdialog', { name: 'سحب شهادة ممنوحة' });
    expect(within(dialog).getByText(/SN-2026-001/)).toBeInTheDocument();
    expect(mocks.revoke).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'سحب الشهادة' }));
    await waitFor(() => {
      expect(mocks.revoke).toHaveBeenCalledTimes(1);
    });
  });

  it('cancel closes the gate with no revoke', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: 'الشهادات الممنوحة' }));
    fireEvent.click(await screen.findByRole('button', { name: 'سحب' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'سحب شهادة ممنوحة' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'إلغاء' }));

    expect(mocks.revoke).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
  });
});

describe('r416 — the enrollment transition gates (A-D5)', () => {
  it('the terminal «منسحب» step asks first and fires only from the confirm', async () => {
    renderPage();

    // The enrollments tab is the default landing.
    fireEvent.click(await screen.findByRole('button', { name: 'منسحب' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'تحويل الحالة إلى «منسحب»' });
    expect(within(dialog).getByText(/نهائية/)).toBeInTheDocument();
    expect(mocks.setStatus).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'تأكيد التحويل' }));
    await waitFor(() => {
      expect(mocks.setStatus).toHaveBeenCalledTimes(1);
    });
  });

  it('the routine «مكتمل» step keeps its one-click flow (no gate)', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'مكتمل' }));

    await waitFor(() => {
      expect(mocks.setStatus).toHaveBeenCalledWith(expect.objectContaining({ status: 'COMPLETED' }));
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('r416 — the register status filter (A-D6)', () => {
  it('lists every status by default (SUSPENDED learners visible) and the filter narrows server-side', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('tab', { name: 'السجل العام للمتعلمين' }));

    // The default register query carries NO status key — every status.
    await screen.findByText('سالم الطاهر');
    const registerCall = mocks.learnersCalls.find((c) => c.status === undefined);
    expect(registerCall).toBeDefined();

    // The picker query stays ACTIVE-only (the backend's resolveLearner
    // gate 400s a non-ACTIVE learner on enroll/award).
    fireEvent.click(screen.getByRole('button', { name: 'تسجيل بالبرنامج' }));
    const learnerPicker = within(await screen.findByRole('dialog')).getByLabelText(/الطالب\/المتدرب/);
    expect(within(learnerPicker).getByRole('option', { name: 'آمنة العبيدي' })).toBeInTheDocument();
    expect(within(learnerPicker).queryByRole('option', { name: 'سالم الطاهر' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'إلغاء' }));

    // Narrowing resets to page 1 and reaches the server (the hooks run
    // on every render — assert the request EXISTS, not the last push).
    fireEvent.change(screen.getByLabelText('تصفية سجل المتعلمين بحالتهم'), { target: { value: 'SUSPENDED' } });
    await waitFor(() => {
      expect(mocks.learnersCalls.some((c) => c.status === 'SUSPENDED' && c.page === 1)).toBe(true);
    });
  });
});

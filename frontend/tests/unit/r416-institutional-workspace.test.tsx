/**
 * r416 (role-workspaces audit) — the institutional workspace's four
 * functional repairs, each pinned by the wire shape it sends or the
 * query param it carries:
 *
 * 1. The training-placement picker (O-D1): the learner options come
 *    from the generalized /academic/learners register and the submit
 *    sends learnerProfileId — the old loader called the legacy
 *    /admin/students?limit=100 (a 400 the catch swallowed: the surface
 *    caps limit at 50), returned USER ids where the schema resolves a
 *    LearnerProfile id, and 403'd QUALITY members outright, so the
 *    REQUIRED picker was permanently empty and «تدريب جديد» could never
 *    be submitted.
 * 2. The research-outputs register (O-D2/O-D3): the footer pages (a
 *    real page param reaches the query) and the «المشروع» select ships
 *    real options + rides the wire (it was options: [] and the field
 *    never sent — UI-created outputs could never be linked).
 * 3. The organization page (O-D4/O-D11): the ?unit= deep link actually
 *    selects the unit (the detail query fires), and the edit dialog
 *    prefills — an untouched parent select submits the CURRENT parent,
 *    not null (the old `'' ?? null` silently re-rooted the unit).
 * 4. The kit's dialogs (O-D10): a busy submit locks Esc + backdrop +
 *    the cancel verb (the owner ConfirmDialog's own law).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  createPlacement: vi.fn().mockResolvedValue(undefined),
  addOutput: vi.fn().mockResolvedValue(undefined),
  updateUnit: vi.fn().mockResolvedValue(undefined),
  learners: { data: [] as Array<Record<string, unknown>>, meta: { page: 1, limit: 100, total: 0, totalPages: 1 } },
  projects: { data: [] as Array<Record<string, unknown>>, meta: { page: 1, limit: 20, total: 0, totalPages: 1 } },
  outputs: { data: [] as Array<Record<string, unknown>>, meta: { page: 1, limit: 10, total: 0, totalPages: 1 } },
  outputsCalls: [] as Array<Record<string, unknown>>,
  projectOptions: { data: [] as Array<Record<string, unknown>>, meta: { page: 1, limit: 25, total: 0, totalPages: 1 } },
  projectOptionsCalls: [] as Array<{ params: Record<string, unknown>; enabled: boolean }>,
  tree: [] as Array<Record<string, unknown>>,
  unitDetail: null as Record<string, unknown> | null,
  unitCalls: [] as Array<unknown>,
}));

vi.mock('../../src/hooks/institutional/queries', () => ({
  useMyCapabilities: () => ({ data: { has: () => true } }),
  useActiveLearnerOptions: () => ({
    data: mocks.learners.data.map((row) => ({ value: row.id, label: row.fullNameAr })),
    isError: false, refetch: vi.fn(),
  }),
  usePeople: () => ({ data: { data: [], meta: { page: 1, limit: 100, total: 0, totalPages: 1 } }, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useOrgUnitTree: () => ({ data: mocks.tree, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useOrgUnits: () => ({ data: { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } }, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useOrgUnit: (id: string | null) => {
    mocks.unitCalls.push(id);
    return { data: id ? { unit: mocks.unitDetail, ancestors: [] } : null, isPending: false, isError: false, error: null, refetch: vi.fn() };
  },
  useAppointments: () => ({ data: { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } }, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  usePrograms: () => ({ data: { data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 1 } }, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  usePlacements: () => ({ data: { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } }, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useResearchProjects: () => ({ data: mocks.projects, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useResearchProjectOptions: (params: Record<string, unknown>, enabled: boolean) => {
    mocks.projectOptionsCalls.push({ params, enabled });
    return { data: enabled ? mocks.projectOptions : undefined, isPending: !enabled, isError: false, error: null, refetch: vi.fn() };
  },
  useResearchOutputs: (params: Record<string, unknown>) => {
    mocks.outputsCalls.push(params);
    return { data: mocks.outputs, isPending: false, isError: false, error: null, refetch: vi.fn() };
  },
  useInstActions: (family: string[]) => ({
    create: family.includes('placements') ? mocks.createPlacement : vi.fn(),
    update: family.includes('org-units') ? mocks.updateUnit : vi.fn(),
    addOutput: family.includes('research') ? mocks.addOutput : vi.fn(),
  }),
}));

import { InstitutionTrainingPage } from '../../src/pages/institutional/TrainingPage';
import { useAuthStore } from '../../src/stores/auth.store';
import { InstitutionResearchPage } from '../../src/pages/institutional/ResearchPage';
import { InstitutionOrganizationPage } from '../../src/pages/institutional/OrganizationPage';
import { InstConfirm } from '../../src/components/institutional/kit';

function renderAt(path: string, element: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/x" element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // The workspace's InstStates gates every register on the institution
  // context (ContextRequiredState without one).
  useAuthStore.setState({
    user: { id: 'a1', email: 'admin@test.ly', firstName: 'أ', lastName: 'ب', role: 'ADMIN' },
    accessToken: 'tok',
    memberships: [{ institutionId: 'i1', name: 'الجامعة الوطنية', slug: 'national', role: 'ADMIN', isActive: true }],
    currentInstitution: { id: 'i1', name: 'الجامعة الوطنية', slug: 'national' },
  });
  mocks.createPlacement.mockClear().mockResolvedValue(undefined);
  mocks.addOutput.mockClear().mockResolvedValue(undefined);
  mocks.updateUnit.mockClear().mockResolvedValue(undefined);
  mocks.unitCalls.length = 0;
  mocks.outputsCalls.length = 0;
  mocks.projectOptionsCalls.length = 0;
  mocks.projectOptions = { data: [], meta: { page: 1, limit: 25, total: 0, totalPages: 1 } };
});

/* ── 1. Training placements — the register-sourced picker ─────────── */

describe('r416 — the training-placement picker (O-D1)', () => {
  it('options come from /academic/learners and the submit sends learnerProfileId (not a user id)', async () => {
    mocks.learners = {
      data: [
        { id: 'lr1', fullNameAr: 'آمنة العبيدي', learnerNumber: 'L-001', category: 'STUDENT' },
      ],
      meta: { page: 1, limit: 100, total: 1, totalPages: 1 },
    };
    renderAt('/x', <InstitutionTrainingPage />);

    fireEvent.click(await screen.findByRole('button', { name: /تدريب جديد/ }));

    // The learner select carries the register's option (name + number).
    const select = await screen.findByLabelText(/الطالب\/المتدرب/);
    fireEvent.change(select, { target: { value: 'lr1' } });
    fireEvent.change(screen.getByLabelText(/تاريخ البدء/), { target: { value: '2026-12-20' } });
    fireEvent.click(screen.getByRole('button', { name: 'تخطيط' }));

    await waitFor(() => {
      expect(mocks.createPlacement).toHaveBeenCalledTimes(1);
    });
    expect(mocks.createPlacement).toHaveBeenCalledWith(
      expect.objectContaining({ learnerProfileId: 'lr1', startsAt: '2026-12-20' }),
    );
    // The legacy surface never appears on the wire (the fixture mock
    // answers only the register hook; any /admin/students call would
    // have gone through the real api and failed loudly).
    const payload = mocks.createPlacement.mock.calls[0]![0] as Record<string, unknown>;
    expect(payload.studentProfileId).toBeUndefined();
  });
});

/* ── 2. Research outputs — paging + the project link ──────────────── */

describe('r416 — the research-outputs register (O-D2/O-D3)', () => {
  it('pages for real (page 2 reaches the query) and the project select links the wire', async () => {
    mocks.projects = {
      data: [{ id: 'register-only', titleAr: 'مشروع السجل' }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    };
    mocks.projectOptions = {
      data: [{ id: 'prj1', titleAr: 'مشروع الشبكات المتقدمة' }],
      meta: { page: 1, limit: 25, total: 1, totalPages: 1 },
    };
    mocks.outputs = {
      data: [
        { id: 'o1', type: 'PUBLICATION', title: 'نشرة أولى', personId: null },
        { id: 'o2', type: 'PUBLICATION', title: 'نشرة ثانية', personId: null },
      ],
      meta: { page: 1, limit: 10, total: 12, totalPages: 2 },
    };

    renderAt('/x', <InstitutionResearchPage />);
    await screen.findByText('نشرة أولى');

    // The footer pages: page 2 reaches the query.
    fireEvent.click(screen.getByRole('button', { name: 'الصفحة 2' }));
    await waitFor(() => {
      expect(mocks.outputsCalls.some((c) => c.page === 2)).toBe(true);
    });

    // Only opening the dialog enables its own, unfiltered query.
    expect(mocks.projectOptionsCalls.some((call) => call.enabled)).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'مخرج بحثي' }));
    const dialog = await screen.findByRole('dialog', { name: 'مخرج بحثي جديد' });
    const typeSelect = within(dialog).getByLabelText(/نوع المخرج/);
    fireEvent.change(typeSelect, { target: { value: 'PUBLICATION' } });
    fireEvent.change(screen.getByLabelText(/العنوان/), { target: { value: 'نشرة جديدة' } });
    const projectSelect = screen.getByLabelText('المشروع');
    const options = within(projectSelect).getAllByRole('option').map((o) => o.textContent);
    expect(options).toContain('مشروع الشبكات المتقدمة');
    expect(options).not.toContain('مشروع السجل');
    expect(mocks.projectOptionsCalls.at(-1)).toEqual({ params: { q: undefined, page: 1, limit: 25 }, enabled: true });
    fireEvent.change(projectSelect, { target: { value: 'prj1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'تسجيل' }));

    await waitFor(() => {
      expect(mocks.addOutput).toHaveBeenCalledTimes(1);
    });
    expect(mocks.addOutput).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'PUBLICATION', title: 'نشرة جديدة', projectId: 'prj1' }),
    );
  });

  it('closes the project draft on an institution switch and starts fresh there', async () => {
    mocks.projectOptions = {
      data: [{ id: 'old-project', titleAr: 'مشروع المؤسسة الأولى' }],
      meta: { page: 1, limit: 25, total: 1, totalPages: 1 },
    };
    renderAt('/x', <InstitutionResearchPage />);
    const trigger = () => screen.getByRole('button', { name: 'مخرج بحثي' });
    const projectSelect = () => within(screen.getByRole('dialog')).getByRole('combobox', { name: 'المشروع' });
    fireEvent.click(trigger());
    fireEvent.change(projectSelect(), { target: { value: 'old-project' } });
    expect(projectSelect()).toHaveValue('old-project');

    mocks.projectOptions = {
      data: [{ id: 'new-project', titleAr: 'مشروع المؤسسة الثانية' }],
      meta: { page: 1, limit: 25, total: 1, totalPages: 1 },
    };
    act(() => useAuthStore.setState({ currentInstitution: { id: 'i2', name: 'الجامعة الأخرى', slug: 'other' } }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.projectOptionsCalls.at(-1)?.enabled).toBe(false);
    fireEvent.click(trigger());
    expect(projectSelect()).toHaveValue('');
    expect(within(projectSelect()).queryByRole('option', { name: 'مشروع المؤسسة الأولى' })).not.toBeInTheDocument();
    expect(within(projectSelect()).getByRole('option', { name: 'مشروع المؤسسة الثانية' })).toBeInTheDocument();
  });
});

/* ── 3. Organization — deep link + edit prefill ──────────────────── */

const CHILD = {
  id: 'u-child',
  nameAr: 'قسم الشبكات',
  nameEn: null,
  type: 'SCIENTIFIC_DEPARTMENT',
  code: null,
  parentId: 'u-root',
  status: 'ACTIVE',
  sortOrder: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  children: [],
};

describe('r416 — the organization deep link + edit prefill (O-D4/O-D11)', () => {
  it('?unit= selects the unit — the detail query fires for the linked id', async () => {
    mocks.tree = [
      { ...CHILD, children: [] },
    ];
    mocks.unitDetail = { ...CHILD, children: [], ancestors: [] };
    renderAt('/x?unit=u-child', <InstitutionOrganizationPage />);

    await waitFor(() => {
      expect(mocks.unitCalls).toContain('u-child');
    });
  });

  it('an untouched parent select submits the CURRENT parent — never a silent re-root to null', async () => {
    mocks.tree = [
      {
        id: 'u-root', nameAr: 'الجامعة الوطنية', nameEn: null, type: 'COLLEGE', code: null,
        parentId: null, status: 'ACTIVE', sortOrder: null, location: null,
        contactEmail: null, contactPhone: null,
        children: [{ ...CHILD, children: [] }],
      },
    ];
    mocks.unitDetail = { ...CHILD, children: [], ancestors: [] };

    renderAt('/x', <InstitutionOrganizationPage />);

    // Open the edit dialog on the child (the tree's edit affordance).
    fireEvent.click(await screen.findByRole('button', { name: 'تعديل قسم الشبكات' }));

    // The dialog is prefilled: the name carries the unit's own name and
    // the parent select holds the CURRENT parent…
    const nameInput = await screen.findByLabelText(/اسم الوحدة \(بالعربية\)/);
    expect((nameInput as HTMLInputElement).value).toBe('قسم الشبكات');
    const parentSelect = screen.getByLabelText('الوحدة الأصل');
    expect((parentSelect as HTMLSelectElement).value).toBe('u-root');

    // …so an untouched submit keeps the parent (the old `'' ?? null`
    // silently re-rooted the unit to top level).
    fireEvent.click(screen.getByRole('button', { name: 'حفظ التعديلات' }));
    await waitFor(() => {
      expect(mocks.updateUnit).toHaveBeenCalledTimes(1);
    });
    const input = mocks.updateUnit.mock.calls[0]![0].input as Record<string, unknown>;
    expect(input.parentId).toBe('u-root');
    expect(input.nameAr).toBe('قسم الشبكات');
  });
});

/* ── 4. The kit's busy-gated dialogs (O-D10) ──────────────────────── */

describe('r416 — the busy lock on the kit dialogs (O-D10)', () => {
  it('InstConfirm: Esc, the backdrop and the cancel verb all hold while a confirm is in flight', () => {
    const onCancel = vi.fn();
    const { container } = render(
      <InstConfirm
        open
        title="بوابة مزدحمة"
        description="أمر جارٍ"
        confirmLabel="نفّذ"
        busy
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.mouseDown(container.firstElementChild as HTMLElement);
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    expect(onCancel).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'إلغاء' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('InstConfirm: idle dialogs still dismiss (Esc) — the lock is only for in-flight confirms', () => {
    const onCancel = vi.fn();
    render(
      <InstConfirm
        open
        title="بوابة فارغة"
        confirmLabel="نفّذ"
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

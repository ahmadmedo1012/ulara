/**
 * r382 L3 — InstitutionPeoplePage behavior pins.
 *
 * The directory renders the statutory staff families from the API —
 * never one undifferentiated "users" table — with the shared
 * InstStates contract:
 *  · loading renders skeletons, never the register;
 *  · an error renders the shared error state;
 *  · an empty register renders the empty state;
 *  · loaded rows render name-categories, statuses and staff
 *    numbers, with the name linking to the person's file;
 *  · the add-person action is capability-gated (PEOPLE_MANAGE);
 *  · the category filter carries the statutory family labels;
 *  · pagination rewires the query (page 2 is actually requested);
 *  · without institution context the honest context-required
 *    state speaks for the page.
 *
 * Hooks are mocked at the institutional-queries boundary (house
 * pattern); the auth store is seeded with an institution context.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { InstitutionPeoplePage } from '../../src/pages/institutional/PeoplePage';
import { useAuthStore, type AuthUser } from '../../src/stores/auth.store';

type QR<T> = { data: T | undefined; isLoading: boolean; error: unknown };

const mocks = vi.hoisted(() => ({
  peopleQuery: {} as QR<{ data: Record<string, unknown>[]; meta: { page: number; limit: number; total: number; totalPages: number } }>,
  treeQuery: {} as QR<unknown[]>,
  capsQuery: {} as QR<Record<string, unknown>>,
  peopleParams: {} as Record<string, unknown>,
}));

vi.mock('../../src/hooks/institutional/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/hooks/institutional/queries')>();
  return {
    ...actual,
    usePeople: (params: Record<string, unknown>) => {
      mocks.peopleParams = params;
      return mocks.peopleQuery;
    },
    useOrgUnitTree: () => mocks.treeQuery,
    useMyCapabilities: () => mocks.capsQuery,
    useInstActions: () => ({ create: vi.fn() }),
  };
});

vi.mock('../../src/lib/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const ADMIN: AuthUser = {
  id: 'u1', role: 'ADMIN', email: 'a@test.dev',
  firstName: 'مدير', lastName: 'مؤسسي', avatarInitials: 'م',
};

const INST = { id: 'inst-1', name: 'جامعة الأمل', nameEn: 'Al-Amal University', slug: 'al-amal' };

const PERSON1 = {
  id: 'p1', institutionId: 'inst-1', userId: null,
  staffNumber: 'staff-01', fullNameAr: 'ليان حسن', fullNameEn: null,
  category: 'ACADEMIC_STAFF', staffStatus: 'ACTIVE',
  primaryOrgUnitId: null, hiredAt: '2021-01-01', endedAt: null,
  email: null, phone: null,
};

const PERSON2 = {
  ...PERSON1,
  id: 'p2', staffNumber: null, fullNameAr: 'عمر ناصر',
  category: 'TECHNICIAN', staffStatus: 'SUSPENDED',
};

const capsFor = (caps: string[]): QR<Record<string, unknown>> => ({
  data: {
    role: 'ADMIN',
    capabilities: caps,
    roleDefaults: [],
    has: (cap: string) => caps.includes(cap),
  },
  isLoading: false,
  error: null,
});

const loaded = () => {
  mocks.peopleQuery = {
    data: { data: [PERSON1, PERSON2], meta: { page: 1, limit: 20, total: 2, totalPages: 1 } },
    isLoading: false,
    error: null,
  };
  mocks.treeQuery = { data: [], isLoading: false, error: null };
  mocks.capsQuery = capsFor(['PEOPLE_MANAGE']);
  mocks.peopleParams = {};
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <InstitutionPeoplePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.setState({
    user: ADMIN,
    currentInstitution: INST,
    membershipRole: 'ADMIN',
    memberships: [],
  });
  loaded();
});

afterEach(() => cleanup());

describe('InstitutionPeoplePage behavior (r382 L3)', () => {
  it('loading renders skeletons and never the register', () => {
    mocks.peopleQuery = { data: undefined, isLoading: true, error: null };
    const { container } = renderPage();
    expect(screen.getByText('الأفراد والكوادر')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('link', { name: 'ليان حسن' })).toBeNull();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('a load error renders the shared error state, not the register', () => {
    mocks.peopleQuery = { data: undefined, isLoading: false, error: new Error('انقطاع') };
    renderPage();
    expect(screen.getByText('تعذَّر تحميل هذا القسم')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('an empty register renders the empty state', () => {
    mocks.peopleQuery = {
      data: { data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 1 } },
      isLoading: false,
      error: null,
    };
    renderPage();
    expect(screen.getByText('لا توجد بيانات لعرضها بعد')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('loaded rows render families, statuses and staff numbers; the name links to the file', () => {
    renderPage();
    const link = screen.getByRole('link', { name: 'ليان حسن' });
    expect(link.getAttribute('href')).toBe('/institution/people/p1');
    expect(screen.getByText('عضو هيئة تدريس')).toBeTruthy();
    expect(screen.getByText('الفنيون')).toBeTruthy();
    // statuses render as in-row flags (the filter <option> carries the same
    // Arabic word — scope to the sg-flag chips, not the select)
    const flags = document.querySelectorAll('.sg-flag');
    expect(flags.length).toBe(2);
    const flagTexts = Array.from(flags).map((f) => f.textContent ?? '');
    expect(flagTexts.some((t) => t.includes('نشط'))).toBe(true);
    expect(flagTexts.some((t) => t.includes('موقوف'))).toBe(true);
    expect(screen.getByText('staff-01')).toBeTruthy();
    expect(screen.getByText('الأفراد المسجّلون (الاستعلام الحالي)')).toBeTruthy();
  });

  it('the add-person action requires the PEOPLE_MANAGE capability', () => {
    mocks.capsQuery = capsFor([]);
    renderPage();
    expect(screen.queryByRole('button', { name: /إضافة فرد/ })).toBeNull();
    expect(screen.getByRole('combobox', { name: 'تصفية بالفئة' })).toBeTruthy();
  });

  it('the category filter carries the statutory family labels', () => {
    renderPage();
    const select = screen.getByRole('combobox', { name: 'تصفية بالفئة' });
    expect(select.textContent).toContain('أعضاء هيئة التدريس');
    expect(select.textContent).toContain('الموظفون');
  });

  it('pagination rewires the query to the requested page', () => {
    mocks.peopleQuery = {
      data: { data: [PERSON1], meta: { page: 1, limit: 20, total: 45, totalPages: 3 } },
      isLoading: false,
      error: null,
    };
    renderPage();
    expect(screen.getByText(/الصفحة 1 من 3/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'الصفحة التالية' }));
    expect(mocks.peopleParams.page).toBe(2);
  });

  it('without institution context the context-required state speaks for the page', () => {
    useAuthStore.setState({ currentInstitution: null });
    renderPage();
    expect(screen.getByText('الأفراد والكوادر')).toBeTruthy();
    expect(screen.getByText('لا عضوية مؤسسية لحسابك')).toBeTruthy();
  });
});

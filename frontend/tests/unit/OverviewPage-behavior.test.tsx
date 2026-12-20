/**
 * r382 L3 — InstitutionOverviewPage behavior pins.
 *
 * The page renders the institution's LEGAL identity from
 * /institutions/me/profile only — no invented values — with the
 * honest states of the shared InstStates contract:
 *  · loading renders skeletons, never the identity sections;
 *  · an error renders the shared error state;
 *  · an empty profile renders no fabricated identity;
 *  · loaded data renders the name, sector, ownership and the
 *    establishment decision from the profile;
 *  · the licenses register renders its own empty state;
 *  · the classification edit stays OWNER-gated (the PATCH is
 *    OWNER-only by contract §2);
 *  · without institution context the honest context-required
 *    state speaks for the page.
 *
 * Hooks are mocked at the institutional-queries boundary (house
 * pattern); the auth store is seeded with an institution context.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { InstitutionOverviewPage } from '../../src/pages/institutional/OverviewPage';
import { useAuthStore, type AuthUser } from '../../src/stores/auth.store';
import { ROUTES } from '../../src/lib/routes';

/* Query-result-shaped fixtures the page reads (data / isLoading /
 * error — the only fields the page touches). */
type QR<T> = { data: T | undefined; isLoading: boolean; error: unknown };

const mocks = vi.hoisted(() => ({
  profileQuery: {} as QR<Record<string, unknown>>,
  capsQuery: {} as QR<Record<string, unknown>>,
  typesQuery: {} as QR<unknown[]>,
  authoritiesQuery: {} as QR<unknown[]>,
  orgUnitsQuery: {} as QR<{ data: unknown[]; meta: { total: number } }>,
  peopleQuery: {} as QR<{ data: unknown[]; meta: { total: number } }>,
  licensesQuery: {} as QR<{ data: Record<string, unknown>[]; meta: { total: number } }>,
}));

vi.mock('../../src/hooks/institutional/queries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/hooks/institutional/queries')>();
  return {
    ...actual,
    useMyInstitutionProfile: () => mocks.profileQuery,
    useMyCapabilities: () => mocks.capsQuery,
    useInstitutionTypes: () => mocks.typesQuery,
    useAuthorities: () => mocks.authoritiesQuery,
    useOrgUnits: () => mocks.orgUnitsQuery,
    usePeople: () => mocks.peopleQuery,
    useLicenses: () => mocks.licensesQuery,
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

const PROFILE = {
  id: 'inst-1',
  name: 'جامعة الأمل',
  nameEn: 'Al-Amal University',
  slug: 'al-amal',
  status: 'ACTIVE',
  sector: 'HIGHER_EDUCATION_RESEARCH',
  kind: { id: 'k1', code: 'UNI', nameAr: 'جامعة' },
  ownership: 'PUBLIC',
  supervisingAuthority: { id: 'a1', code: 'MIN', nameAr: 'وزارة التعليم العالي' },
  establishmentDecisionNumber: 'قرار-2020-114',
  establishmentDecisionDate: '2020-09-01',
  parentId: null,
  createdAt: '2020-01-01',
  updatedAt: '2020-01-01',
};

const capsFor = (role: string): QR<Record<string, unknown>> => ({
  data: {
    role,
    capabilities: ['PEOPLE_MANAGE'],
    roleDefaults: [],
    has: (cap: string) => ['PEOPLE_MANAGE'].includes(cap),
  },
  isLoading: false,
  error: null,
});

const loaded = () => {
  mocks.profileQuery = { data: PROFILE, isLoading: false, error: null };
  mocks.capsQuery = capsFor('ADMIN');
  mocks.typesQuery = { data: [], isLoading: false, error: null };
  mocks.authoritiesQuery = { data: [], isLoading: false, error: null };
  mocks.orgUnitsQuery = { data: { data: [], meta: { total: 7 } }, isLoading: false, error: null };
  mocks.peopleQuery = { data: { data: [], meta: { total: 42 } }, isLoading: false, error: null };
  mocks.licensesQuery = {
    data: {
      data: [{ id: 'l1', institutionId: 'inst-1', authorityId: 'a1', kind: 'TECHNICAL_LICENSE', status: 'ACTIVE', expiresAt: null }],
      meta: { total: 1 },
    },
    isLoading: false,
    error: null,
  };
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <InstitutionOverviewPage />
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

describe('InstitutionOverviewPage behavior (r382 L3)', () => {
  it('loading renders skeletons and never the identity sections', () => {
    mocks.profileQuery = { data: undefined, isLoading: true, error: null };
    const { container } = renderPage();
    expect(screen.getByText('نظرة عامة على المؤسسة')).toBeTruthy();
    expect(screen.queryByText('الهوية القانونية')).toBeNull();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('a load error renders the shared error state, not the sections', () => {
    mocks.profileQuery = { data: undefined, isLoading: false, error: new Error('انقطاع') };
    renderPage();
    expect(screen.getByText('تعذَّر تحميل هذا القسم')).toBeTruthy();
    expect(screen.queryByText('الهوية القانونية')).toBeNull();
  });

  it('an empty profile fabricates no identity', () => {
    mocks.profileQuery = { data: undefined, isLoading: false, error: null };
    renderPage();
    expect(screen.getByText('نظرة عامة على المؤسسة')).toBeTruthy();
    expect(screen.queryByText('الهوية القانونية')).toBeNull();
    expect(screen.queryByText('جامعة الأمل')).toBeNull();
    expect(screen.getByText('لا توجد بيانات تعريفية للمؤسسة بعد')).toBeInTheDocument();
  });

  it('loaded data renders the legal identity from the profile', () => {
    renderPage();
    const legal = screen.getByRole('heading', { name: 'الهوية القانونية' }).closest('section')!;
    const institutionNames = screen.getAllByText('جامعة الأمل', { exact: true });
    expect(institutionNames).toHaveLength(1);
    expect(legal).toContainElement(institutionNames[0]!);
    expect(institutionNames[0]!.closest('dd')?.previousElementSibling).toHaveTextContent('اسم المؤسسة');
    expect(screen.getByText('التعليم العالي والبحث العلمي')).toBeTruthy();
    expect(screen.getByText('حكومية')).toBeTruthy();
    expect(screen.getByText('قرار-2020-114')).toBeTruthy();
    expect(screen.getByText('التراخيص وأذون المزاولة')).toBeTruthy();
    expect(screen.getByText('ترخيص فني')).toBeTruthy();
    expect(screen.getByText('ساري')).toBeTruthy();
    expect(screen.getByText('الوحدات التنظيمية')).toBeTruthy();
    expect(screen.getByText('أفراد الدليل')).toBeTruthy();
  });

  it('the licenses register shows its own empty state when there are no records', () => {
    mocks.licensesQuery = { data: { data: [], meta: { total: 0 } }, isLoading: false, error: null };
    renderPage();
    expect(screen.getByText('الهوية القانونية')).toBeTruthy();
    const licenses = screen.getByRole('heading', { name: 'التراخيص وأذون المزاولة' }).closest('section')!;
    expect(within(licenses).getByText('لا توجد سجلات ترخيص بعد')).toBeInTheDocument();
    expect(within(licenses).queryByText('ترخيص فني')).not.toBeInTheDocument();
    expect(within(licenses).getByRole('link', { name: 'عرض الكل' })).toHaveAttribute('href', ROUTES.institutionLicenses);
  });

  it('the classification edit is OWNER-gated: admins read the gate note', () => {
    renderPage();
    expect(screen.queryByRole('button', { name: /تعديل التصنيف/ })).toBeNull();
    expect(screen.getByText('مالك المنصّة')).toBeTruthy();
  });

  it('the platform owner sees the classification edit action', () => {
    mocks.capsQuery = capsFor('OWNER');
    renderPage();
    expect(screen.getByRole('button', { name: /تعديل التصنيف/ })).toBeTruthy();
  });

  it('without institution context the context-required state speaks for the page', () => {
    useAuthStore.setState({ currentInstitution: null });
    renderPage();
    expect(screen.getByText('نظرة عامة على المؤسسة')).toBeTruthy();
    expect(screen.getByText('لا عضوية مؤسسية لحسابك')).toBeTruthy();
  });
});

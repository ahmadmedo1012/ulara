/**
 * r416 (role-workspaces audit) — student-surface honesty pins.
 *
 * Every confirmed defect from the 2026-12-11 role-workspaces audit that
 * lives on a student page gets a regression belt here. The fixtures ride
 * the SAME URL-keyed lib/api module-boundary mock the JobsPage /
 * R305-dashboard suites use — the REAL hooks run against it, so each
 * pinned string below is computed by the real page from the payload.
 *
 * 1. CampusMap: a failed /faculties renders the family ErrorState with
 *    retry and honest '—' KPIs — never a masked «0 كلّيّات» (audit S-D3).
 * 2. Mooc: the KPI and the counted line read the server envelope's
 *    meta.total, and the take (≤50) is disclosed when rows exist beyond
 *    it (S-D5a).
 * 3. Jobs: same envelope honesty (S-D5b).
 * 4. Library research search-hit chips spell «تطابق» — the shipped
 *    «تطاقق» typo must never return (S-D4).
 * 5. Research upload modal: a failed /enrollments/me is a named,
 *    disabled status option — not a silent empty list (S-D10).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  /** URL → resolved body (`{ data }` envelope handled by the dispatcher). */
  table: {} as Record<string, unknown>,
  /** URLs whose GET rejects. */
  failing: new Set<string>(),
  get: vi.fn(),
}));

vi.mock('../../src/lib/api', () => ({
  api: {
    get: (...args: unknown[]) => mocks.get(...(args as [string])),
    post: vi.fn(),
  },
  unwrap: <T,>(p: Promise<{ data: T }>): Promise<T> => p.then((r) => r.data),
}));

const STUDENT = {
  id: 'st1',
  email: 'amna@test.ly',
  firstName: 'آمنة',
  lastName: 'العبيدي',
  role: 'STUDENT' as const,
};

import CampusMapPage from '../../src/pages/student/CampusMapPage';
import MoocPage from '../../src/pages/student/MoocPage';
import JobsPage from '../../src/pages/student/JobsPage';
import LibraryPage from '../../src/pages/student/LibraryPage';
import StudentResearchPage from '../../src/pages/student/ResearchPage';
import { useAuthStore } from '../../src/stores/auth.store';
import { stubReducedMotion } from './reduced-motion-stub';

// r424-F7 CountIn seeds at 0 and sweeps up; jsdom reads before the rAF
// settles. These tests assert value-wiring, which the reduced-motion path
// proves deterministically (CountIn seeds at the settled value there).
vi.mock('../../src/components/motion/useReducedMotion', () => ({
  useReducedMotion: () => true,
}));

beforeEach(() => {
  // Envelope KPIs count in on rAF (r424-F7); the RM twin renders the
  // settled numerals jsdom can assert on.
  stubReducedMotion();
  mocks.table = {};
  mocks.failing = new Set();
  mocks.get.mockReset();
  mocks.get.mockImplementation((url: string) => {
    if (mocks.failing.has(url)) return Promise.reject(new Error('network down'));
    const body = mocks.table[url];
    if (body === undefined) return Promise.reject(new Error(`unexpected GET ${url}`));
    return Promise.resolve({ data: body });
  });
  act(() => {
    useAuthStore.setState({
      user: STUDENT,
      accessToken: 'tok',
      memberships: [],
      currentInstitution: null,
    });
  });
});

function renderAt(path: string, element: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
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

/* ── 1. CampusMap — a failed directory is an error, not zero ────── */

describe('r416 — CampusMap honest failure (S-D3)', () => {
  it('renders ErrorState with retry and \'—\' KPIs when /faculties fails', async () => {
    mocks.failing.add('/faculties');
    renderAt('/x', <CampusMapPage />);

    // The masked-zero read is gone: no solid «0» KPI on a dead request.
    await waitFor(() => {
      expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
    });
    // The family's honest failure seat: a retry control, reachable.
    const retry = await screen.findByRole('button', { name: /إعادة المحاولة|أعد المحاولة/ });
    expect(retry).toBeInTheDocument();
    // And the directory section did not silently vanish: the error state
    // is IN the page (the retry refetches the failed query).
    mocks.failing.delete('/faculties');
    mocks.table['/faculties'] = [];
    fireEvent.click(retry);
    await waitFor(() => {
      expect(screen.getByText('لا توجد كليّات بعد')).toBeInTheDocument();
    });
  });
});

/* ── 2. Mooc — the board's true total + the take disclosed ──────── */

const moocRow = (id: string, title: string) => ({
  id,
  title,
  organization: 'Coursera',
  iconEmoji: null,
  category: 'tech',
  durationHours: 6,
  level: 'BEGINNER',
  rating: '4.7',
  enrolled: 1000,
  hasCertificate: true,
  jobReady: false,
  externalUrl: 'https://example.com',
});

describe('r416 — Mooc envelope honesty (S-D5a)', () => {
  it('reads meta.total for the KPI and discloses the take when rows exist beyond it', async () => {
    mocks.table['/mooc?limit=50'] = {
      data: [moocRow('m1', 'أساسيات الشبكات'), moocRow('m2', 'أمن التطبيقات')],
      meta: { page: 1, limit: 50, total: 7, totalPages: 1 },
    };
    renderAt('/x', <MoocPage />);

    // The KPI counts the whole board (7), not the loaded slice (2).
    expect(await screen.findByText('7')).toBeInTheDocument();
    // The take is disclosed with both numbers.
    expect(screen.getByText(/تُعرض أول 2 دورة من 7/)).toBeInTheDocument();
  });

  it('no cap note when the take covers the whole board', async () => {
    mocks.table['/mooc?limit=50'] = {
      data: [moocRow('m1', 'أساسيات الشبكات')],
      meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
    };
    renderAt('/x', <MoocPage />);
    await screen.findByText('أساسيات الشبكات');
    expect(screen.queryByText(/تُعرض أول/)).toBeNull();
  });
});

/* ── 3. Jobs — same envelope honesty ───────────────────────────── */

const jobRow = (id: string, title: string) => ({
  id,
  title,
  company: 'شركة الأفق',
  location: 'طرابلس',
  type: 'FULL_TIME',
  salary: null,
  category: 'tech',
  iconEmoji: null,
  postedAt: new Date(Date.now() - 86_400_000).toISOString(),
});

describe('r416 — Jobs envelope honesty (S-D5b)', () => {
  it('reads meta.total for the KPI and discloses the take', async () => {
    mocks.table['/jobs?limit=50'] = {
      data: [jobRow('j1', 'مهندس واجهات أمامية'), jobRow('j2', 'محلل بيانات')],
      meta: { page: 1, limit: 50, total: 9, totalPages: 1 },
      appliedJobIds: [],
    };
    renderAt('/x', <JobsPage />);

    await screen.findByText('مهندس واجهات أمامية');
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getByText(/تُعرض أول 2 فرصة من 9/)).toBeInTheDocument();
  });
});

/* ── 4. Library — the search-hit chips spell «تطابق» ────────────── */

describe('r416 — Library research-hit chip spelling (S-D4)', () => {
  it('renders «تطابق في …» on hit rows — the «تطاقق» typo never returns', async () => {
    mocks.table['/library/books?limit=24'] = {
      data: [],
      meta: { page: 1, limit: 24, total: 0, totalPages: 1 },
    };
    mocks.table['/me/loans'] = [];
    mocks.table['/research/published'] = [];
    mocks.table['/research/search?q=%D8%B4%D8%A8%D9%83'] = {
      data: [
        {
          id: 'p1',
          title: 'بحث في الشبكات',
          abstract: 'ملخص',
          status: 'PUBLISHED',
          plagiarismPct: null,
          aiContentPct: null,
          grade: null,
          feedback: null,
          uploadedAt: '2026-01-01T00:00:00.000Z',
          publishedAt: '2026-01-01T00:00:00.000Z',
          student: { id: 'st1', firstName: 'آمنة', lastName: 'العبيدي', avatarInitials: null, avatarColor: null },
          matchedIn: 'title',
          snippet: null,
        },
        {
          id: 'p2',
          title: 'بحث ثانٍ',
          abstract: 'ملخص',
          status: 'PUBLISHED',
          plagiarismPct: null,
          aiContentPct: null,
          grade: null,
          feedback: null,
          uploadedAt: '2026-01-02T00:00:00.000Z',
          publishedAt: '2026-01-02T00:00:00.000Z',
          student: { id: 'st2', firstName: 'سالم', lastName: 'الطاهر', avatarInitials: null, avatarColor: null },
          matchedIn: 'abstract',
          snippet: null,
        },
        {
          id: 'p3',
          title: 'بحث ثالث',
          abstract: 'ملخص',
          status: 'PUBLISHED',
          plagiarismPct: null,
          aiContentPct: null,
          grade: null,
          feedback: null,
          uploadedAt: '2026-01-03T00:00:00.000Z',
          publishedAt: '2026-01-03T00:00:00.000Z',
          student: { id: 'st3', firstName: 'مريم', lastName: 'بن عامر', avatarInitials: null, avatarColor: null },
          matchedIn: 'body',
          snippet: null,
        },
      ],
      meta: { query: 'شبك', total: 3 },
    };

    render(
      <MemoryRouter initialEntries={['/library?tab=research']}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <LibraryPage />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    const search = await screen.findByPlaceholderText(/ابحث في عنوان البحث/);
    fireEvent.change(search, { target: { value: 'شبك' } });

    // The three seats spell «تطابق» — the U+0642/0628 typo is gone.
    expect(await screen.findByText('تطابق في العنوان')).toBeInTheDocument();
    expect(screen.getByText('تطابق في الملخص')).toBeInTheDocument();
    expect(screen.getByText('تطابق في المتن')).toBeInTheDocument();
    expect(screen.queryByText('تطاقق في العنوان')).toBeNull();
    expect(screen.queryByText('تطاقق في الملخص')).toBeNull();
    expect(screen.queryByText('تطاقق في المتن')).toBeNull();
  });
});

/* ── 5. Research upload modal — the failed enrollments option ───── */

describe('r416 — Research upload modal enrollments failure (S-D10)', () => {
  it('a failed /enrollments/me renders the named disabled option, not a silent empty list', async () => {
    mocks.table['/me/research'] = [];
    mocks.failing.add('/enrollments/me');

    renderAt('/x', <StudentResearchPage />);

    const cta = await screen.findByRole('button', { name: /رفع بحث جديد/ });
    expect(cta).toBeInTheDocument();
    fireEvent.click(cta);

    // The error is named inside the select — indistinguishable-from-
    // empty is the defect this replaces.
    const option = await screen.findByText(/تعذّر تحميل مقرّراتك/);
    expect(option).toBeInTheDocument();
    expect((option as HTMLOptionElement).disabled).toBe(true);
  });
});

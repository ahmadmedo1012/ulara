/**
 * r442 — PUBLIC content sheets when the data source is down.
 *
 * The /colleges family (gallery, detail, leaderboard) reads a public
 * content endpoint. In a preview with no backend the endpoint answers a
 * gateway 502 (or nothing at all on a real outage); the page used to end
 * in a raw «تعذّر إتمام الطلب» refusal card with a technical support
 * code and no way onward.
 *
 * These pins cover the contract end to end:
 *   1. a failed fetch shows the designed, honest unavailable state:
 *      plain Arabic copy, retry button, onward links, the static
 *      «كيف تُبنى» story still readable, NO status codes / English
 *      messages / raw refusal copy;
 *   2. the SAME query recovers on retry: a successful (stubbed) answer
 *      paints the real rows and removes the unavailable state;
 *   3. a real HTTP answer (404) is NOT mislabelled as an outage — the
 *      not-found branch keeps its own truthful copy;
 *   4. the pure classifier separates outages (no response, 5xx, 408,
 *      429) from answers (4xx).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  get: vi.fn(),
  faculty: {
    id: 'f1',
    name: 'كلية الآداب',
    nameEn: null,
    iconEmoji: null,
    city: 'افتراضي',
    departmentCount: 2,
    studentCount: 0,
    teacherCount: 0,
    courseCount: 0,
  },
  detail: {
    id: 'f1',
    name: 'كلية العلوم',
    nameEn: null,
    iconEmoji: null,
    city: 'طرابلس',
    stats: { studentCount: 12, teacherCount: 3, departmentCount: 2, courseCount: 4 },
    departments: [],
    leadership: [],
    topStudents: [],
    announcements: [],
    upcomingEvents: [],
    upcomingLive: [],
    activeCompetitions: [],
  },
  board: {
    colleges: [
      {
        id: 'f1',
        name: 'كلية الهندسة',
        iconEmoji: null,
        city: 'طرابلس',
        studentCount: 10,
        teacherCount: 2,
        totalXp: 120,
        avgXp: 12,
        avgGpa: 3.1,
        publishedPapers: 1,
        examAttempts: 5,
        labSessions: 2,
        completedEnrollments: 8,
        ranks: {
          totalXp: 1,
          avgGpa: 1,
          publishedPapers: 1,
          examAttempts: 1,
          labSessions: 1,
          completedEnrollments: 1,
        },
      },
    ],
  },
}));

vi.mock('../../src/lib/api', () => ({
  api: { get: h.get },
  unwrap: (promise: Promise<{ data: { data: unknown } }>) =>
    promise.then((res) => res.data.data),
}));

import {
  CollegesIndexPage,
  CollegeDetailPage,
  CollegesLeaderboardPage,
} from '../../src/pages/colleges/CollegePages';
import { DataUnavailable } from '../../src/components/primitives/States';
import { isDataUnavailableError } from '../../src/lib/format';
import { useAuthStore } from '../../src/stores/auth.store';

const httpError = (status: number) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status },
  });
const networkError = () => new Error('Network Error');

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={makeQueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/colleges" element={<CollegesIndexPage />} />
          <Route path="/colleges/leaderboard" element={<CollegesLeaderboardPage />} />
          <Route path="/colleges/:id" element={<CollegeDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** No technical detail may reach user-visible copy. */
function expectNoTechnicalDetail(container: HTMLElement) {
  const text = container.textContent ?? '';
  expect(text).not.toMatch(/502|500|503|404|Network Error|Request failed|Invalid API|ERR_/);
  expect(text).not.toContain('تعذّر إتمام الطلب');
  expect(text).not.toContain('تعذَّر إتمام الطلب');
}

beforeEach(() => {
  h.get.mockReset();
  useAuthStore.setState({ user: null, currentInstitution: null });
});

describe('r442 — /colleges gallery: failure then recovery', () => {
  it('shows the designed unavailable state with retry and onward links, never technical copy', async () => {
    h.get.mockRejectedValue(httpError(502));
    const { container } = renderAt('/colleges');

    expect(await screen.findByText('دليل الكلّيّات غير متاح الآن')).toBeTruthy();
    expectNoTechnicalDetail(container);
    expect(screen.getByText('لا يمكن تحميل قائمة الكليّات الآن. أعد المحاولة، أو تعرّف على المنصّة من الروابط أدناه.')).toBeTruthy();

    // retry + onward paths — the page is never a dead end
    const retry = screen.getByRole('button', { name: /إعادة المحاولة/ });
    expect((retry as HTMLButtonElement).disabled).toBe(false);
    expect(container.querySelector('a[href="/"]')?.textContent).toContain('الرئيسية');
    expect(container.querySelector('a[href="/capabilities"]')?.textContent).toContain('قدرات المنصّة');

    // the static story stays readable while the data source is down
    expect(screen.getByText('كيف تُبنى كليات مؤسستك')).toBeTruthy();
    expect(container.querySelector('a[href="/colleges/leaderboard"]')).toBeTruthy();
  });

  it('retry fetches again and swaps in the real rows when the API answers', async () => {
    h.get.mockRejectedValueOnce(httpError(502));
    h.get.mockResolvedValueOnce({ data: { data: [h.faculty] } });
    renderAt('/colleges');

    const retry = await screen.findByRole('button', { name: /إعادة المحاولة/ });
    expect(h.get).toHaveBeenCalledTimes(1);
    fireEvent.click(retry);

    expect(await screen.findByText('كلية الآداب')).toBeTruthy();
    expect(screen.queryByText('دليل الكلّيّات غير متاح الآن')).toBeNull();
    expect(h.get).toHaveBeenCalledTimes(2);
    expect(h.get.mock.calls[0]![1]).toMatchObject({ timeout: 10_000 });
  });

  it('a timeout with no response lands on the same honest state', async () => {
    h.get.mockRejectedValue(networkError());
    const { container } = renderAt('/colleges');

    expect(await screen.findByText('دليل الكلّيّات غير متاح الآن')).toBeTruthy();
    expectNoTechnicalDetail(container);
    expect(screen.getByRole('button', { name: /إعادة المحاولة/ })).toBeTruthy();
  });
});

describe('r442 — college detail: outage vs a real not-found', () => {
  it('a 404 stays a truthful «not found» and is not mislabelled as an outage', async () => {
    h.get.mockRejectedValue(httpError(404));
    renderAt('/colleges/f1');

    expect(await screen.findByText('العنصر غير موجود')).toBeTruthy();
    expect(screen.queryByText('بيانات الكلّيّة غير متاحة الآن')).toBeNull();
  });

  it('a network outage shows the unavailable state with the way back, and retry recovers the page', async () => {
    h.get.mockRejectedValueOnce(networkError());
    h.get.mockResolvedValueOnce({ data: { data: h.detail } });
    const { container } = renderAt('/colleges/f1');

    expect(await screen.findByText('بيانات الكلّيّة غير متاحة الآن')).toBeTruthy();
    expectNoTechnicalDetail(container);
    expect(container.querySelector('a[href="/colleges"]')?.textContent).toContain('العودة إلى الكليات');

    fireEvent.click(screen.getByRole('button', { name: /إعادة المحاولة/ }));
    expect(await screen.findByRole('heading', { name: 'كلية العلوم' })).toBeTruthy();
    expect(screen.queryByText('بيانات الكلّيّة غير متاحة الآن')).toBeNull();
  });
});

describe('r442 — leaderboard: failure then recovery', () => {
  it('shows the unavailable state and paints the standings when the API answers', async () => {
    h.get.mockRejectedValueOnce(httpError(503));
    h.get.mockResolvedValueOnce({ data: { data: h.board } });
    const { container } = renderAt('/colleges/leaderboard');

    expect(await screen.findByText('لوحة منافسة الكلّيّات غير متاحة الآن')).toBeTruthy();
    expectNoTechnicalDetail(container);
    const onward = screen.getByRole('link', { name: 'تصفّح الكلّيّات' });
    expect(onward.getAttribute('href')).toBe('/colleges');

    fireEvent.click(screen.getByRole('button', { name: /إعادة المحاولة/ }));
    expect(await screen.findByText('لوحة المتصدّرين')).toBeTruthy();
    expect(screen.getAllByText('كلية الهندسة').length).toBeGreaterThan(0);
    expect(screen.queryByText('لوحة منافسة الكلّيّات غير متاحة الآن')).toBeNull();
  });

  it('uses the server’s positive competition ranks, and supports both sort directions', async () => {
    const lead = h.board.colleges[0];
    if (!lead) throw new Error("Expected a leaderboard fixture row");
    const rows = [
      { ...lead, ranks: { ...lead.ranks, avgGpa: 2 } },
      { ...lead, id: 'f2', name: 'كلية العلوم', totalXp: 120, avgGpa: 3.3, ranks: { ...lead.ranks, avgGpa: 1 } },
      { ...lead, id: 'f3', name: 'كلية الآداب', totalXp: 0, avgGpa: 0, ranks: { ...lead.ranks, totalXp: 3, avgGpa: 3 } },
    ];
    h.get.mockResolvedValue({ data: { data: { colleges: rows } } });
    const { container } = renderAt('/colleges/leaderboard');
    await screen.findByRole('link', { name: /كلية الهندسة/ });
    const tableRows = () => [...container.querySelectorAll('tbody tr')];
    const podium = () => tableRows().map((row) => row.querySelector('.leaderboard-rank')?.textContent ?? null);
    expect(podium()).toEqual(['[01]', '[01]', null]);

    fireEvent.change(screen.getByRole('combobox', { name: 'الاتجاه' }), { target: { value: 'asc' } });
    expect(tableRows()[0]?.textContent).toContain('كلية الآداب');
    expect(podium()).toEqual([null, null, null]);

    fireEvent.change(screen.getByRole('combobox', { name: 'الترتيب حسب' }), { target: { value: 'avgGpa' } });
    expect(tableRows()[0]?.textContent).toContain('كلية العلوم');
    expect((screen.getByRole('combobox', { name: 'الاتجاه' }) as HTMLSelectElement).value).toBe('desc');
  });
});

describe('r442 — availability classifier and retry-in-flight affordance', () => {
  it('outages (no response / 5xx / 408 / 429) are unavailable; answers (4xx) are not', () => {
    expect(isDataUnavailableError(httpError(502))).toBe(true);
    expect(isDataUnavailableError(httpError(503))).toBe(true);
    expect(isDataUnavailableError(httpError(500))).toBe(true);
    expect(isDataUnavailableError(httpError(408))).toBe(true);
    expect(isDataUnavailableError(httpError(429))).toBe(true);
    expect(isDataUnavailableError(networkError())).toBe(true);
    expect(isDataUnavailableError(undefined)).toBe(true);
    expect(isDataUnavailableError(httpError(404))).toBe(false);
    expect(isDataUnavailableError(httpError(403))).toBe(false);
    expect(isDataUnavailableError(httpError(400))).toBe(false);
  });

  it('DataUnavailable disables the retry and reports progress while the request is in flight', () => {
    const onRetry = vi.fn();
    const { container } = render(<DataUnavailable onRetry={onRetry} retrying />);
    const button = screen.getByRole('button', { name: /جارٍ إعادة المحاولة/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.click(button);
    expect(onRetry).not.toHaveBeenCalled();
    expect(container.textContent).not.toMatch(/502|Network Error|ERR_/);
  });
});

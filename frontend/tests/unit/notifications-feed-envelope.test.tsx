/**
 * r161 (C1) — notifications feed ENVELOPE contract, pinned at the
 * transport level.
 *
 * The r157 AlertsPage tests mock useNotificationsFeed at the hook
 * boundary with the intended `{ pages: [{ data, meta }] }` shape, so
 * they could not see that the real queryFn piped the backend response
 * through unwrap() — which returns res.data.data (the bare rows array)
 * and DROPS the sibling-level `meta`. The hook contract says each page
 * IS the envelope (`NotificationsFeedPage`), so every resolved page
 * had `lastPage.meta === undefined` and getNextPageParam's destructure
 * threw at render time: AlertsPage — all three roles' /alerts routes —
 * crashed the whole app to the RouteErrorBoundary the moment
 * notifications arrived, usually preceded by a stuck skeleton phase.
 * (Reproduced live: bottom-nav «الإشعارات» → app-wide error page.)
 *
 * This suite renders the REAL hook against a mocked axios transport
 * that answers with the backend's actual wire shape —
 * `{ data: Notification[], meta: buildMeta(...) }` — and pins:
 *   1. rows render (the render does not throw — the old code fails
 *      here, which is the exact production crash);
 *   2. the badge reads the server meta.unread;
 *   3. the first request asks page=1 & limit=NOTIFICATIONS_FEED_LIMIT;
 *   4. «عرض المزيد» follows totalPages and fetches page=2, whose rows
 *      append to the list.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AlertsPage } from '../../src/pages/student/MorePages';
import { ROUTES } from '../../src/lib/routes';
import { NOTIFICATIONS_FEED_LIMIT } from '../../src/hooks/resources/notifications';

/** The backend's wire shape for GET /notifications (me.routes.ts +
 *  lib/pagination.buildMeta): `meta` is a SIBLING of `data`. */
function envelopePage(rows: Array<Record<string, unknown>>, meta: Record<string, number>) {
  // r370: axios is gone (the transport is fetch) — the envelope is
  // structural, exactly what `unwrap` reads.
  return { data: { data: rows, meta } };
}

function notifFixture(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'n1',
    type: 'ACADEMIC',
    title: 'محاضرة غداً في القاعة B2',
    body: 'تذكير بمحاضرة الشبكات.',
    readAt: null,
    createdAt: new Date(Date.now() - 3_600_000).toISOString(),
    ...over,
  };
}


/** The backend's wire shape for GET /announcements/feed (social.routes.ts):
 *  a bare rows array inside the envelope — AnnouncementRow[]. */
function announcementsEnvelope(rows: Array<Record<string, unknown>>) {
  return { data: { data: rows } };
}

function annFixture(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'ann_env_1',
    scope: 'PLATFORM',
    scopeId: null,
    title: 'انطلاق نظام تشغيل الجامعة',
    body: 'أهلاً بك في أُلارا.',
    pinned: true,
    publishedAt: new Date(Date.now() - 7_200_000).toISOString(),
    iconEmoji: null,
    author: { firstName: 'سالم', lastName: 'القرضابي', avatarColor: null, avatarInitials: null, role: 'ADMIN' },
    ...over,
  };
}

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
}));

vi.mock('../../src/lib/api', () => ({
  api: { get: mocks.get, patch: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  apiBaseURL: '/api/v1',
  unwrap: async (promise: Promise<{ data: { data: unknown } }>) =>
    (await promise).data.data,
}));

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ROUTES.studentAlerts]}>
        <AlertsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('useNotificationsFeed — envelope shape (r161 C1)', () => {
  beforeEach(() => {
    mocks.get.mockImplementation((url: string) => {
      /* The mailbox's إعلانات section (the student-experience pass) rides
         GET /announcements/feed — the transport answers with the backend's
         announcement wire shape (social.routes.ts): pinned here so the
         section renders rows exactly the way production serves them. */
      if (String(url).includes('/announcements/feed')) {
        return Promise.resolve(announcementsEnvelope([annFixture()]));
      }
      if (String(url).includes('page=2')) {
        return Promise.resolve(
          envelopePage(
            [notifFixture({ id: 'n4', title: 'نتيجة فحص الانتحال جاهزة' })],
            { page: 2, limit: NOTIFICATIONS_FEED_LIMIT, total: 35, totalPages: 2, unread: 1 },
          ),
        );
      }
      return Promise.resolve(
        envelopePage(
          [
            notifFixture(),
            notifFixture({
              id: 'n2',
              type: 'SYSTEM',
              title: 'تحديث نظام الصلاحيات',
              readAt: new Date().toISOString(),
            }),
          ],
          { page: 1, limit: NOTIFICATIONS_FEED_LIMIT, total: 35, totalPages: 2, unread: 1 },
        ),
      );
    });
  });

  it('renders the rows without crashing (unwrap must not strip meta — the production crash)', async () => {
    renderPage();

    // The old queryFn resolved pages as the bare rows array; the render
    // then threw `Cannot destructure property 'page' of 'lastPage.meta'`
    // — this waitFor is the exact production crash pin.
    expect(await screen.findByText('محاضرة غداً في القاعة B2')).toBeInTheDocument();
    expect(screen.getByText('تحديث نظام الصلاحيات')).toBeInTheDocument();

    // The wire request honors the feed pagination contract.
    expect(mocks.get).toHaveBeenCalledWith(
      `/notifications?page=1&limit=${NOTIFICATIONS_FEED_LIMIT}`,
    );
  });

  it('the unread badge reads the server meta.unread (sibling-level meta)', async () => {
    renderPage();

    // meta.unread = 1 → the singular arUnit form.
    expect(await screen.findByText('إشعار غير مقروء')).toBeInTheDocument();
  });

  it('«عرض المزيد» follows totalPages and appends page 2 rows', async () => {
    renderPage();

    expect(await screen.findByText('محاضرة غداً في القاعة B2')).toBeInTheDocument();

    const more = screen.getByRole('button', { name: 'عرض المزيد' });
    fireEvent.click(more);

    await waitFor(() => {
      expect(mocks.get).toHaveBeenCalledWith(
        `/notifications?page=2&limit=${NOTIFICATIONS_FEED_LIMIT}`,
      );
    });
    expect(await screen.findByText('نتيجة فحص الانتحال جاهزة')).toBeInTheDocument();

    // Page 2 was the last (totalPages=2) → both the load-more affordance
    // AND the disclosure line honestly disappear (the r157 contract:
    // no dead button, no stale «آخر N من M» once everything is loaded).
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'عرض المزيد' })).toBeNull();
    });
    expect(screen.queryByRole('note')).toBeNull();
  });
});

/* ── إعلانات الجامعة — the mailbox's second feed (student-experience pass) ──
 * The section rides the REAL GET /announcements/feed envelope (the
 * transport-level mock above answers it with social.routes.ts's wire
 * shape), so this pin holds the whole contract the community page's
 * tab never needed: rows render from the wire, the pinned state wears
 * the ONE signal tone, and the audience word + relative time ride the
 * sub line. */
describe('AlertsPage — إعلانات الجامعة section (real /announcements/feed envelope)', () => {
  /* own cleanup — this suite's teardown lives inside the sibling
     describe, so without it the previous tests' DOM + mock state leak
     into these renders (the queries never fire). */
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  beforeEach(() => {
    mocks.get.mockImplementation((url: string) => {
      if (String(url).includes('/announcements/feed')) {
        return Promise.resolve(announcementsEnvelope([
          annFixture(),
          annFixture({
            id: 'ann_env_2',
            scope: 'FACULTY',
            scopeId: 'fcl_1',
            title: 'ورشة عمل: مراجعة ما قبل الاختبارات',
            body: 'قاعة الندوات، الأسبوع القادم.',
            pinned: false,
            publishedAt: new Date(Date.now() - 86_400_000).toISOString(),
            author: { firstName: 'مروة', lastName: 'البراني', avatarColor: null, avatarInitials: null, role: 'ADMIN' },
          }),
        ]));
      }
      return Promise.resolve(
        envelopePage([], { page: 1, limit: NOTIFICATIONS_FEED_LIMIT, total: 0, totalPages: 1, unread: 0 }),
      );
    });
  });

  it('renders the announcements rows with the pinned flag, scope word and author line', async () => {
    renderPage();
    /* waitFor with a real polling interval (the suite's queries settle
       outside act's flush — findByText's 1s poller raced the commit). */
    await waitFor(() => {
      expect(screen.queryByText('انطلاق نظام تشغيل الجامعة')).not.toBeNull();
    }, { timeout: 3000 });

    expect(screen.getByRole('heading', { name: 'إعلانات الجامعة' })).toBeInTheDocument();
    expect(screen.getByText('انطلاق نظام تشغيل الجامعة')).toBeInTheDocument();
    expect(screen.getByText('ورشة عمل: مراجعة ما قبل الاختبارات')).toBeInTheDocument();
    expect(screen.getByText('مُثبّت')).toBeInTheDocument();
    const firstRow = screen.getByText('انطلاق نظام تشغيل الجامعة').closest('.list-row') as HTMLElement;
    expect(firstRow).toHaveTextContent('سالم القرضابي');
    expect(firstRow).toHaveTextContent('الجامعة');
    const secondRow = screen.getByText('ورشة عمل: مراجعة ما قبل الاختبارات').closest('.list-row') as HTMLElement;
    expect(secondRow).toHaveTextContent('الكليّة');
    // the pinned flag rides ONLY the pinned row (the ONE signal tone)
    expect(secondRow.querySelector('[data-tone="signal"]')).toBeNull();
  });
});

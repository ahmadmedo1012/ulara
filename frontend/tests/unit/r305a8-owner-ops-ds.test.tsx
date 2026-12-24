/**
 * r305-A8 — owner operations pages ride the «the reference» scoped sheet
 * (frontend/src/styles/r305-admin-owner.css).
 *
 * The sheet's SCOPING CONTRACT: every rule lives under the `.r305ao`
 * page-root marker (portals under `body:has(.r305ao)`), so a page the
 * marker never reaches renders with NO the reference grammar at all. These
 * pins guard the wiring for the owner-ops family (agent 2-d's nine
 * pages — this file covers the five the mission names + the free
 * Content surface):
 *
 *   1. MARKER: the page ROOT carries `r305ao` in every state the
 *      harness can realistically render — pending (held payload),
 *      error (failing endpoint), and settled. The sheet's restyled
 *      families (stat strips, tables, alert cards, live band, error
 *      entries, timeline skeletons) only apply under the marker, so a
 *      lost marker = a lost grammar, silently.
 *   2. DANGER HIERARCHY (the user/role/permission mandate): the
 *      directory's status verb renders `.r305ao-btn-danger` in the
 *      DESTRUCTIVE direction only — suspending an active account is
 *      the high-impact flow; reactivating a suspended one stays a
 *      quiet outline verb. The ConfirmDialog verb logic is NOT
 *      re-pinned here (OwnerUsersPage-confirm-verbs owns it byte for
 *      byte); this file only pins the visual separation.
 *   3. TRUTHFULNESS survives the reskin: the AI provider badge still
 *      names the REAL model when one answers, says «محليّ» when the
 *      local composer does, and renders NO badge on a failed probe
 *      (the r164-i honest-surface contract, re-asserted on top of the
 *      new marker — reusing r164-i's fixture shapes).
 *
 * Harness: the r164-i / r165g pattern — lib/api mocked at the module
 * boundary (BODIES = full axios bodies; unwrap'd hooks read
 * res.data.data, the alerts feed reads res.data), FAILING set for
 * forced failures, a real QueryClient (retry: false), MemoryRouter,
 * react-chartjs-2 stubbed (jsdom has no canvas).
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { OwnerUsersPage } from '../../src/pages/owner/OwnerUsersPage';
import { OwnerSystemPage } from '../../src/pages/owner/OwnerSystemPage';
import { OwnerAiPage } from '../../src/pages/owner/OwnerAiPage';
import { OwnerAlertsPage } from '../../src/pages/owner/OwnerAlertsPage';
import { OwnerRealtimePage } from '../../src/pages/owner/OwnerRealtimePage';
import { OwnerContentPage } from '../../src/pages/owner/OwnerContentPage';

const { BODIES, FAILING } = vi.hoisted(() => ({
  // url → the RESPONSE BODY (what axios puts in res.data).
  BODIES: {} as Record<string, unknown>,
  FAILING: new Set<string>(),
}));

vi.mock('react-chartjs-2', () => ({
  Bar: () => <div data-testid="chart-bar" />,
  Line: () => <div data-testid="chart-line" />,
  Doughnut: () => <div data-testid="chart-doughnut" />,
}));

vi.mock('../../src/lib/api', () => ({
  api: {
    get: (url: string) => {
      if (FAILING.has(url)) return Promise.reject(new Error(`forced failure for ${url}`));
      const body = BODIES[url];
      if (body === undefined) return Promise.reject(new Error(`unexpected GET ${url}`));
      // A PROMISE body stays pending (the held-payload branch): flatten
      // through .then so the query neither resolves nor rejects until
      // the payload does — wrapping it in Promise.resolve would read
      // `.data` off the thenable and hand the query `undefined`.
      return Promise.resolve().then(() => body).then((b) => ({ data: b }));
    },
    post: (url: string) => {
      if (FAILING.has(url)) return Promise.reject(new Error(`forced failure for ${url}`));
      const body = BODIES[url];
      if (body === undefined) return Promise.reject(new Error(`unexpected POST ${url}`));
      return Promise.resolve().then(() => body).then((b) => ({ data: b }));
    },
  },
  unwrap: (p: Promise<{ data: { data: unknown } }>) => p.then((r) => r.data.data),
}));

/* ── Shared fixtures (r164-i / r165g shapes) ─────────────────── */

const SYSTEM_BASE = {
  // r342 t13: the `sync` block is gone — GET /owner/system no longer
  // ships it (the zu-sync system was dropped upstream).
  alerts: { open: [], openCount: 0, criticalCount: 0 },
  activity: { recentEventsLast7Days: 0 },
  storage: { driver: 's3', persistent: true, reachable: true, checkedAt: '2026-01-01T00:00:00.000Z' },
};

const FLAGS_TWO = [
  {
    id: 'f1', slug: 'live-broadcast', name: 'البثّ المباشر',
    description: 'تمكين البثّ المباشر للمحاضرات', enabled: true,
    category: 'features', updatedAt: '2026-01-01T00:00:00.000Z', updatedBy: null,
  },
  {
    id: 'f2', slug: 'practice-labs', name: 'المعامل الافتراضيّة',
    description: null, enabled: false,
    category: 'features', updatedAt: '2026-01-02T00:00:00.000Z', updatedBy: null,
  },
];

const SETTINGS_ONE = [
  {
    id: 's1', key: 'semester.label', value: 'الفصل الخريفيّ 2026',
    category: 'general', updatedAt: '2026-01-01T00:00:00.000Z', updatedBy: null,
  },
];

const AI_METRICS_EMPTY = {
  totalRequests: 0, totalTokens: 0, successRate: 0, avgLatencyMs: 0,
  byFeature: [], trend: [],
};

/* r431 slice 18: fixtures now carry the REAL backend payload shape —
 * title IS the machine code (operational-alerts.ts:70 title=code;
 * errorHandler.ts:93/:125) with the writers' fixed English messages.
 * The Arabic sentences these rows used to carry never exist in prod. */
const ALERTS_TWO_ROWS = [
  {
    id: 'a1', severity: 'critical', category: 'db',
    title: 'DB_TIMEOUT', message: 'Database operation timed out — pool saturated or database slow',
    metadata: null, resolvedAt: null, resolvedBy: null,
    createdAt: '2026-09-26T08:00:00.000Z',
  },
  {
    id: 'a2', severity: 'warning', category: 'http',
    title: 'HTTP_500', message: 'Unhandled server error — check backend logs for the stack trace',
    metadata: null, resolvedAt: null, resolvedBy: null,
    createdAt: '2026-09-26T09:00:00.000Z',
  },
];

const REALTIME = {
  activeSessions: 1240,
  aiRequestsPerMin: 18,
  liveBroadcasts: 3,
  activeExams: 42,
};

/** The directory roster: one ACTIVE row (the destructive direction)
 *  and one SUSPENDED row (the restorative direction). */
const USERS_ROWS = [
  {
    id: 'u1', email: 'amina@zu.edu.ly', firstName: 'أمينة', lastName: 'المشرفة',
    role: 'ADMIN', avatarColor: null, avatarInitials: null,
    isActive: true, createdAt: '2026-01-05T00:00:00.000Z', memberships: [],
  },
  {
    id: 'u2', email: 'salem@zu.edu.ly', firstName: 'سالم', lastName: 'الفيتوري',
    role: 'TEACHER', avatarColor: null, avatarInitials: null,
    isActive: false, createdAt: '2026-01-06T00:00:00.000Z', memberships: [],
  },
];

function resetFixtures() {
  for (const k of Object.keys(BODIES)) delete BODIES[k];
  FAILING.clear();
  BODIES['/owner/system'] = { data: { ...SYSTEM_BASE } };
  BODIES['/owner/feature-flags'] = { data: FLAGS_TWO.map((f) => ({ ...f })) };
  BODIES['/owner/settings'] = { data: SETTINGS_ONE.map((s) => ({ ...s })) };
  BODIES['/owner/ai-metrics'] = { data: { ...AI_METRICS_EMPTY } };
  BODIES['/ai/config'] = { data: { provider: 'local', model: null } };
  // The alerts PAGE reads res.data (the whole feed body incl. meta).
  BODIES['/owner/alerts'] = { data: ALERTS_TWO_ROWS.map((a) => ({ ...a })), meta: { total: 2, critical: 1, warning: 1 } };
  BODIES['/owner/realtime'] = { data: { ...REALTIME } };
  BODIES['/owner/stats'] = {
    data: {
      totalUsers: 2, students: 0, teachers: 1, admins: 1, quality: 0, owners: 0,
      totalCourses: 0, totalOfferings: 0, totalEnrollments: 0, recentAuditLogs: 0,
    },
  };
  // The users directory reads res.data directly (paginated envelope).
  BODIES['/owner/users'] = {
    data: USERS_ROWS.map((u) => ({ ...u })),
    meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
  };
}

function renderPage(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The page ROOT is the harness container's first element — the marker
 *  must sit ON it (the sheet keys every rule off it). */
function rootHasMarker(container: HTMLElement): boolean {
  const root = container.firstElementChild;
  return root != null && root.classList.contains('r305ao');
}

beforeEach(() => {
  resetFixtures();
});

afterEach(() => {
  cleanup();
});

/* ════════════════════════════════════════════════════════════════
   1. Marker on the page root — every realistically renderable state
   ════════════════════════════════════════════════════════════════ */

describe('r305-A8 — the .r305ao marker rides the owner-ops page roots', () => {
  it('OwnerUsersPage: settled, pending and error states all keep the root marker', async () => {
    const { container } = renderPage(<OwnerUsersPage />);
    await screen.findByText('أمينة المشرفة'); // settled
    expect(rootHasMarker(container)).toBe(true);

    cleanup();
    // Pending: the directory query never settles → the skeleton branch.
    BODIES['/owner/users'] = new Promise(() => {});
    const pending = renderPage(<OwnerUsersPage />);
    await screen.findByText('إدارة المستخدمين'); // the h1 (PageFrame header) is up
    expect(rootHasMarker(pending.container)).toBe(true);

    cleanup();
    // Error: the honest ErrorState branch — never a fake empty state.
    FAILING.add('/owner/users');
    const failed = renderPage(<OwnerUsersPage />);
    await screen.findByText('تعذَّر تحميل هذا القسم');
    expect(rootHasMarker(failed.container)).toBe(true);
  });

  it('OwnerSystemPage: settled, pending and error states all keep the root marker', async () => {
    const { container } = renderPage(<OwnerSystemPage />);
    await screen.findByText('البثّ المباشر'); // settled flags
    expect(rootHasMarker(container)).toBe(true);

    cleanup();
    BODIES['/owner/system'] = new Promise(() => {});
    const pending = renderPage(<OwnerSystemPage />);
    await screen.findByText('النظام والتشغيل');
    expect(rootHasMarker(pending.container)).toBe(true);

    cleanup();
    FAILING.add('/owner/system');
    const failed = renderPage(<OwnerSystemPage />);
    await screen.findByText('البثّ المباشر'); // flags card still resolves
    // The failing /owner/system feed degrades INSIDE its cards — the
    // root marker covers the honest error entries.
    expect(rootHasMarker(failed.container)).toBe(true);
    expect(screen.getAllByText(/تعذّر/).length).toBeGreaterThan(0);
  });

  it('OwnerAiPage: settled and error states keep the root marker', async () => {
    const { container } = renderPage(<OwnerAiPage />);
    await screen.findByRole('heading', { level: 1, name: 'مركز الذكاء الاصطناعيّ' });
    expect(rootHasMarker(container)).toBe(true);

    cleanup();
    FAILING.add('/owner/ai-metrics');
    const failed = renderPage(<OwnerAiPage />);
    await screen.findByText('تعذَّر تحميل هذا القسم');
    expect(rootHasMarker(failed.container)).toBe(true);
  });

  it('OwnerAlertsPage: settled and error states keep the root marker', async () => {
    const { container } = renderPage(<OwnerAlertsPage />);
    await screen.findByText('مهلة قاعدة البيانات'); // severity card settled (r431 slice 18 Arabic title)
    expect(rootHasMarker(container)).toBe(true);

    cleanup();
    FAILING.add('/owner/alerts');
    const failed = renderPage(<OwnerAlertsPage />);
    await screen.findByText('تعذَّر تحميل هذا القسم');
    expect(rootHasMarker(failed.container)).toBe(true);
  });

  it('OwnerRealtimePage: settled, pending and initial-load-error states keep the root marker', async () => {
    const { container } = renderPage(<OwnerRealtimePage />);
    await screen.findByRole('heading', { level: 1, name: 'المراقبة الحيّة' }); // live band root up
    expect(rootHasMarker(container)).toBe(true);
    await screen.findByText('جلسات مجدولة أو مباشرة'); // live band settled

    cleanup();
    // Pending: the strip-skeleton branch (the shape-matched mirror).
    BODIES['/owner/realtime'] = new Promise(() => {});
    const pending = renderPage(<OwnerRealtimePage />);
    await screen.findByRole('heading', { level: 1, name: 'المراقبة الحيّة' });
    expect(rootHasMarker(pending.container)).toBe(true);
    expect(document.querySelector('.stat-strip[aria-busy="true"]')).not.toBeNull();

    cleanup();
    // Initial-load failure (no data ever landed): the full-clear branch.
    FAILING.add('/owner/realtime');
    const failed = renderPage(<OwnerRealtimePage />);
    await screen.findByText('تعذَّر تحميل هذا القسم');
    expect(rootHasMarker(failed.container)).toBe(true);
  });

  it('OwnerContentPage: the static surface keeps the root marker', () => {
    const { container } = renderPage(<OwnerContentPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'المحتوى والعلامة التجاريّة' })).toBeInTheDocument();
    expect(rootHasMarker(container)).toBe(true);
  });
});

/* ════════════════════════════════════════════════════════════════
   2. Danger hierarchy on the users directory (the audit mandate)
   ════════════════════════════════════════════════════════════════ */

describe('r305-A8 — the users directory separates high-impact verbs (visual only)', () => {
  /** r252: the row's actions live behind the inline expansion. */
  async function expandRow(name: string) {
    fireEvent.click(await screen.findByRole('button', { name: `إجراءات ${name}` }));
  }

  it('the SUSPENSION verb (active account → disable) renders .r305ao-btn-danger', async () => {
    const { container } = renderPage(<OwnerUsersPage />);
    await screen.findByText('أمينة المشرفة');
    expect(rootHasMarker(container)).toBe(true);
    await expandRow('أمينة المشرفة');
    const disable = screen.getByRole('button', { name: 'تعطيل' });
    expect(disable).toBeInTheDocument();
    expect(disable.className).toContain('r305ao-btn-danger');
  });

  it('the REACTIVATION verb (suspended account → enable) stays a quiet outline verb', async () => {
    renderPage(<OwnerUsersPage />);
    await screen.findByText('سالم الفيتوري');
    await expandRow('سالم الفيتوري');
    const enable = screen.getByRole('button', { name: 'تفعيل' });
    expect(enable).toBeInTheDocument();
    // Direction matters: restoring access is NOT the destructive flow —
    // no danger fill, no drama.
    expect(enable.className).not.toContain('r305ao-btn-danger');
  });
});

/* ════════════════════════════════════════════════════════════════
   3. Truthfulness survives the reskin — AI provider state (r164-i)
   ════════════════════════════════════════════════════════════════ */

describe('r305-A8 — OwnerAiPage still renders the REAL provider state', () => {
  it('a real external LLM names its model string — never a generic label', async () => {
    BODIES['/ai/config'] = { data: { provider: 'openai', model: 'llama-3.1-8b-instruct' } };
    renderPage(<OwnerAiPage />);
    expect(await screen.findByText('llama-3.1-8b-instruct')).toBeInTheDocument();
    expect(screen.queryByText('محليّ')).toBeNull();
  });

  it('the local composer says «محليّ» — never an LLM name', async () => {
    renderPage(<OwnerAiPage />); // default fixture: provider 'local', model null
    expect(await screen.findByText('محليّ')).toBeInTheDocument();
    expect(screen.queryByText(/llama/i)).toBeNull();
  });

  it('a failed config probe renders NO badge (fail-soft) while the metrics still render', async () => {
    FAILING.add('/ai/config');
    renderPage(<OwnerAiPage />);
    expect(await screen.findByText('إجمالي الطلبات')).toBeInTheDocument();
    expect(screen.queryByText('محليّ')).toBeNull();
    expect(screen.queryByText(/llama/i)).toBeNull();
  });
});

/* ════════════════════════════════════════════════════════════════
   4. r431 slice 6 (inventory #5) — the last-failure kind speaks
   Arabic; the token total rides house number formatting.
   Backend kinds are AiFailureKind (backend/src/lib/ai.ts) as parsed
   by GET /ai/status (ai.routes.ts): timeout / rate_limited /
   provider_rejected / provider_error / transport / invalid_response.
   The raw [a-z_]+ kind is diagnostic data — it must never appear in
   the visible copy, exactly like the ERR_* codes slice 1 removed
   from ErrorState. Tokens: formatNum at the M scale (the
   AppDownloadPage formatApkSize mirror) — grouping on, ≤1 decimal,
   no forced trailing zero; the magnitude never changes.
   ════════════════════════════════════════════════════════════════ */

describe('r431 slice 6 — OwnerAiPage failure kind + token formatting', () => {
  const statusWithKind = (kind: string) => ({
    data: {
      provider: 'openai',
      model: 'm',
      keyPresent: true,
      lastError: { kind, at: '2026-12-15T00:00:00.000Z' },
      todayTokens: 0,
      local: false,
    },
  });

  it('every known backend kind renders its Arabic label — the raw kind never appears in visible text', async () => {
    const cases: Array<[string, string]> = [
      ['timeout', 'انتهاء مهلة النموذج'],
      ['rate_limited', 'تجاوز حدّ الاستخدام'],
      ['provider_rejected', 'رفض المزوّد الطلب'],
      ['provider_error', 'خطأ من جانب المزوّد'],
      ['transport', 'تعذّر الوصول إلى المزوّد'],
      ['invalid_response', 'ردّ غير صالح من النموذج'],
    ];
    for (const [kind, label] of cases) {
      BODIES['/ai/status'] = statusWithKind(kind);
      const { container } = renderPage(<OwnerAiPage />);
      expect(await screen.findByText(label), `kind ${kind}`).toBeInTheDocument();
      expect(container.textContent).not.toContain(kind);
      cleanup();
    }
  });

  it('an unknown/future kind renders the generic Arabic failure — raw kind absent, no invented specifics', async () => {
    BODIES['/ai/status'] = statusWithKind('mystery_kind');
    const { container } = renderPage(<OwnerAiPage />);
    expect(await screen.findByText('فشل غير مصنّف')).toBeInTheDocument();
    expect(container.textContent).not.toContain('mystery_kind');
  });

  it('tokens ≥1M ride the house formatter with grouping — 1,234,500,000 → «1,234.5M», never the raw toFixed spelling', async () => {
    BODIES['/owner/ai-metrics'] = { data: { ...AI_METRICS_EMPTY, totalTokens: 1_234_500_000 } };
    const { container } = renderPage(<OwnerAiPage />);
    expect(await screen.findByText('1,234.5M')).toBeInTheDocument();
    expect(container.textContent).not.toContain('1234.5M');
  });

  it('a whole-million token total drops the forced trailing zero — 1,000,000 → «1M», never «1.0M»', async () => {
    BODIES['/owner/ai-metrics'] = { data: { ...AI_METRICS_EMPTY, totalTokens: 1_000_000 } };
    const { container } = renderPage(<OwnerAiPage />);
    expect(await screen.findByText('1M')).toBeInTheDocument();
    expect(container.textContent).not.toContain('1.0M');
  });
});

/* ════════════════════════════════════════════════════════════════
   5. r431 slice 18 (inventory-2 #4, frontend half) — operational
   alert titles/messages speak Arabic. Payload verdict: rows carry
   NO separate code/status field — raiseOperationalAlert writes
   title=code (operational-alerts.ts:70); GET /owner/system selects
   title+message, GET /owner/alerts returns the full row. The title
   IS the code field, so lib/ownerLabels maps it (and keys the fixed
   English DB_TIMEOUT/HTTP_500 messages off it). APP_* messages are
   Arabic free-text at HEAD and pass through verbatim. Raw codes
   ride data-support-code on the title seat, never visible copy.
   The system page's metadata JSON seat stays untouched (lead call).
   ════════════════════════════════════════════════════════════════ */

describe('r431 slice 18 — OwnerAlertsPage alert codes speak Arabic', () => {
  it('known codes render Arabic titles + Arabic messages — raw codes and English only off visible copy (attribute carries them)', async () => {
    const { container } = renderPage(<OwnerAlertsPage />);
    expect(await screen.findByText('مهلة قاعدة البيانات')).toBeInTheDocument();
    expect(screen.getByText('خطأ غير معالَج في الخادم')).toBeInTheDocument();
    // The fixed English writer messages become Arabic equivalents.
    expect(screen.getByText('انتهت مهلة عملية قاعدة البيانات — قاعدة البيانات بطيئة أو تجمّع الاتصالات مُشبَع')).toBeInTheDocument();
    expect(screen.getByText('خطأ غير متوقّع في الخادم — تفاصيله في سجلّات الخادم')).toBeInTheDocument();
    // Raw machine codes never appear as visible copy…
    expect(container.textContent).not.toContain('DB_TIMEOUT');
    expect(container.textContent).not.toContain('HTTP_500');
    expect(container.textContent).not.toContain('Database operation timed out');
    expect(container.textContent).not.toContain('Unhandled server error');
    // …they ride data-support-code on the title seats instead.
    expect(document.querySelector('[data-support-code="DB_TIMEOUT"]')?.textContent).toBe('مهلة قاعدة البيانات');
    expect(document.querySelector('[data-support-code="HTTP_500"]')?.textContent).toBe('خطأ غير معالَج في الخادم');
    // The DB_TIMEOUT badge speaks Arabic too (category 'db', slice 18).
    expect(screen.queryByText('db')).toBeNull();
  });

  it('an unknown/future code renders the generic Arabic title — raw code only in the attribute, writer message preserved', async () => {
    BODIES['/owner/alerts'] = {
      data: [{
        id: 'a-future', severity: 'warning', category: 'sync',
        title: 'SOME_FUTURE_CODE', message: 'تفاصيل تشخيصية من الكاتب.',
        metadata: null, resolvedAt: null, resolvedBy: null,
        createdAt: '2026-09-26T10:00:00.000Z',
      }],
      meta: { total: 1, critical: 0, warning: 1 },
    };
    const { container } = renderPage(<OwnerAlertsPage />);
    expect(await screen.findByText('تنبيه تشغيلي')).toBeInTheDocument();
    expect(screen.getByText('تفاصيل تشخيصية من الكاتب.')).toBeInTheDocument();
    expect(container.textContent).not.toContain('SOME_FUTURE_CODE');
    expect(document.querySelector('[data-support-code="SOME_FUTURE_CODE"]')?.textContent).toBe('تنبيه تشغيلي');
  });

  it('APP_INTERNAL maps its title and keeps the Arabic free-text message verbatim (payload-shape verdict)', async () => {
    BODIES['/owner/alerts'] = {
      data: [{
        id: 'a-app', severity: 'error', category: 'app',
        title: 'APP_INTERNAL', message: 'تعذّر حفظ الملف — حاول مرة أخرى',
        metadata: null, resolvedAt: null, resolvedBy: null,
        createdAt: '2026-09-26T11:00:00.000Z',
      }],
      meta: { total: 1, critical: 1, warning: 0 },
    };
    const { container } = renderPage(<OwnerAlertsPage />);
    expect(await screen.findByText('خطأ داخلي في التطبيق')).toBeInTheDocument();
    expect(screen.getByText('تعذّر حفظ الملف — حاول مرة أخرى')).toBeInTheDocument();
    expect(container.textContent).not.toContain('APP_INTERNAL');
    expect(document.querySelector('[data-support-code="APP_INTERNAL"]')?.textContent).toBe('خطأ داخلي في التطبيق');
  });
});

describe('OwnerSystemPage — Arabic alert rows and intentional evidence disclosure', () => {
  it('keeps raw diagnostics off the default view and preserves both alerts exactly on reveal', async () => {
    BODIES['/owner/system'] = {
      data: {
        ...SYSTEM_BASE,
        alerts: {
          open: [
            {
              id: 's1', severity: 'warning', category: 'db',
              title: 'DB_TIMEOUT', message: 'Database operation timed out — pool saturated or database slow',
              metadata: null, createdAt: '2026-09-26T08:00:00.000Z',
            },
            {
              id: 's2', severity: 'error', category: 'sync',
              title: 'SYNC_FUTURE_DRIFT', message: 'تفاصيل المزامنة من الكاتب.',
              metadata: { probe: 'x1' }, createdAt: '2026-09-26T09:00:00.000Z',
            },
          ],
          openCount: 2, criticalCount: 1,
        },
      },
    };
    const { container } = renderPage(<OwnerSystemPage />);
    expect(await screen.findByText(/مهلة قاعدة البيانات/)).toBeInTheDocument();
    expect(screen.getByText(/تنبيه تشغيلي/)).toBeInTheDocument();
    expect(container.textContent).not.toContain('DB_TIMEOUT');
    expect(container.textContent).not.toContain('SYNC_FUTURE_DRIFT');
    expect(document.querySelector('[data-support-code="DB_TIMEOUT"]')?.textContent).toContain('مهلة قاعدة البيانات');
    expect(document.querySelector('[data-support-code="SYNC_FUTURE_DRIFT"]')?.textContent).toContain('تنبيه تشغيلي');

    const english = 'Database operation timed out — pool saturated or database slow';
    const arabic = 'انتهت مهلة عملية قاعدة البيانات — قاعدة البيانات بطيئة أو تجمّع الاتصالات مُشبَع';
    const originalName = 'رسالة التنبيه الأصلية';
    const evidenceName = 'السجلّ الأصلي للتنبيه';
    const databaseButton = screen.getByRole('button', { name: /مهلة قاعدة البيانات/ });
    const syncButton = screen.getByRole('button', { name: /تنبيه تشغيلي/ });
    expect(databaseButton).toHaveAttribute('aria-expanded', 'false');
    expect(syncButton).toHaveAttribute('aria-expanded', 'false');
    expect(container.textContent).not.toContain(english);
    expect(container.textContent).not.toContain('"probe": "x1"');
    expect(screen.queryByRole('region', { name: originalName })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: evidenceName })).not.toBeInTheDocument();

    fireEvent.click(databaseButton);
    expect(databaseButton).toHaveAttribute('aria-expanded', 'true');
    const summary = await screen.findByText(arabic);
    const original = screen.getByRole('region', { name: originalName });
    const evidence = screen.getByRole('region', { name: evidenceName });
    expect(summary).not.toBe(original);
    expect(original).not.toContainElement(summary);
    expect(original.textContent).toBe(english);
    expect(original.children).toHaveLength(0);
    expect(JSON.parse(evidence.textContent!)).toEqual({
      title: 'DB_TIMEOUT', severity: 'warning', category: 'db', createdAt: '2026-09-26T08:00:00.000Z', metadata: null,
    });

    fireEvent.click(syncButton);
    expect(syncButton).toHaveAttribute('aria-expanded', 'true');
    expect(databaseButton).toHaveAttribute('aria-expanded', 'false');
    expect(container.textContent).not.toContain(english);
    expect(screen.queryByText(arabic)).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: originalName }).textContent).toBe('تفاصيل المزامنة من الكاتب.');
    const syncEvidence = screen.getByRole('region', { name: evidenceName });
    expect(JSON.parse(syncEvidence.textContent!)).toEqual({
      title: 'SYNC_FUTURE_DRIFT', severity: 'error', category: 'sync', createdAt: '2026-09-26T09:00:00.000Z', metadata: { probe: 'x1' },
    });
    fireEvent.click(syncButton);
    expect(syncButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('region', { name: evidenceName })).not.toBeInTheDocument();
    expect(container.textContent).not.toContain('"probe": "x1"');
  });
});

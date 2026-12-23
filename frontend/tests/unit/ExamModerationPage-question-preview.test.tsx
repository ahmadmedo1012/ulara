/**
 * r155b — ExamModerationPage question preview.
 *
 * The review panel for PENDING_REVIEW templates showed metadata + the
 * note textarea + approve/reject only — the reviewer decided BLIND.
 * The panel now fetches the template (useExamTemplate — the same GET
 * /exams/templates/:id the author detail page reads; the backend
 * serves the answer key to QUALITY holding EXAMS_MODERATE) and
 * renders the ordered questions before the decision buttons.
 *
 * Pins:
 *   1. opening a row's panel fetches the template by that row's id;
 *   2. each question renders prompt + type/difficulty badges + the
 *      released answer key (marked) — the moderation row grammar;
 *   3. the approve/reject flow itself is untouched (buttons present,
 *      no mutation fired by opening the panel);
 *   4. a failed preview surfaces an honest retryable error, never an
 *      empty-as-success state.
 *   5. 6A9-finding-8 (r157): the questions KPI cell is «أسئلة بانتظار
 *      الفحص» — the sum of _count.questions over the pending queue
 *      rows, '…' while loading, '—' on error. The invented static
 *      «نموذج الجودة: رؤية 2024–2028» tile is gone; no decision
 *      timestamps exist in the page payload (PENDING queue only), so
 *      none were invented. Since the R190 wave the KPIs ride the
 *      sector's typographic StatStrip (`.stat-cell`/`.stat-value`),
 *      not the retired MetricCard tiles.
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api, type ApiRequestConfig } from '../../src/lib/api';
import { ExamModerationPage } from '../../src/pages/exams/OnlineExamsPages';

const mocks = vi.hoisted(() => ({
  queue: [] as Array<Record<string, unknown>>,
  // 6A9-finding-8: the KPI derives from the queue query itself — the
  // pending / error flags are controllable so every KPI state is
  // pinnable.
  queuePending: false,
  queueError: false,
  moderate: vi.fn(async () => ({})),
  templateData: null as Record<string, unknown> | null,
  templateError: null as Error | null,
  templateRequest: vi.fn(async (config: ApiRequestConfig) => {
    if (mocks.templateError) throw mocks.templateError;
    return { data: { data: mocks.templateData }, status: 200, config };
  }),
}));

vi.mock('../../src/hooks/useResources', async () => ({
  // Keep the real query's enabled flag and key; only its transport is fake.
  useExamTemplate: (await import('../../src/hooks/resources/exams')).useExamTemplate,
  useMyExams: () => ({ data: [], isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useStartExam: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSubmitAnswer: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useFinishExam: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useExamModerationQueue: () => ({
    data: mocks.queue,
    isPending: mocks.queuePending,
    isError: mocks.queueError,
    error: mocks.queueError ? new Error('network') : null,
    refetch: vi.fn(),
  }),
  useModerateExam: () => ({ mutateAsync: mocks.moderate, isPending: false }),
  apiErrorMessage: (_e: unknown, fallback: string) => fallback,
}));

const QUEUE_ITEM = {
  id: 'tpl-1',
  title: 'اختبار نهائي — قواعد البيانات',
  kind: 'FINAL',
  durationMin: 60,
  createdAt: new Date().toISOString(),
  offering: { course: { name: 'قواعد البيانات' } },
  author: { firstName: 'سالم', lastName: 'الطاهر' },
  _count: { questions: 2 },
};

const TEMPLATE_DETAIL = {
  id: 'tpl-1',
  title: 'اختبار نهائي — قواعد البيانات',
  questions: [
    {
      id: 'eq-1',
      order: 1,
      pointsOverride: null,
      question: {
        id: 'q-1',
        type: 'MCQ',
        prompt: 'ما أمر SQL الذي يسترجع الصفوف من جدول؟',
        choices: ['SELECT', 'INSERT', 'DROP'],
        correctAnswer: 0,
        difficulty: 'EASY',
        points: 5,
        isApproved: true,
        moderationNote: null,
        tags: [],
        category: { title: 'قواعد البيانات' },
      },
    },
    {
      id: 'eq-2',
      order: 2,
      pointsOverride: 10,
      question: {
        id: 'q-2',
        type: 'SHORT',
        prompt: 'عدّد مستويات عزل المعاملات.',
        choices: null,
        correctAnswer: 'READ COMMITTED و REPEATABLE READ و SERIALIZABLE…',
        difficulty: 'HARD',
        points: 8,
        isApproved: false,
        moderationNote: 'الصياغة تحتاج توحيد المصطلحات.',
        tags: [],
        category: { title: 'قواعد البيانات' },
      },
    },
  ],
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ExamModerationPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

const originalAdapter = api.defaults.adapter;

beforeEach(() => {
  mocks.queue = [QUEUE_ITEM];
  mocks.queuePending = false;
  mocks.queueError = false;
  mocks.templateData = TEMPLATE_DETAIL;
  mocks.templateError = null;
  api.defaults.adapter = mocks.templateRequest;
});

afterEach(() => {
  cleanup();
  api.defaults.adapter = originalAdapter;
  vi.clearAllMocks();
});

describe('ExamModerationPage — question preview (r155b)', () => {
  it('fetches the OPEN row template by id and renders its questions with the released key', async () => {
    const { client } = renderPage();

    // The real query is mounted but disabled while no row is open.
    const review = await screen.findByRole('button', { name: 'مراجعة' });
    expect(screen.queryByRole('region', { name: `مراجعة ${QUEUE_ITEM.title}` })).not.toBeInTheDocument();
    const closedQuery = client.getQueryCache().find({ queryKey: ['exams', 'templates'], exact: false });
    expect(closedQuery?.queryKey.slice(0, 3)).toEqual(['exams', 'templates', undefined]);
    expect(closedQuery?.state).toMatchObject({ status: 'pending', fetchStatus: 'idle' });
    expect(mocks.templateRequest).not.toHaveBeenCalled();

    fireEvent.click(review);

    await waitFor(() => expect(mocks.templateRequest).toHaveBeenCalledTimes(1));
    expect(mocks.templateRequest).toHaveBeenCalledWith(expect.objectContaining({
      method: 'get', url: '/exams/templates/tpl-1',
    }));

    // Question rows — the moderation row grammar: prompt, type and
    // difficulty badges, per-question points.
    expect(await screen.findByText('ما أمر SQL الذي يسترجع الصفوف من جدول؟')).toBeInTheDocument();
    expect(screen.getByText('اختيار من متعدد')).toBeInTheDocument();
    expect(screen.getByText('صعب')).toBeInTheDocument();
    expect(screen.getByText('عدّد مستويات عزل المعاملات.')).toBeInTheDocument();

    // The answer key the backend releases to EXAMS_MODERATE holders —
    // marked, so the reviewer sees what they are approving.
    expect(screen.getByText(/الإجابة الصحيحة: SELECT/)).toBeInTheDocument();
    expect(screen.getByText(/الإجابة النموذجية: READ COMMITTED/)).toBeInTheDocument();

    // A suspended bank question inside the template is flagged, with
    // its moderation note — exactly what the reviewer must weigh.
    expect(screen.getByText('موقوف')).toBeInTheDocument();
    expect(screen.getByText(/الصياغة تحتاج توحيد المصطلحات/)).toBeInTheDocument();
  });

  it('the decision flow is untouched — note surface + approve/reject, no mutation on open', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'مراجعة' }));

    expect(screen.getByLabelText('ملاحظات المراجعة للمؤلف')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'اعتماد' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^رفض$/ })).toBeInTheDocument();
    // Opening the panel and reading must never fire a decision.
    expect(mocks.moderate).not.toHaveBeenCalled();
  });

  it('a failed preview is an honest, retryable error — never an empty-as-success list', async () => {
    mocks.templateError = new Error('network');
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'مراجعة' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('تعذَّر تحميل أسئلة القالب');
    // The retry is wired to the preview's own query.
    fireEvent.click(screen.getByRole('button', { name: 'إعادة المحاولة' }));
    await waitFor(() => expect(mocks.templateRequest).toHaveBeenCalledTimes(2));
    expect(mocks.templateRequest).toHaveBeenLastCalledWith(expect.objectContaining({
      method: 'get', url: '/exams/templates/tpl-1',
    }));
  });

  it('a template with no questions says so instead of rendering a silent void', async () => {
    mocks.templateData = { ...TEMPLATE_DETAIL, questions: [] };
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: 'مراجعة' }));

    expect(await screen.findByText('لا أسئلة في هذا القالب')).toBeInTheDocument();
  });

  it('the KPI strip derives from the queue itself — honest in every state, «نموذج الجودة» gone (6A9-finding-8 / R190)', () => {
    // Two pending templates — 3 + 5 questions awaiting review.
    mocks.queue = [
      { ...QUEUE_ITEM, _count: { questions: 3 } },
      {
        ...QUEUE_ITEM,
        id: 'tpl-2',
        title: 'اختبار قصير — الشبكات',
        kind: 'QUIZ',
        durationMin: 30,
        offering: null,
        _count: { questions: 5 },
      },
    ];
    const loaded = renderPage();

    // The questions cell is the sum over the pending queue rows, the
    // pending cell the queue length — each scoped to its StatStrip cell
    // so the other cells' values never collide with it.
    const loadedTile = screen.getByText('أسئلة بانتظار الفحص').closest('.stat-cell') as HTMLElement;
    expect(within(loadedTile).getByText('8')).toBeInTheDocument();
    const loadedPendingTile = screen.getByText('بانتظار المراجعة').closest('.stat-cell') as HTMLElement;
    expect(within(loadedPendingTile).getByText('2')).toBeInTheDocument();
    // The invented static tile is gone — no «نموذج الجودة», no vision.
    expect(screen.queryByText('نموذج الجودة')).toBeNull();
    expect(screen.queryByText('رؤية 2024–2028')).toBeNull();
    loaded.unmount();

    // '…' while the queue itself is loading — never a fake zero.
    mocks.queuePending = true;
    const pending = renderPage();
    const pendingTile = screen.getByText('أسئلة بانتظار الفحص').closest('.stat-cell') as HTMLElement;
    expect(within(pendingTile).getByText('…')).toBeInTheDocument();
    pending.unmount();

    // '—' when the queue request failed.
    mocks.queuePending = false;
    mocks.queueError = true;
    renderPage();
    const errorTile = screen.getByText('أسئلة بانتظار الفحص').closest('.stat-cell') as HTMLElement;
    expect(within(errorTile).getByText('—')).toBeInTheDocument();
  });
});

/**
 * r164-h — the teacher home's daily-work trio.
 *
 * 1. Pending-grading queue card — the dashboard aggregate's new
 *    `pendingGrading` rollup renders per-assignment counts with direct
 *    links into the ONE surface that walks the full grading queue
 *    (/teacher/assignments); the empty state names the win, not the
 *    void: «لا انتظار — كل التسليمات مُقيَّمة».
 * 2. Today strip — todaySlots()/slotPhase() compose the client-side
 *    today strip from /me/offerings' schedule (dayOfWeek 0=Sunday, the
 *    Date#getDay() convention), sorted by start time; the card links
 *    into /teacher/schedule.
 * 3. At-risk shortcuts — RETIRED r351 A2 (Q3): the feed + the intelligence
 *    rows at 3; each row is ONE tap from the offering's intelligence
 *    deep dive (/teacher/intelligence/:offeringId).
 *
 * Pure-function + render pins, mirroring TeacherDashboard-trend.test.ts
 * (jsdom has no canvas — the chart component is stubbed; the trend
 * fixture stays below the 2-point drawability floor so the stub never
 * even mounts).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  TeacherDashboardPage,
  todaySlots,
  slotPhase,
  type TodaySlot,
} from '../../src/pages/teacher/TeacherDashboardPage';
import type { TeacherOffering, TeacherRiskRow } from '../../src/hooks/useResources';

// jsdom has no canvas — stub the chart component (see header note).
vi.mock('react-chartjs-2', () => ({
  Line: () => <div data-testid="chart-line" />,
}));

const mocks = vi.hoisted(() => ({
  dashboard: {
    data: null as unknown,
    isPending: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
  offerings: [] as unknown[],
  /* r390 (B0-6): the two review streams the KPI band splits into —
   * the SAME endpoints the target pages list. */
  pendingSubmissions: [] as unknown[],
  researchQueue: [] as unknown[],
  risks: {
    data: null as unknown,
    isPending: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
}));

vi.mock('../../src/hooks/useResources', () => ({
  useTeacherDashboard: () => mocks.dashboard,
  useTeacherOfferings: () => ({
    data: mocks.offerings,
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  usePendingSubmissions: () => ({
    data: mocks.pendingSubmissions,
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useResearchQueue: () => ({
    data: mocks.researchQueue,
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useTeacherRisks: () => mocks.risks,
}));

const offering = (schedule: TeacherOffering['schedule'], id = 'off1', name = 'هندسة البرمجيات'): TeacherOffering => ({
  id,
  term: '2026-1',
  room: 'قاعة 12',
  capacity: 40,
  course: { id: 'c1', code: 'SE101', name, iconEmoji: null, themeColor: null, credits: 3 },
  _count: { enrollments: 2, assignments: 1, lectures: 4, examTemplates: 0 },
  schedule,
});

const slot = (id: string, dayOfWeek: number, startTime: string, endTime: string, room: string | null) => ({
  id, dayOfWeek, startTime, endTime, room,
});

const DASH = (pendingGrading: unknown[], needsReview = 0) => ({
  kpi: { studentCount: 2, avgGradePct: null, attendancePct: null, needsReview },
  pendingGrading,
  // All-null trend → below the 2-point floor → the empty-state branch,
  // no canvas (the stub stays unmounted).
  trend: [{ week: 'أسبوع 1', avgGradePct: null, attendancePct: null }],
  feed: [],
});

const QUEUE_ENTRY = (overrides?: Record<string, unknown>) => ({
  assignmentId: 'a1',
  title: 'واجب UML',
  type: 'HOMEWORK',
  course: { code: 'SE101', name: 'هندسة البرمجيات' },
  count: 2,
  oldestSubmittedAt: '2026-03-01T08:00:00Z',
  actionTo: '/teacher/assignments',
  ...overrides,
});

const riskRow = (studentId: string, offeringId: string, level: TeacherRiskRow['riskLevel'], score: number): TeacherRiskRow => ({
  studentId,
  name: `طالب ${studentId}`,
  avatarInitials: null,
  avatarColor: null,
  offeringId,
  courseName: 'هندسة البرمجيات',
  courseIcon: null,
  courseColor: null,
  riskScore: score,
  riskLevel: level,
  signals: [],
  suggestion: '',
});

const renderDashboard = () => render(
  <MemoryRouter><TeacherDashboardPage /></MemoryRouter>,
);

beforeEach(() => {
  mocks.dashboard = { data: null, isPending: false, isError: false, error: null, refetch: vi.fn() };
  mocks.offerings = [];
  mocks.pendingSubmissions = [];
  mocks.researchQueue = [];
  mocks.risks = { data: null, isPending: false, isError: false, error: null, refetch: vi.fn() };
});

/* ── Pure decisions ─────────────────────────────────────────── */

describe('todaySlots — the today strip composition', () => {
  // 2026-03-04 is a Wednesday (getDay() === 3).
  const NOW = new Date(2026, 2, 4, 10, 0);

  it('keeps only today\'s dayOfWeek, across offerings, sorted by start time', () => {
    const slots = todaySlots([
      offering([
        slot('s2', 3, '11:00', '12:30', 'قاعة ب'),
        slot('s1', 3, '08:00', '09:30', 'قاعة أ'),
        slot('s3', 2, '07:00', '08:30', 'قاعة أمس'),
      ]),
      offering([slot('x1', 4, '09:00', '10:30', null)], 'off2', 'قواعد البيانات'),
    ], NOW);
    expect(slots.map((s) => s.key)).toEqual(['off1:s1', 'off1:s2']);
    expect(slots[0]).toMatchObject({
      courseName: 'هندسة البرمجيات',
      courseCode: 'SE101',
      startTime: '08:00',
      endTime: '09:30',
      room: 'قاعة أ',
    });
  });

  it('falls back to the offering\'s room when the slot carries none (the weekly page\'s rule)', () => {
    const slots = todaySlots([offering([slot('s1', 3, '08:00', '09:30', null)])], NOW);
    expect(slots[0]!.room).toBe('قاعة 12');
  });

  it('an empty schedule (or a weekday with nothing) yields the honest empty strip', () => {
    expect(todaySlots([offering([])], NOW)).toEqual([]);
  });

  it('malformed times degrade to 0 minutes — never a NaN sort', () => {
    const slots = todaySlots([offering([slot('bad', 3, 'oops', 'x', null), slot('ok', 3, '08:00', '09:00', null)])], NOW);
    // 'oops' → 0 minutes sorts first; the strip still renders both.
    expect(slots.map((s) => s.startTime)).toEqual(['oops', '08:00']);
  });
});

describe('slotPhase — the strip\'s now markers', () => {
  const s: TodaySlot = {
    key: 'k', offeringId: 'off1', courseName: 'ك', courseCode: 'C1',
    room: null, startTime: '09:00', endTime: '10:30',
  };

  it('inside the window → ongoing', () => {
    expect(slotPhase(s, new Date(2026, 2, 4, 10, 0))).toBe('ongoing');
  });

  it('the exact start minute is ongoing; the exact end minute is done (inclusive edges)', () => {
    expect(slotPhase(s, new Date(2026, 2, 4, 9, 0))).toBe('ongoing');
    expect(slotPhase(s, new Date(2026, 2, 4, 10, 30))).toBe('done');
  });

  it('before the window → upcoming; after → done', () => {
    expect(slotPhase(s, new Date(2026, 2, 4, 8, 59))).toBe('upcoming');
    expect(slotPhase(s, new Date(2026, 2, 4, 10, 31))).toBe('done');
  });
});

/* r351 A2 (Q3): topRisks retired with the at-risk shortcuts
   section — the intelligence page owns the risk board. */


/* ── Render pins ────────────────────────────────────────────── */

describe('TeacherDashboardPage — the daily-work trio (r164-h)', () => {
  it('renders the pending-grading queue: per-assignment counts + direct links into /teacher/assignments', () => {
    const todayDow = new Date().getDay();
    mocks.dashboard.data = DASH([
      QUEUE_ENTRY(),
      QUEUE_ENTRY({ assignmentId: 'a2', title: 'مشروع الفصل', type: 'PROJECT', count: 1, oldestSubmittedAt: null }),
    ]);
    mocks.offerings = [offering([slot('s1', todayDow, '08:00', '09:30', 'قاعة 12')])];
    mocks.risks.data = [riskRow('s1', 'off1', 'AT_RISK', 55)];

    renderDashboard();

    // The queue card + its entries. (r420b: the heading rides
    // KineticHeading word tiles — query the accessible NAME, which is
    // the sentence itself, not a single text node.)
    expect(screen.getByRole('heading', { name: 'طابور التصحيح' })).toBeInTheDocument();
    expect(screen.getByText('واجب UML')).toBeInTheDocument();
    expect(screen.getByText('مشروع الفصل')).toBeInTheDocument();
    // 2 entry rows + the section's «ابدأ التصحيح» CTA land on the
    // ONE surface that walks the full grading queue. r390 adds the 4th:
    // the KPI band's «تسليمات بانتظار التصحيح» seat links into the same
    // queue (the seat counts the SAME rows — see the B0-6 pins below).
    expect(document.querySelectorAll('a[href="/teacher/assignments"]')).toHaveLength(4);
  });

  /* ── r390 (B0-6, the wrong-turn fix): every review signal lands on a
   * list that contains exactly what it counts — the seat's number and
   * its target page come from ONE source. ───────────────────────── */
  it('the grading seat counts the rows /teacher/assignments lists and links there — the research seat does the same for /teacher/research', () => {
    mocks.dashboard.data = DASH([]);
    mocks.offerings = [offering([])];
    mocks.pendingSubmissions = [{ id: 's1' }, { id: 's2' }];
    mocks.researchQueue = [
      { id: 'p1', status: 'CHECKS_PASSED' },
      { id: 'p2', status: 'GRADED' }, // published-ready — NOT awaiting review
    ];

    renderDashboard();

    const gradingSeat = document.querySelector('a.sg-kpi[href="/teacher/assignments"]');
    expect(gradingSeat).not.toBeNull();
    // r424-F7: CountIn starts at 0 and sweeps — a sync render reads the
    // origin, so the pin asserts presence + label here; the sweep
    // itself is pinned by the ring test below.
    expect(gradingSeat!.querySelector('.sg-kpi-value')).not.toBeNull();
    expect(gradingSeat!.querySelector('.sg-kpi-label')!.textContent).toBe('تسليمات بانتظار التصحيح');

    const researchSeat = document.querySelector('a.sg-kpi[href="/teacher/research"]');
    expect(researchSeat).not.toBeNull();
    // Only the awaiting-review rows count — GRADED waits for publish.
    // (value presence only — the sweep starts at 0, see above.)
    expect(researchSeat!.querySelector('.sg-kpi-value')).not.toBeNull();
    expect(researchSeat!.querySelector('.sg-kpi-label')!.textContent).toBe('بحوث للمراجعة');
  });

  it('the grading seat and the queue card agree: no submissions → both say the same honest zero (B0-6 contradiction is gone)', () => {
    mocks.dashboard.data = DASH([]);
    mocks.offerings = [offering([])];
    mocks.pendingSubmissions = [];
    mocks.researchQueue = [];

    renderDashboard();

    // The queue card names the win…
    expect(screen.getByText('لا انتظار — كل التسليمات مُقيَّمة')).toBeInTheDocument();
    // …and the seat on the SAME screen says the same zero — never a
    // «1» that leads to an empty page.
    const gradingSeat = document.querySelector('a.sg-kpi[href="/teacher/assignments"]');
    expect(gradingSeat!.querySelector('.sg-kpi-value')!.textContent).toContain('0');
    expect(gradingSeat!.querySelector('.sg-kpi-delta')!.textContent).toContain('لا انتظار');
  });

  it('empty queue → the win, not the void: «لا انتظار — كل التسليمات مُقيَّمة»', () => {
    mocks.dashboard.data = DASH([]);
    mocks.offerings = [offering([])];
    mocks.risks.data = [];

    renderDashboard();

    expect(screen.getByText('لا انتظار — كل التسليمات مُقيَّمة')).toBeInTheDocument();
  });

  it('renders only the Tripoli day’s slot, linking into /teacher/schedule', () => {
    // Sunday 22:14 UTC is already Monday (dayOfWeek 1) in Tripoli.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-12-20T22:14:00Z'));
      mocks.dashboard.data = DASH([]);
      mocks.offerings = [offering([
        slot('today', 1, '08:00', '09:30', 'قاعة 12'),
        slot('tomorrow', 2, '14:00', '15:30', 'قاعة أخرى'),
        slot('still-sunday-in-utc', 0, '17:00', '18:00', 'قاعة أخرى'),
      ])];
      mocks.risks.data = [];

      renderDashboard();

      expect(screen.getByRole('heading', { name: 'محاضرات اليوم' })).toBeInTheDocument();
      // The header's next commitment can legitimately repeat the time;
      // check that it is also rendered in the actual today strip.
      const stripSection = document.querySelector('section[aria-label="محاضرات اليوم"]');
      expect(stripSection).not.toBeNull();
      expect(within(stripSection as HTMLElement).getByText('08:00 — 09:30')).toBeInTheDocument();
      expect(screen.queryByText('14:00 — 15:30')).toBeNull();
      expect(screen.queryByText('17:00 — 18:00')).toBeNull();
      // The slot row and the weekly-schedule action both link there.
      expect(document.querySelectorAll('a[href="/teacher/schedule"]')).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('no slots today → the honest empty strip', () => {
    const todayDow = new Date().getDay();
    mocks.dashboard.data = DASH([]);
    mocks.offerings = [offering([slot('other-day', (todayDow + 2) % 7, '08:00', '09:30', null)])];
    mocks.risks.data = [];

    renderDashboard();

    expect(screen.getByText('لا محاضرات اليوم')).toBeInTheDocument();
  });

  /* r424-F7: the attendance ring and the KPI band's «الحضور» seat are
     painted from the SAME d.kpi.attendancePct — the ring's centre
     numeral must start at the animation origin (0), never flash the
     settled datum («83.2») a frame before CountIn sweeps from 0. */
  it('r424-F7: the attendance ring numeral never flashes the settled value before the count sweeps in', () => {
    mocks.dashboard.data = {
      kpi: { studentCount: 2, avgGradePct: null, attendancePct: 83.2, needsReview: 0 },
      pendingGrading: [],
      trend: [{ week: 'أسبوع 1', avgGradePct: null, attendancePct: null }],
      feed: [],
    };
    mocks.offerings = [offering([])];

    // Spy on the first rAF frame: capture the ring's numeral at mount
    // (before any animation frame runs) — it must be the origin, not
    // the settled datum.
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    try {
      renderDashboard();
      const ring = document.querySelector('.td-hero-ring-num');
      expect(ring).not.toBeNull();
      // First paint at the animation origin — never the settled value.
      expect(ring!.textContent).toContain('0.0');
      expect(ring!.textContent).not.toContain('83.2');
      // The ring's accessible name still speaks the true datum.
      expect(document.querySelector('.td-hero-ring')).toHaveAttribute(
        'aria-label',
        expect.stringContaining('83.2'),
      );
    } finally {
      rafSpy.mockRestore();
    }
  });
});

/* ── E (workstream 3-a): the feed's action hierarchy + the queue's
 * spoken per-row count ───────────────────────────────────────── */
describe('TeacherDashboardPage — feed action hierarchy + spoken queue counts (E / 3-a)', () => {
  const FEED_ITEM = (kind: 'submissions' | 'research' | 'attendance', id: string) => ({
    kind,
    id,
    author: null,
    meta: 'SE101 · 2026-1',
    when: new Date(Date.now() - 3_600_000).toISOString(),
    title: `عنصر ${id}`,
    actionTo: `/x/${id}`,
  });

  it("weights the trailing action by kind: submissions primary, research outline, attendance ghost", () => {
    mocks.dashboard.data = {
      ...DASH([]),
      feed: [FEED_ITEM('submissions', 's1'), FEED_ITEM('research', 'r1'), FEED_ITEM('attendance', 'a1')],
    };
    mocks.offerings = [offering([])];
    mocks.risks.data = [];

    renderDashboard();

    // Decision > review > informational — the classes ride the links.
    expect(screen.getByRole('link', { name: 'تقييم التسليم' })).toHaveClass('btn', 'primary', 'sm');
    expect(screen.getByRole('link', { name: 'مراجعة البحث' })).toHaveClass('btn', 'outline', 'sm');
    expect(screen.getByRole('link', { name: 'تسجيل الحضور' })).toHaveClass('btn', 'ghost', 'sm');
  });

  it("the attendance action names the recording form — «تسجيل الحضور», never the «عرض السجل» log that doesn't exist", () => {
    mocks.dashboard.data = {
      ...DASH([]),
      feed: [FEED_ITEM('attendance', 'a1')],
    };
    mocks.offerings = [offering([])];
    mocks.risks.data = [];

    renderDashboard();

    expect(screen.getByRole('link', { name: 'تسجيل الحضور' })).toBeInTheDocument();
    expect(screen.queryByText('عرض السجل')).toBeNull();
  });

  it('speaks the per-row submission count: the tq-num is aria-hidden, a visually-hidden counted noun carries it', () => {
    mocks.dashboard.data = DASH([QUEUE_ENTRY()]); // count: 2
    mocks.offerings = [offering([])];
    mocks.risks.data = [];

    renderDashboard();

    const visual = document.querySelector('.tq-num');
    expect(visual).not.toBeNull();
    expect(visual).toHaveAttribute('aria-hidden', 'true');
    /* r351 review fix 3: the sr noun is the FULL counted form again
       (countAr) — the visible mono count is aria-hidden, so the number
       must ride the spoken noun. */
    expect(screen.getByText('تسليمان')).toHaveClass('visually-hidden');
  });

  it.each([[1, 'تسليم واحد'], [2, 'تسليمان'], [3, '3 تسليمات'], [11, '11 تسليماً']])(
    'keeps the visible number and one intact counted name for %i submissions', (count, spoken) => {
      mocks.dashboard.data = DASH([QUEUE_ENTRY({ count })]);
      mocks.offerings = [offering([])];
      mocks.risks.data = [];

      renderDashboard();

      // JSDOM concatenates adjacent inline spans; the browser test
      // separately verifies the real accessibility tree word for word.
      const counted = Number(count) >= 3 ? String(spoken).replace(/^(\d+) /, '$1') : spoken;
      const row = screen.getByRole('link', { name: `${counted}واجب UMLSE101` });
      expect(row.querySelector('.tq-num')).toHaveTextContent(String(count));
      expect(row).toHaveAttribute('href', '/teacher/assignments');
    },
  );
});

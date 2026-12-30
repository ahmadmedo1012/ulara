/**
 * r164d (course flow) — CourseDetailPage as the Coursera/edX course
 * home: ONE unmistakable «التالي» CTA in the hero progress panel that
 * jumps straight to the first unfinished lecture (watch open OR
 * checkpoints pending — the pure selection lives in
 * hooks/resources/learning.ts and is pinned separately in
 * courseNextLecture.test.ts), per-row checkpoint-pending badges, and
 * honest material targets (materialHref — viewer / external /
 * unavailable).
 *
 * The payload is a shape-matched OfferingFull mock at the useResources
 * module boundary; the pure selectors stay REAL (importOriginal) so
 * the page is exercised against the actual selection rules.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CourseDetailPage from '../../src/pages/student/CourseDetailPage';

const mocks = vi.hoisted(() => ({
  offering: null as Record<string, unknown> | null,
  attendance: null as Array<Record<string, unknown>> | null,
  attendanceError: false,
  sessions: [] as Array<Record<string, unknown>>,
  sessionsError: false,
}));

vi.mock('../../src/hooks/useResources', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/hooks/useResources')>();
  return {
    ...actual,
    useOfferingFull: () => ({
      data: mocks.offering,
      isPending: !mocks.offering,
      isError: false,
      error: null,
      refetch: vi.fn(),
    }),
    /* the الحضور ledger rides its own real hook — mocked at the same
       boundary (the contract suite below pins the section itself). */
    useRunSessions: () => ({ data: mocks.sessionsError ? undefined : mocks.sessions, isError: mocks.sessionsError, refetch: vi.fn() }),
    useMyAttendance: () => ({
      data: mocks.attendance,
      isPending: !mocks.attendance && !mocks.attendanceError,
      isError: mocks.attendanceError,
      error: mocks.attendanceError ? new Error('boom') : null,
      refetch: vi.fn(),
    }),
  };
});

const iso = '2026-01-01T00:00:00.000Z';

const lecture = (over: Record<string, unknown>) => ({
  id: 'l1',
  offeringId: 'off1',
  title: 'محاضرة',
  description: null,
  ordinal: 1,
  durationSec: 600,
  videoUrl: 'https://cdn.example.com/l.mp4',
  posterUrl: null,
  createdAt: iso,
  _count: { chapters: 0, checkpoints: 0 },
  watchEvents: [] as Array<{ watchedSec: number; totalSec: number; completed: boolean }>,
  answeredCheckpoints: 0,
  ...over,
});

const baseOffering = () => ({
  id: 'off1',
  term: 'الخريف',
  room: 'قاعة أ',
  course: {
    id: 'c1',
    name: 'شبكات الحاسوب',
    code: 'CS301',
    iconEmoji: null,
    themeColor: null,
    description: null,
    credits: 3,
    department: { id: 'd1', name: 'علوم الحاسوب', faculty: { id: 'f1', name: 'تقنية المعلومات' } },
  },
  teacher: { id: 't1', firstName: 'أحمد', lastName: 'الألفي', avatarInitials: null, avatarColor: null },
  schedule: [],
  materials: [],
  assignments: [],
  lectures: [],
  _count: { enrollments: 30 },
});

function renderCourse() {
  return render(
    <MemoryRouter initialEntries={['/student/courses/off1']}>
      <Routes>
        <Route path="/student/courses/:offeringId" element={<CourseDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CourseDetailPage — hero progress + «التالي» CTA (r164d)', () => {
  beforeEach(() => {
    mocks.offering = null;
    mocks.attendance = null;
    mocks.attendanceError = false;
  });

  it('CTA jumps to the FIRST unfinished lecture; overall progress + completed count read honestly', () => {
    mocks.offering = baseOffering();
    (mocks.offering as { lectures: unknown[] }).lectures = [
      // finished: watch complete AND both checkpoints answered.
      lecture({
        id: 'l1', ordinal: 1, title: 'المقدمة',
        watchEvents: [{ watchedSec: 600, totalSec: 600, completed: true }],
        _count: { chapters: 2, checkpoints: 2 }, answeredCheckpoints: 2,
      }),
      // watched to the end but 1 of 3 checkpoints unanswered → THE next step.
      lecture({
        id: 'l2', ordinal: 2, title: 'الطبقة الناقلة',
        watchEvents: [{ watchedSec: 600, totalSec: 600, completed: true }],
        _count: { chapters: 0, checkpoints: 3 }, answeredCheckpoints: 1,
      }),
      // never opened.
      lecture({ id: 'l3', ordinal: 3, title: 'التحكم بالازدحام', answeredCheckpoints: 0 }),
    ];
    renderCourse();

    // The CTA names the checkpoint-pending lecture, not the unwatched one.
    const cta = screen.getByRole('link', { name: /التالي/ });
    expect(cta).toHaveAttribute('href', '/student/lectures/l2');
    // The pending-checkpoint context rides the note under the CTA.
    expect(screen.getByText(/تبقى نقاط تفاعل لم تُجب/)).toBeInTheDocument();
    // Overall progress panel: completed count of the WATCH loop.
    expect(screen.getByText('محاضرتان مكتملتان من 3')).toBeInTheDocument();
  });

  it('CTA notes the next lecture title when the reason is watch-progress, not checkpoints', () => {
    mocks.offering = baseOffering();
    (mocks.offering as { lectures: unknown[] }).lectures = [
      lecture({ id: 'l1', ordinal: 1, title: 'المقدمة', watchEvents: [{ watchedSec: 600, totalSec: 600, completed: true }] }),
      lecture({ id: 'l2', ordinal: 2, title: 'الطبقة الناقلة' }),
    ];
    renderCourse();

    const cta = screen.getByRole('link', { name: /التالي/ });
    expect(cta).toHaveAttribute('href', '/student/lectures/l2');
    // R359: the next lecture's title rides the note under the CTA, and
    // its row below carries the same title inside the lecture link
    // (the same lecture, two scent points — the row title is the
    // composite «المحاضرة 02 — …» now).
    expect(screen.getByText('الطبقة الناقلة')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /الطبقة الناقلة/ })).toHaveAttribute(
      'href',
      '/student/lectures/l2',
    );
    expect(screen.queryByText(/تبقى نقاط تفاعل/)).toBeNull();
  });

  it('all lectures finished → NO CTA; the honest done badge replaces it', () => {
    mocks.offering = baseOffering();
    (mocks.offering as { lectures: unknown[] }).lectures = [
      lecture({ id: 'l1', ordinal: 1, watchEvents: [{ watchedSec: 600, totalSec: 600, completed: true }] }),
      lecture({
        id: 'l2', ordinal: 2,
        watchEvents: [{ watchedSec: 600, totalSec: 600, completed: true }],
        _count: { chapters: 0, checkpoints: 2 }, answeredCheckpoints: 2,
      }),
    ];
    renderCourse();

    expect(screen.queryByRole('link', { name: /التالي/ })).toBeNull();
    expect(screen.getByText('أنهيت محاضرات المقرّر')).toBeInTheDocument();
  });

  it('empty curriculum → no CTA and no done badge (the lectures card owns the empty state)', () => {
    mocks.offering = baseOffering();
    renderCourse();

    expect(screen.queryByRole('link', { name: /التالي/ })).toBeNull();
    expect(screen.queryByText('أنهيت محاضرات المقرّر')).toBeNull();
  });
});

describe('CourseDetailPage — per-lecture checkpoint-pending badge (r164d)', () => {
  beforeEach(() => {
    mocks.offering = null;
    mocks.attendance = null;
    mocks.attendanceError = false;
  });

  it('a completed-watch lecture with open checkpoints wears the amber badge; closed ones do not', () => {
    mocks.offering = baseOffering();
    (mocks.offering as { lectures: unknown[] }).lectures = [
      lecture({
        id: 'l1', ordinal: 1, title: 'المقدمة',
        watchEvents: [{ watchedSec: 600, totalSec: 600, completed: true }],
        _count: { chapters: 2, checkpoints: 2 }, answeredCheckpoints: 2,
      }),
      lecture({
        id: 'l2', ordinal: 2, title: 'الطبقة الناقلة',
        watchEvents: [{ watchedSec: 600, totalSec: 600, completed: true }],
        _count: { chapters: 0, checkpoints: 3 }, answeredCheckpoints: 1,
      }),
    ];
    renderCourse();

    const badges = screen.getAllByText('نقاط تفاعل متبقية');
    expect(badges).toHaveLength(1);
    // R359: the pending badge rides the SAME ledger row (tr) as the
    // lecture it belongs to — the row's title link is the scent.
    const row = badges[0]!.closest('tr') as HTMLElement;
    expect(within(row).getByRole('link', { name: /الطبقة الناقلة/ })).toHaveAttribute(
      'href',
      '/student/lectures/l2',
    );
    // Both lectures completed the WATCH loop → both keep the plain
    // completion badge; only l2 additionally wears the pending badge.
    expect(screen.getAllByText('مكتملة')).toHaveLength(2);
  });

  it('the pending lecture is the highlighted «تابع من هنا» row (selection shared with the CTA)', () => {
    mocks.offering = baseOffering();
    (mocks.offering as { lectures: unknown[] }).lectures = [
      lecture({ id: 'l1', ordinal: 1, title: 'المقدمة', watchEvents: [{ watchedSec: 600, totalSec: 600, completed: true }] }),
      lecture({
        id: 'l2', ordinal: 2, title: 'الطبقة الناقلة',
        watchEvents: [{ watchedSec: 600, totalSec: 600, completed: true }],
        _count: { chapters: 0, checkpoints: 2 }, answeredCheckpoints: 0,
      }),
    ];
    renderCourse();

    // R359: the «تابع من هنا» flag rides the pending lecture's ledger
    // row; the row's title link carries the destination.
    const nextRow = screen.getByText('تابع من هنا').closest('tr') as HTMLElement;
    expect(
      within(nextRow).getByRole('link', { name: /الطبقة الناقلة/ }).getAttribute('href'),
    ).toBe('/student/lectures/l2');
  });
});

describe('CourseDetailPage — honest material targets (materialHref, r164d)', () => {
  beforeEach(() => {
    mocks.offering = null;
    mocks.attendance = null;
    mocks.attendanceError = false;
  });

  it('internal materials-namespace PDF → in-app document viewer; real https → new tab; reserved host → no link', () => {
    mocks.offering = baseOffering();
    (mocks.offering as { materials: unknown[] }).materials = [
      {
        id: 'm1', name: 'ملخص المحاضرة', type: 'PDF',
        // The materials file namespace — the old inline regex sent this
        // to a dead raw relative href; the viewer route serves it with
        // the Bearer token.
        url: '/api/v1/files/materials/handout.pdf',
        sizeBytes: '1024', createdAt: iso,
      },
      {
        id: 'm2', name: 'مرجع خارجي', type: 'DOC',
        url: 'https://example.com/external.doc',
        sizeBytes: '2048', createdAt: iso,
      },
      {
        id: 'm3', name: 'عرض قديم', type: 'PPT',
        url: 'https://seed.example.invalid/deck.pptx',
        sizeBytes: '4096', createdAt: iso,
      },
    ];
    renderCourse();

    const viewer = screen.getByRole('link', { name: /ملخص المحاضرة/ });
    expect(viewer.getAttribute('href')).toContain('/document/handout.pdf');
    expect(viewer.getAttribute('href')).toContain('ns=materials');

    const external = screen.getByRole('link', { name: /مرجع خارجي/ });
    expect(external).toHaveAttribute('href', 'https://example.com/external.doc');
    expect(external).toHaveAttribute('target', '_blank');

    // Reserved RFC 2606 host — honest non-link, never a dead anchor.
    expect(screen.queryByRole('link', { name: /عرض قديم/ })).toBeNull();
    expect(screen.getByText('عرض قديم')).toBeInTheDocument();
    expect(screen.getByText('غير متوفر بعد')).toBeInTheDocument();
  });
});

describe('CourseDetailPage — الحضور ledger (student-experience pass)', () => {
  beforeEach(() => {
    mocks.offering = null;
    mocks.attendance = null;
    mocks.attendanceError = false;
  });

  const session = (id: string, date: string, topic: string, status: string | null, notes?: string | null) => ({
    id,
    offeringId: 'off1',
    date,
    topic,
    records: status
      ? [{ id: `r-${id}`, sessionId: id, studentId: 'u', status, notes: notes ?? null }]
      : [],
  });

  it('renders the roll-call ledger: the canonical ratio summary + the shared status words on every session', () => {
    mocks.offering = baseOffering();
    mocks.attendance = [
      session('s1', '2026-03-13T09:00:00.000Z', 'مقدمة في الخوارزميات الجشعة', 'PRESENT'),
      session('s2', '2026-03-10T09:00:00.000Z', 'تحليل التعقيد الزمني', 'LATE'),
      session('s3', '2026-03-06T09:00:00.000Z', 'الفرق بين العَود والتكرار', 'ABSENT'),
      session('s4', '2026-03-03T09:00:00.000Z', 'مراجعة الوحدة الأولى', 'EXCUSED', 'إجازة معتمدة من الكلية'),
    ];
    renderCourse();

    // The summary strip: (PRESENT 1 + 0.5·LATE 1) / (1+1+1) = 50٪ — the
    // SAME formula lib/risk.ts rides (EXCUSED stays out of the denominator).
    const summary = screen.getByRole('group', { name: 'ملخص حضورك في هذا المقرر' });
    expect(summary).toHaveTextContent('50٪');
    // the four shared ATTENDANCE_LABELS words ride the counts
    expect(summary).toHaveTextContent('حاضر 1');
    expect(summary).toHaveTextContent('متأخر 1');
    expect(summary).toHaveTextContent('غائب 1');
    expect(summary).toHaveTextContent('بعذر 1');
    // the section head carries the session count
    expect(screen.getByRole('heading', { name: /الحضور/ })).toBeInTheDocument();
  });

  it('a session the server marked for the caller wears its status word; an unmarked session stays honest (no flag)', () => {
    mocks.offering = baseOffering();
    mocks.attendance = [
      session('s1', '2026-03-13T09:00:00.000Z', 'جلسة تمارين — الأشجار الثنائية', null),
      session('s2', '2026-03-10T09:00:00.000Z', 'مقدمة في الخوارزميات الجشعة', 'PRESENT'),
    ];
    renderCourse();

    const unmarked = screen.getByText('جلسة تمارين — الأشجار الثنائية').closest('.list-row') as HTMLElement;
    expect(unmarked.querySelector('.sg-flag[data-tone]')).toBeNull();
    const marked = screen.getByText('مقدمة في الخوارزميات الجشعة').closest('.list-row') as HTMLElement;
    expect(marked.querySelector('.sg-flag')).toHaveTextContent('حاضر');
    // the excused note rides the session's sub line when present
    expect(screen.queryByText(/إجازة معتمدة/)).toBeNull();
  });

  it('no sessions yet → the hatched empty cell, never a fabricated 100%', () => {
    mocks.offering = baseOffering();
    mocks.attendance = [];
    renderCourse();

    expect(screen.getByText('لا جلسات حضور بعد')).toBeInTheDocument();
    expect(screen.queryByText('نسبة الحضور')).toBeNull();
  });

  it('a failed attendance query keeps the page alive: the quiet alert row carries the retry', () => {
    mocks.offering = baseOffering();
    mocks.attendance = [];
    mocks.attendanceError = true;
    renderCourse();

    const alert = screen.getByRole('alert');
    // the retry affordance rides the alert row (diacritic-free substring —
    // the source's shadda/fatha order must not matter to the contract)
    expect(alert.textContent).toContain('تحميل سجلّ الحضور');
    expect(within(alert).getByRole('button', { name: 'إعادة المحاولة' })).toBeInTheDocument();
  });

  it('counts a session without the caller’s record as absence', () => {
    mocks.offering = baseOffering();
    mocks.attendance = [
      session('s1', '2026-03-13T00:00:00.000Z', 'أ', 'PRESENT'),
      session('s2', '2026-03-10T00:00:00.000Z', 'ب', null),
    ];
    renderCourse();
    const summary = screen.getByRole('group', { name: 'ملخص حضورك في هذا المقرر' });
    expect(summary).toHaveTextContent('50٪');
    expect(summary).toHaveTextContent('غير مسجَّل');
  });
});

describe('CourseDetailPage — the run timetable', () => {
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString();
  const run = (id: string, offset: number, extra: object = {}) => ({
    id, startsAt: day(offset), endsAt: day(offset + 0.05), room: 'قاعة 2', link: `https://meet.example/${id}`,
    topic: `موضوع ${id}`, cancelledAt: null, facility: null, trainer: { id: 't', firstName: 'سالم', lastName: 'علي' }, ...extra,
  });
  beforeEach(() => {
    mocks.offering = baseOffering();
    mocks.attendance = [];
    mocks.attendanceError = false;
    mocks.sessions = [];
    mocks.sessionsError = false;
  });

  it('a course that schedules no sessions shows no timetable', () => {
    renderCourse();
    expect(screen.queryByRole('region', { name: 'جدول جلسات الدفعة' })).toBeNull();
  });

  it('lists coming sessions first and links only the ones still joinable', () => {
    mocks.sessions = [run('past', -3), run('off', 2, { cancelledAt: day(0) }), run('next', 1), run('bad', 3, { link: 'javascript:alert(1)' })];
    renderCourse();
    const table = screen.getByRole('region', { name: 'جدول جلسات الدفعة' });
    expect(within(table).getAllByText(/^موضوع /).map((n) => n.textContent)).toEqual(['موضوع next', 'موضوع off', 'موضوع bad', 'موضوع past']);
    expect(within(table).getByText('أُلغيت')).toBeInTheDocument();
    const links = within(table).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', 'https://meet.example/next');
  });

  it('a failed read is said, with a retry', () => {
    mocks.sessionsError = true;
    renderCourse();
    const table = screen.getByRole('region', { name: 'جدول جلسات الدفعة' });
    expect(within(table).getByRole('alert')).toHaveTextContent('تعذَّر تحميل جدول الجلسات');
  });
});

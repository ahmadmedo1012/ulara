import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useUpcomingSessions } from '../../hooks/useUpcomingSessions';
import { DatedSessions } from '../../components/schedule/DatedSessions';
import { useTenantWords } from '../../hooks/useTenantWords';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ClipboardCheck, ClipboardList,
  AlertTriangle, Upload, RefreshCw,
  Send, FileText, X, CheckCircle2,
  ExternalLink, Presentation, Video, FileArchive,
  Image as ImageIcon, Paperclip,
  ChevronUp, ChevronDown, CalendarClock, UserCheck, BadgeCheck, FolderOpen, Users, LineChart,
  type LucideIcon,
} from 'lucide-react';
import { useDiscardGuard } from '../../components/curriculum/AuthoringModal';
import { InviteCodesCard } from '../../components/teacher/InvitesCard';
import { Card, Badge, ProgressBar, UserAvatar, FormField, Pill } from '../../components/primitives';
/* R359 (A3 · W2-c) — the sheet grammar: SheetSection (framed block +
 * [nn] index + Latin caption), KpiBand (the dimension-string strip),
 * DataSheet (the dense hairline ledger). The teacher daily-work pages
 * recompose onto it; the hr- scope stays for the legacy chips the
 * pinned tests still hold. */
import { SheetSection, KpiBand, DataSheet, type DataSheetColumn, type KpiTone } from '../../components/patterns';
import { ErrorState, EmptyState, Skeleton, ListSkeleton, TableSkeleton, CardSkeleton } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
import { Modal } from '../../components/overlays/Modal';
import {
  useTeacherOfferings,
  useTeacherStudents,
  useOfferingAnalytics,
  useRecordAttendance,
  useOfferingAttendance,
  useRunSessions,
  useSubstituteSessions,
  useTeacherMaterials,
  useTeacherAssignments,
  usePendingSubmissions,
  useGradeSubmission,
  useCreateAssignment,
  useCreateMaterial,
  useUploadMaterialFile,
  useOfferingGrades,
  useUpsertOfferingGrades,
  apiErrorMessage,
  type PendingSubmissionRow,
  type TeacherStudentRow,
  type TeacherAssignmentRow,
  type TeacherMaterial,
  type GradeKindFE,
  type OfferingGradeRow,
} from '../../hooks/useResources';
import { TrainerSessions } from '../../components/institutional/TrainerSessions';
import { MessagesInbox } from '../../components/messages/MessagesInbox';
import { MessageComposeModal } from '../../components/messages/MessageComposeModal';
import { toast } from '../../lib/toast';
import {
  countAr,
  formatRelativeArShort,
  formatDateTimeAr,
  formatDateWithYearAr,
  WEEKDAY_NAMES_AR,
} from '../../lib/format';
import { ASSIGNMENT_KIND_LABEL, MATERIAL_TYPE_LABEL, gradeBand, GRADE_BANDS } from '../../lib/courseMeta';
import { tripoliDayKey, tripoliTime, tripoliWeekday } from '../../lib/calendar';
import { validatePdfFile, pdfUploadErrorMessage } from '../../lib/pdfUpload';
import ResearchReviewPage from './ResearchReviewPage';
import { bidi, formatDate, formatNum, formatPct1, formatPctValue } from '../../utils/numbers';
import '../../styles/teacher/ds-core.css';
import '../../styles/teacher/attendance-workspace.css'; // R305 DS: §0 hr- primitives + §A tqd- deltas (mounted via .hr-scope)
import '../../styles/training.css'; // shared .filter-pill family (RosterSortControl sort pills on /teacher/grades + /students)
/* R341 D8 — the [nn] section-index register (.w11-idx, inner.css §W11):
 * the same gutter grammar the teacher dashboard's Card titles and the
 * student SectionBar speak, so every daily-work section head reads on
 * the numeral axis (conformance probe). The dashboard's own bridge
 * import (TeacherDashboardPage.tsx:20) — inner.css is 119 lines. */
import '../../styles/landing/inner.css';
import '../../styles/teacher/grades-workspace.css';
import '../../styles/teacher/roster-workspace.css';
import '../../styles/teacher/schedule-workspace.css';
import { lacksRiskEvidence, observedAttendance, recordedGrade, teacherTimetable } from './offeringPresentation';

/* The teacher dashboard now lives in TeacherDashboardPage.tsx
 * (social-media feed style). The previous KPI-grid version was
 * removed during the polish pass — it was unused and added 100 lines
 * of legacy code that didn't match the new visual language.
 */

/* ─── Generic placeholder structure ─── */
/* R359 (A3 · W2-c): the family's chip vocabulary joined the sheet
 * grammar — hr-chip[data-tone] fills retired in favour of the
 * hairline sg-flag register (ink text, tone on the border); the
 * maps above (BAND_FLAG_TONE / RISK_FLAG_TONE / RISK_ROW_TONE) own
 * the vocabulary now. */

/* r351 A2 (Q3): `subtitle` is optional — most seats keep only the h1
 * (the explanatory subtitle prose retired across the family). */
function PageHeader({ title, subtitle, keepSubtitle, actions, brow, icon }: { title: string; subtitle?: string; keepSubtitle?: boolean; actions?: React.ReactNode; brow?: string; icon?: LucideIcon }) {
  return (
    <header className="page-header">
      {/* r389 Q5 — the graphic-header seat: a decorative duotone glyph
          (.page-glyph) as a DIRECT flex sibling of the title block;
          omitted, the DOM stays byte-identical to the pinned contract. */}
      {icon !== undefined && (
        <span className="page-glyph icon-container icon-container--lg icon-chip icon-duo" aria-hidden="true">
          <Icon icon={icon} size={24} />
        </span>
      )}
      <div className="page-title-block">
        {/* R305 DS: the workflow brow — a mono micro-label naming the
            daily-workflow area (a real classification, never decoration). */}
        {brow && <span className="hr-brow">{brow}</span>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className={keepSubtitle ? 'page-subtitle keep-phone' : 'page-subtitle'}>{subtitle}</p>}
      </div>
      {actions}
    </header>
  );
}

/* countAr, formatRelativeArShort + WEEKDAY_NAMES_AR live in lib/format.ts
 * (waves 9-a / 13-15); ASSIGNMENT_KIND_LABEL + MATERIAL_TYPE_LABEL live
 * in lib/courseMeta.ts (waves 13-15 / 14-2) — the former page-local maps
 * here were byte-identical to the shared exports. GRADE_BANDS /
 * gradeBand (22-a, A6 P2) is the platform's ONE grade taxonomy,
 * consumed by the grades table, the students table and the performance
 * distribution — one student reads as one chip everywhere. */

/* R359 (A3 · W2-c) — the sheet-grammar flag tone maps: the ONE status
 * vocabulary of the sg-flag register (signal / positive / danger /
 * quiet; no tone = ink). The band/risk chips keep their Arabic labels
 * verbatim (the pinned vocabulary) — only the paint changes: hairline
 * chips, ink text, tone on the border. */
type FlagTone = 'signal' | 'positive' | 'danger' | 'quiet' | 'warning' | undefined;
const BAND_FLAG_TONE: Record<'green' | 'brand' | 'amber' | 'gold' | 'red', FlagTone> = {
  green: 'positive',
  brand: 'signal',
  amber: undefined,
  gold: undefined,
  red: 'danger',
};
const RISK_FLAG_TONE: Record<TeacherStudentRow['riskLevel'], FlagTone> = {
  OK: 'positive',
  WATCH: 'quiet',
  AT_RISK: undefined,
  CRITICAL: 'danger',
};
/* The DataSheet row pins carry the KpiTone set (warning included): an
 * at-risk student marks the row's inline-start pin without painting
 * the whole row. */
const RISK_ROW_TONE: Record<TeacherStudentRow['riskLevel'], KpiTone | undefined> = {
  OK: 'positive',
  WATCH: undefined,
  AT_RISK: 'warning',
  CRITICAL: 'danger',
};

/* ─── Shared course picker (A6 P3, 22-a) ─────────────────────
 * The grades/students/performance trio each carried a copy of the
 * "first offering by default" picker logic inside a full titled Card
 * that wasted the first fold. One hook + the header-actions mount
 * (the attendance save-button pattern) replaces all three. */
function useOfferingPicker() {
  const offsQ = useTeacherOfferings();
  const offerings = offsQ.data ?? [];
  /* R342-09 — the ?offering= deep link: cross-surface CTAs (the
   * intelligence drill-down's «إدخال درجات المقرّر») land the picker on
   * the NAMED offering instead of the default first one, so offering →
   * roster → assessment navigation keeps its context. Consumed once on
   * mount (deep-link semantics — the same contract as the admin
   * roster's ?facultyId drill); later param changes don't fight the
   * user's own picker edits. An unknown/offering-less id falls back to
   * the first offering (the honest default, never an empty ledger). */
  const [searchParams] = useSearchParams();
  const [offeringId, setOfferingId] = useState<string>(
    () => searchParams.get('offering') ?? '',
  );
  const effectiveOfferingId =
    offeringId && offerings.some((o) => o.id === offeringId)
      ? offeringId
      : offerings[0]?.id || '';
  const offering = offerings.find((o) => o.id === effectiveOfferingId) ?? null;
  return { offsQ, offerings, effectiveOfferingId, setOfferingId, offering };
}

/** The picker control shared by the three analytical pages — a labeled
 * select sized for the header-actions slot (max-inline-size lives on
 * .course-select). */
function OfferingPickerSelect({
  offerings,
  effectiveOfferingId,
  onChange,
  label,
}: {
  offerings: NonNullable<ReturnType<typeof useTeacherOfferings>['data']>;
  effectiveOfferingId: string;
  onChange: (id: string) => void;
  label: string;
}) {
  const words = useTenantWords();
  const selected = offerings.find((o) => o.id === effectiveOfferingId);
  return (
    <FormField label={label} hint={selected && <span>الشعبة: <bdi dir="ltr">{selected.course.code}</bdi> · {words.provider ? 'الدفعة' : 'الفصل'}: <bdi>{selected.term}</bdi></span>}>
      <select
        className="input course-select"
        value={effectiveOfferingId}
        onChange={(e) => onChange(e.target.value)}
      >
        {offerings.length === 0 && <option value="">{words.provider ? '— لا توجد دورات —' : '— لا توجد مقرّرات —'}</option>}
        {offerings.map((o) => (
          // r180: the term disambiguates same-course sections (a teacher
          // can hold the same course across terms — «CT301» ×2 otherwise).
          <option key={o.id} value={o.id}>{o.course.name} ({o.course.code} · {o.term})</option>
        ))}
      </select>
    </FormField>
  );
}

export function TeacherSchedulePage() {
  const words = useTenantWords();
  const offsQ = useTeacherOfferings();
  const dated = useUpcomingSessions('TRAINER');
  /* r148 (AUDIT-2 L8): سبينر صفحي مكان هيكل مطابق الشكل — القائمة
     النهائية جدول حصص أسبوعي؛ TableSkeleton يحافظ على الإيقاع. */
  /* r351 A2 (Q3): the header subtitle retired — the timetable explains itself. */
  if (offsQ.isPending) return <div className="page"><PageHeader icon={CalendarClock} title="جدول المحاضرات" /><Card><TableSkeleton rows={5} cols={4} /></Card></div>;
  if (offsQ.isError) return <div className="page"><PageHeader icon={CalendarClock} title="جدول المحاضرات" /><ErrorState error={offsQ.error} onRetry={() => offsQ.refetch()} /></div>;

  const timetable = teacherTimetable(offsQ.data ?? []);
  // A6 P3 (22-a): a "اليوم" anchor — the same dayOfWeek convention as
  // Date#getDay() (0=Sunday), so a teacher scanning for today's
  // lectures stops at the marked header instead of reading them all.
  const todayDow = tripoliWeekday(new Date());

  return (
    /* R305 DS: .hr-scope (display:contents) declares the ember tokens
     * + the §A tqd- deltas; the .page layout root stays untouched. */
    <div className="hr-scope">
      <div className="page">
      <PageHeader icon={CalendarClock}
        title="جدول المحاضرات"
        /* r351 A2 (Q3): header subtitle retired — the timetable explains itself. */
        brow={words.provider ? 'المدرّب · الجدول' : 'عضو هيئة التدريس · الجدول'}
        actions={(
          /* R341 D8 — the calendar-page precedent: a read-only ledger
           * still names its ONE honest next action on the accent
           * register — today's lectures are exactly what the roll call
           * records, and the link is in the first fold at every width. */
          <Link to="/teacher/attendance" className="btn accent sm">تسجيل حضور اليوم</Link>
        )}
      />
      <DatedSessions feed={dated} />
      {timetable.length === 0 && (dated.sessions.length > 0 || dated.isLoading) ? null : timetable.length === 0 ? (
        /* r351 A2 (Q3): empty-state prose retired — the title speaks. */
        <EmptyState
          title="لا يوجد جدول مسجَّل"
          illustration="empty-list"
          description=""
        />
      ) : (
        <div className="tpg-sched teacher-timetable">
          {timetable.map(({ term, days }) => (
            <section key={term} className="teacher-timetable-term" aria-label={term ? `${words.provider ? 'الدفعة' : 'الفصل'} ${term}` : words.provider ? 'دفعة غير محدّدة' : 'فصل غير محدّد'}>
              <h2 className="teacher-timetable-term-label">{term ? <>{words.provider ? 'الدفعة' : 'الفصل'} <bdi>{term}</bdi></> : words.provider ? 'دفعة غير محدّدة' : 'فصل غير محدّد'}</h2>
              {days.map((d) => (
                <section key={d.dow} className="tpg-day" data-today={d.dow === todayDow ? 'true' : undefined} aria-label={WEEKDAY_NAMES_AR[d.dow]} aria-current={d.dow === todayDow ? 'date' : undefined}>
                  <div className="tpg-day-head">
                    {/* D08 (r379): the day name is the section's heading —
                        it was a span, so the page settled at h1 only. The
                        class carries the established visual (font resets the
                        heading UA defaults there); the [nn] index stays the mono
                        gutter, aria-hidden. */}
                    <h3 className="tpg-day-title">
                      {/* world layer (docs/world/lane3) — the [nn] mono gutter
                          index retires on the learning surfaces; the day name
                          alone carries the header (still the section's
                          accessible name). */}
                      {WEEKDAY_NAMES_AR[d.dow]}
                    </h3>
                    <span className="tpg-day-aux">
                      {/* R305 DS: today is THE ember signal of the page —
                          the marker chip rides the ember tone. */}
                      {d.dow === todayDow && <span className="hr-chip" data-tone="signal">اليوم</span>}
                      <span className="tpg-day-count">
                        {countAr(d.items.length, ['محاضرة واحدة', 'محاضرتان', 'محاضرات', 'محاضرة'])}
                      </span>
                    </span>
                  </div>
                  {d.items.map((it) => (
                    <div key={it.key} className="tpg-lecture">
                      <bdi className="tpg-lecture-time" dir="ltr">
                        <time dateTime={it.startTime}>{it.startTime}</time>
                        {' — '}
                        <time dateTime={it.endTime}>{it.endTime}</time>
                      </bdi>
                      <bdi className="tpg-lecture-code" dir="ltr">{it.courseCode}</bdi>
                      <div className="tpg-lecture-body">
                        <div className="tpg-lecture-name">{it.courseName}</div>
                        <div className="list-row-sub tpg-lecture-context">
                          {it.room && <><bdi>{it.room}</bdi>{' · '}</>}
                          <span>{it.enrolled === 0 ? words.provider ? 'لا متدرّبين مسجَّلين' : 'لا طلاب مسجَّلين' : countAr(it.enrolled, [words.provider ? 'متدرّب واحد' : 'طالب واحد', words.provider ? 'متدرّبان' : 'طالبان', words.provider ? 'متدرّبين' : 'طلاب', words.provider ? 'متدرّباً' : 'طالباً'])}</span>
                        </div>
                        {it.overlapping && <span className="sg-flag teacher-timetable-overlap" data-tone="warning">تداخل في الموعد</span>}
                      </div>
                    </div>
                  ))}
                </section>
              ))}
            </section>
          ))}
        </div>
      )}
      </div>
    </div>
  );
}

type AttStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';

/* Selected state rides on [data-tone] + .on (CSS owns the colors) — the
 * old inline style block had no aria-pressed and no class-based state
 * (audit 0-e P1-32). EXCUSED (15-a P1-7) is the 4th AttendanceStatus:
 * the backend accepts it and the risk/analytics stack excludes it from
 * denominators — it was unreachable from this, its only write surface.
 * The brand selected wash lives in components.css since 17-a2 (E6
 * hand-off) — all four tones are class-based now. */
const ATT_OPTIONS: Array<{ v: AttStatus; label: string; tone: 'success' | 'warning' | 'danger' | 'brand' }> = [
  { v: 'PRESENT', label: 'حاضر',   tone: 'success' },
  { v: 'LATE',    label: 'متأخّر', tone: 'warning' },
  { v: 'ABSENT',  label: 'غائب',   tone: 'danger' },
  { v: 'EXCUSED', label: 'بعذر',   tone: 'brand' },
];

/* r443 — the roll-call default is the AUDIENCE civil day, not the
   device calendar (15-h P1-6's intent was exactly this — the local
   shift only fixed UTC-vs-Libya, but a teacher outside Libya still
   needs the Libyan day). The en-CA recipe is the same lib/calendar
   uses. */
function localDayKey(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tripoli', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/* ─── R304: sortable roster headers (grades + students read tables) ────
   A view control only — the wire payload and the default (server) order
   are untouched, and the third click resets to it. The educator's first
   click on a metric column reads the highest values first (من الأعلى)،
   the second flips to who needs help (من الأدنى)؛ the name column opens
   alphabetical. Pure helpers, unit-testable. */

type RosterSortKey = 'name' | 'average' | 'attendance';
interface RosterSort { key: RosterSortKey; dir: 'asc' | 'desc' }

/** Click cycle: none → first direction → opposite → none. */
function cycleRosterSort(current: RosterSort | null, key: RosterSortKey): RosterSort | null {
  const firstDir: 'asc' | 'desc' = key === 'name' ? 'asc' : 'desc';
  if (!current || current.key !== key) return { key, dir: firstDir };
  if (current.dir === firstDir) return { key, dir: firstDir === 'asc' ? 'desc' : 'asc' };
  return null;
}

function sortRoster(rows: TeacherStudentRow[], sort: RosterSort | null): TeacherStudentRow[] {
  if (!sort) return rows;
  const dir = sort.dir === 'asc' ? 1 : -1;
  const key = sort.key;
  return [...rows].sort((a, b) => {
    if (key === 'name') return dir * a.name.localeCompare(b.name, 'ar');
    const value = key === 'average' ? (s: TeacherStudentRow) => recordedGrade(s.avgGrade, s) : observedAttendance;
    const x = value(a);
    const y = value(b);
    if (x === null) return y === null ? 0 : 1;
    if (y === null) return -1;
    return dir * (x - y);
  });
}

function MetricUnavailable({ metric, known }: { metric: 'grade' | 'attendance'; known: boolean }) {
  const label = metric === 'grade'
    ? known ? 'لا درجات مسجّلة' : 'الدرجة غير متاحة'
    : known ? 'لا حضور مسجّل' : 'الحضور غير متاح';
  return <span className="teacher-metric-unavailable text-muted">{label}</span>;
}

function MetricValue({ value, metric, known }: { value: number | null; metric: 'grade' | 'attendance'; known: boolean }) {
  return value === null ? <MetricUnavailable metric={metric} known={known} /> : <bdi>{formatPctValue(value)}</bdi>;
}

/** R359 (A3 · W2-c) — the roster sort control: the R304 click cycle
 *  (none → first direction → opposite → none, the same pure helpers)
 *  rides the section head's aside. The DataSheet's mono column heads
 *  are read-only classification — the view control belongs on the rule
 *  where the actions live, never inside the ledger's header cells. */
function RosterSortControl({ sort, onCycle }: {
  sort: RosterSort | null;
  onCycle: (key: RosterSortKey) => void;
}) {
  const opts: Array<{ key: RosterSortKey; label: string }> = [
    { key: 'name', label: 'الاسم' },
    { key: 'average', label: 'المتوسط' },
    { key: 'attendance', label: 'الحضور' },
  ];
  return (
    <div className="hr-toolbar" role="group" aria-label="ترتيب السجلّ">
      {opts.map((o) => {
        const active = sort?.key === o.key;
        return (
          <button
            key={o.key}
            type="button"
            className={`filter-pill${active ? ' on' : ''}`}
            aria-pressed={active}
            onClick={() => onCycle(o.key)}
          >
            {o.label}
            {active && (
              <span className="hr-sort-glyph" aria-hidden="true">
                <Icon icon={sort!.dir === 'asc' ? ChevronUp : ChevronDown} size={16} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Which course a roll call opens on: today's lecture that started last, or
 *  the first one still to come; with no lecture today, the first course. The
 *  list is newest first: only its first term is considered (an earlier term
 *  keeps its weekly slots), and a shared start time goes to the newer course. */
function rollCallOffering(
  offerings: ReadonlyArray<{ id: string; term: string; schedule?: ReadonlyArray<{ dayOfWeek: number; startTime: string }> }>,
  now: Date,
): string {
  const today = tripoliWeekday(now);
  const clock = tripoliTime(now);
  const slots = offerings
    .filter((o) => o.term === offerings[0]?.term)
    .flatMap((o) => (o.schedule ?? []).filter((s) => s.dayOfWeek === today).map((s) => ({ id: o.id, start: s.startTime })))
    .sort((a, b) => a.start.localeCompare(b.start));
  const latest = slots.filter((s) => s.start <= clock).pop()?.start;
  return (slots.find((s) => s.start === latest) ?? slots[0])?.id ?? offerings[0]?.id ?? '';
}

export function AttendancePage() {
  const words = useTenantWords();
  const offsQ = useTeacherOfferings();
  const offerings = offsQ.data ?? [];
  const [searchParams] = useSearchParams();
  const [offeringId, setOfferingId] = useState<string>(() => searchParams.get('offering') ?? '');
  /* Chosen once, when the courses arrive: the sheet must not switch courses
   * under the teacher's marks when the next lecture's start time passes. */
  const [opening, setOpening] = useState('');
  if (!opening && offerings.length > 0) setOpening(rollCallOffering(offerings, new Date()));
  const effectiveOfferingId = offerings.some((o) => o.id === offeringId)
    ? offeringId
    : offerings.some((o) => o.id === opening) ? opening : offerings[0]?.id || '';
  const stuQ = useTeacherStudents(effectiveOfferingId || undefined);
  const record = useRecordAttendance();

  // 15-h P1-6: default = the client-local day (never the UTC slice —
  // between 00:00 and ~02:00 Libya time that is yesterday's date).
  const [date, setDate] = useState<string>(() => localDayKey(new Date()));
  const [dateError, setDateError] = useState<string | null>(null);
  /* The sheet shows the saved session of this (offering, date) with the
   * teacher's edits on top. `topicEdit === null` means "not edited". */
  const attQ = useOfferingAttendance(effectiveOfferingId || undefined);
  const saved = date ? attQ.data?.find((s) => s.date.slice(0, 10) === date) : undefined;
  const [topicEdit, setTopic] = useState<string | null>(null);
  const [statusByStudent, setStatusByStudent] = useState<Record<string, AttStatus>>({});
  const topic = topicEdit ?? saved?.topic ?? '';
  const savedByStudent = useMemo(
    () => new Map(saved?.records.map((r) => [r.studentId, r])),
    [saved],
  );
  const statusOf = useCallback(
    (studentId: string): AttStatus =>
      statusByStudent[studentId] ?? savedByStudent.get(studentId)?.status ?? 'PRESENT',
    [statusByStudent, savedByStudent],
  );
  // Until the saved sessions are read, a save could erase one unseen.
  const sheetUnread = !!effectiveOfferingId && (attQ.isPending || attQ.isError);
  // Dated sessions exist only for provider runs; term courses get an empty list.
  const sessionsQ = useRunSessions(effectiveOfferingId);
  const [rollDirty, setRollDirty] = useState(false); // switching course would drop the marks
  // Until they are read, today may be a session day: no date sheet yet.
  const runUnread = !!effectiveOfferingId && (sessionsQ.isPending || sessionsQ.isError);
  const substituteQ = useSubstituteSessions();
  const substitute = Array.isArray(substituteQ.data) ? substituteQ.data : [];
  const sessions = Array.isArray(sessionsQ.data) ? sessionsQ.data.filter((s) => !s.cancelledAt) : [];
  const scheduledDay = sessions.some((s) => s.startsAt.slice(0, 10) === date); // UTC day, as the server reads it

  const students = useMemo(() => stuQ.data ?? [], [stuQ.data]);
  const offering = offerings.find((o) => o.id === effectiveOfferingId) ?? null;

  const counts = useMemo(() => {
    let p = 0, l = 0, a = 0, e = 0;
    for (const s of students) {
      const st = statusOf(s.studentId);
      if (st === 'PRESENT') p++;
      else if (st === 'LATE') l++;
      else if (st === 'ABSENT') a++;
      else if (st === 'EXCUSED') e++;
    }
    return { p, l, a, e, total: students.length };
  }, [students, statusOf]);

  /* 5-C3 (A9 P1-3): the offerings query was never gated — while it
     loaded (and when it failed) the select said «— لا توجد مقرّرات —»
     and the roster card a false «لا توجد مقرّرات»: a teacher with a
     dead request was told they have no courses, with no retry. Same
     two-branch gate as TeacherSchedulePage (:106-107), shape-matched
     to this page (session form card + roster list). */
  /* r351 A2 (Q3): the subtitle trimmed to the one semantic that isn't
     visible on the page (a re-save overwrites that date's single
     record); the restating first half retired. */
  if (offsQ.isPending) {
    return (
      <div className="page teacher-attendance-workspace">
        <PageHeader icon={UserCheck}
          title="الحضور والغياب"
          subtitle="سجلّ واحد لكلّ تاريخ." keepSubtitle
        />
        <CardSkeleton lines={3} />
        <ListSkeleton rows={5} />
      </div>
    );
  }
  if (offsQ.isError) {
    return (
      <div className="page teacher-attendance-workspace">
        <PageHeader icon={UserCheck}
          title="الحضور والغياب"
          subtitle="سجلّ واحد لكلّ تاريخ." keepSubtitle
        />
        <ErrorState error={offsQ.error} onRetry={() => void offsQ.refetch()} />
      </div>
    );
  }

  // The editor stays usable while saving. A response confirms only the submitted roll call.
  const savedRollCall = record.isSuccess ? record.variables : undefined;
  const savedStatuses = new Map(savedRollCall?.records.map(({ studentId, status }) => [studentId, status]));
  const savedCurrentRollCall = savedRollCall !== undefined
    && savedRollCall.offeringId === effectiveOfferingId
    && savedRollCall.date.slice(0, 10) === date
    && (savedRollCall.topic || undefined) === (topic || undefined)
    && savedStatuses.size === students.length
    && students.every(({ studentId }) => savedStatuses.get(studentId) === statusOf(studentId));

  const onSave = () => {
    if (!effectiveOfferingId || students.length === 0 || sheetUnread || runUnread || scheduledDay) return;
    // 15-h P1-6: a cleared <input type="date"> yields '' — new Date('')
    // is an Invalid Date whose toISOString() would throw inside this
    // handler (the save silently did nothing). Block with an inline
    // Arabic message instead; the wire value stays a UTC-midnight ISO.
    if (!date) {
      setDateError('حدّد تاريخ الجلسة قبل الحفظ.');
      return;
    }
    setDateError(null);
    record.mutate({
      offeringId: effectiveOfferingId,
      date: new Date(date).toISOString(),
      topic: topic || (saved?.topic ? '' : undefined),
      records: students.map((s) => ({
        studentId: s.studentId,
        status: statusOf(s.studentId),
        notes: savedByStudent.get(s.studentId)?.notes ?? undefined,
      })),
    });
  };

  return (
    /* R305 DS: .hr-scope declares the ember tokens + §A tqd- deltas. */
    <div className="hr-scope">
    <div className="page teacher-attendance-workspace">
      <PageHeader icon={UserCheck}
        title="الحضور والغياب"
        subtitle="سجلّ واحد لكلّ تاريخ." keepSubtitle
        brow={words.provider ? 'المدرّب · الحضور' : 'عضو هيئة التدريس · الحضور'}
        actions={
          <button
            type="button"
            /* R305 DS: the ONE ember-flavored primary action of the
             * page — the save is the session's whole point.
             * R341 D8 — re-keyed to the accent register (.btn.accent,
             * the pattern-library primary voice the rebuilt pages
             * speak; the hr-cta ember ring stays). */
            className="btn primary"
            onClick={onSave}
            disabled={!effectiveOfferingId || students.length === 0 || record.isPending || sheetUnread || runUnread || scheduledDay}
          >
            {record.isPending ? 'جارٍ الحفظ…' : saved ? 'تحديث السجلّ' : 'حفظ السجلّ'}
          </button>
        }
      />

      {/* R359 (A3 · W2-c) — the roll-call sheet: [01] SESSION carries
          the session facts; the roster + the live session stats ride
          the 7:5 split as [02]/[03]. */}
      {substituteQ.isError && (
        <ErrorState error={substituteQ.error} onRetry={() => void substituteQ.refetch()} />
      )}
      {substitute.length > 0 && (
        <SheetSection title="جلسات أُسندت إليك بديلاً">
          <TrainerSessions sessions={substitute} />
        </SheetSection>
      )}

      <SheetSection title="الجلسة" className="tpg-session">
        <div className="form-row-3">
          <FormField
            label={words.provider ? 'الدورة' : 'المقرّر'}
            hint={rollDirty
              ? words.provider ? 'احفظ حضور الجلسة أو ارجع منه قبل تغيير الدورة.' : 'احفظ حضور الجلسة أو ارجع منه قبل تغيير المقرّر.'
              : offering ? <>المحدَّد: <bdi dir="ltr">{offering.course.code}</bdi> · <bdi>{offering.term}</bdi></> : undefined}
          >
            {/* r416: the attendance sheet is one record per (offering,
                date) — the backend's `@@unique([offeringId, date])` upsert
                replaces the whole session. Marks picked for another
                offering (or another day) used to leak into the new
                session's payload and silently pre-decide students' status
                — the roster resets on both switches now. */}
            <select
              className="input"
              value={effectiveOfferingId}
              disabled={rollDirty}
              onChange={(e) => {
                setOfferingId(e.target.value);
                setStatusByStudent({});
                setTopic(null);
              }}
            >
              {offerings.length === 0 && <option value="">{words.provider ? '— لا توجد دورات —' : '— لا توجد مقرّرات —'}</option>}
              {offerings.map((o) => (
                <option key={o.id} value={o.id}>{o.course.name} ({o.course.code} · {o.term})</option>
              ))}
            </select>
          </FormField>
          {/* The hint sits OUTSIDE the label — a wrapping label would
              fold the hint into the input's accessible name (the
              15-h test suite pins the name to «تاريخ الجلسة»). */}
          <FormField
            label="تاريخ الجلسة"
            id="att-date"
            hint={date
              /* Local-noon anchor: a bare YYYY-MM-DD parses as UTC
               * midnight and would echo the previous day west of
               * Greenwich; the teacher picked a calendar DAY. */
              ? <>المحدَّد: {formatDateWithYearAr(`${date}T12:00:00`)}</>
              : 'اختر التاريخ من تقويم الحقل. ترتيب الصيغة داخل الحقل يتبع إعدادات المتصفح.'}
          >
            <input
              type="date"
              className="input"
              dir="ltr"
              value={date}
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? 'att-date-error' : undefined}
              onChange={(e) => {
                setDate(e.target.value);
                setDateError(null);
                /* r416: same per-session contract as the offering switch —
                   marks belong to (offering, date). */
                setStatusByStudent({});
                setTopic(null);
              }}
            />
          </FormField>
          <FormField label="الموضوع (اختياريّ)">
            <input type="text" className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="مثال: مقدّمة في UML" />
          </FormField>
        </div>
        {dateError && (
          <div id="att-date-error" className="form-feedback fail tpg-feedback" role="alert">
            <Icon icon={AlertTriangle} size={16} />
            <span className="flex-1">{dateError}</span>
          </div>
        )}
        {attQ.isError && (
          <ErrorState error={attQ.error} onRetry={() => void attQ.refetch()} />
        )}
        {sessionsQ.isError && (
          <ErrorState error={sessionsQ.error} onRetry={() => void sessionsQ.refetch()} />
        )}
        {scheduledDay && (
          <p className="hr-note" role="status">
            لهذا اليوم جلسة مجدولة. خذ الحضور من الجلسة في قائمة «جلسات الدفعة».
          </p>
        )}
        {saved && !scheduledDay && (
          <p className="hr-note" role="status">
            لهذا التاريخ سجلّ محفوظ، والعلامات المعروضة منه. الحفظ يحدّثه.
          </p>
        )}
      </SheetSection>

      {sessions.length > 0 && (
        <SheetSection title="جلسات الدفعة">
          <TrainerSessions key={effectiveOfferingId} offeringId={effectiveOfferingId} sessions={sessions} onDirtyChange={setRollDirty} />
        </SheetSection>
      )}

      {!!effectiveOfferingId && sessionsQ.isPending && <ListSkeleton rows={5} />}
      <div className="grid-2-1 attendance-records" style={runUnread || scheduledDay ? { display: 'none' } : undefined}>
        <SheetSection
          title={offering ? words.provider ? `متدرّبو ${offering.course.name}` : `طلاب ${offering.course.name}` : words.provider ? 'المتدرّبون' : 'الطلاب'}
          pad="tight"
        >
          {!effectiveOfferingId ? (
            <EmptyState title={words.provider ? 'لا توجد دورات' : 'لا توجد مقرّرات'} description="" illustration="empty-courses" />
          ) : stuQ.isPending ? (
            <ListSkeleton rows={5} />
          ) : stuQ.isError ? (
            <ErrorState error={stuQ.error} onRetry={() => stuQ.refetch()} />
          ) : students.length === 0 ? (
            /* r351 A2 (Q3): empty-state prose retired — the title speaks. */
            <EmptyState title={words.provider ? 'لا يوجد متدرّبون' : 'لا يوجد طلاب'} description="" illustration="empty-list" />
          ) : (
            <div className="flex-col gap-2">
              {/* 4C-c: the sticky session summary — present/late/absent/
                  excused counts in mono tabular numerals ride above the
                  roster while it scrolls (the save button stays in the
                  page header; this line is the live truth of the sheet). */}
              {/* R304: each count carries its status tone — the strip reads
                  as a legend (حاضر أخضر، متأخّر كهرماني، غائب أحمر، بعذر
                  نحاسي) without comparing numbers. */}
              <div className="tpg-att-summary" role="status" aria-label="ملخّص الجلسة الحاليّ">
                <span className="tpg-att-summary-item" data-tone="success">
                  <span className="tpg-att-summary-label">حاضر</span>
                  <span className="tpg-att-summary-value">{formatNum(counts.p)}</span>
                </span>
                <span className="tpg-att-summary-item" data-tone="warning">
                  <span className="tpg-att-summary-label">متأخّر</span>
                  <span className="tpg-att-summary-value">{formatNum(counts.l)}</span>
                </span>
                <span className="tpg-att-summary-item" data-tone="danger">
                  <span className="tpg-att-summary-label">غائب</span>
                  <span className="tpg-att-summary-value">{formatNum(counts.a)}</span>
                </span>
                <span className="tpg-att-summary-item" data-tone="brand">
                  <span className="tpg-att-summary-label">بعذر</span>
                  <span className="tpg-att-summary-value">{formatNum(counts.e)}</span>
                </span>
              </div>
              {students.map((s) => {
                const status = statusOf(s.studentId);
                return (
                  <div key={s.studentId} className="list-row tpg-att-row">
                    <UserAvatar
                      initials={s.avatarInitials ?? s.name.split(' ').map((p) => p[0]).join('').slice(0, 2)}
                      color={s.avatarColor ?? undefined}
                      size={32}
                    />
                    <div className="list-row-body">
                      <div className="list-row-title">{s.name}</div>
                      <div className="list-row-sub font-mono"><bdi>{s.universityId}</bdi></div>
                    </div>
                    <div className="tpg-att-toggles" role="group" aria-label={`حضور ${s.name}`}>
                      {ATT_OPTIONS.map((opt) => {
                        const on = status === opt.v;
                        return (
                          <button
                            key={opt.v}
                            type="button"
                            className={`att-toggle${on ? ' on' : ''}`}
                            data-tone={opt.tone}
                            aria-pressed={on}
                            onClick={() => setStatusByStudent({ ...statusByStudent, [s.studentId]: opt.v })}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SheetSection>

        <SheetSection title="إحصائيّات الجلسة">
          {/* A6 P2 (22-a): the stats section mirrors the roster's state —
              never four fake 0% bars while nothing is loaded. Empty
              buckets dim instead of painting full-weight zero tracks
              (the old "barely visible grey … looks like a rendering
              bug" VLM verdict). */}
          {!effectiveOfferingId ? (
            /* R305 DS: the honest hint rides the structured .hr-note
             * (was an inline-styled paragraph — r186 hygiene). */
            <p className="hr-note">{words.provider ? 'اختر دورة لعرض إحصائيّات جلساتها.' : 'اختر مقرّراً لعرض إحصائيّات جلساته.'}</p>
          ) : stuQ.isPending ? (
            <div className="flex-col gap-4" aria-busy="true" aria-live="polite">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} aria-hidden>
                  <div className="flex items-center justify-between" style={{ marginBlockEnd: 'var(--sp-2)' }}>
                    <Skeleton width={90} height={11} />
                    <Skeleton width={34} height={11} />
                  </div>
                  <Skeleton width="100%" height={6} rounded="var(--r-full)" />
                </div>
              ))}
            </div>
          ) : students.length === 0 ? (
            /* r351 A2 (Q3): empty-state prose retired — the title speaks. */
            <EmptyState icon={ClipboardCheck} title={words.provider ? 'لا متدرّبين في هذه الدورة بعد' : 'لا طلاب في هذا المقرّر بعد'} description="" illustration="empty-list" />
          ) : (
            <div className="flex-col gap-4">
              {/* R304: the honest dim rides a class now (was 4× inline
                  opacity/transition pairs). */}
              <div className={`tpg-att-stat${counts.p === 0 ? ' is-dim' : ''}`}>
                <ProgressBar value={counts.total > 0 ? Math.round((counts.p / counts.total) * 100) : 0} label={`الحضور (${counts.p})`} color="var(--success)" />
              </div>
              <div className={`tpg-att-stat${counts.l === 0 ? ' is-dim' : ''}`}>
                <ProgressBar value={counts.total > 0 ? Math.round((counts.l / counts.total) * 100) : 0} label={`التأخّر (${counts.l})`} color="var(--warning)" />
              </div>
              <div className={`tpg-att-stat${counts.a === 0 ? ' is-dim' : ''}`}>
                <ProgressBar value={counts.total > 0 ? Math.round((counts.a / counts.total) * 100) : 0} label={`الغياب (${counts.a})`} color="var(--danger)" />
              </div>
              {/* بعذر counts out of the session total (same denominator as
                  the other bars) — the analytics KPI keeps its own
                  EXCUSED-excluded math server-side. The 4th categorical
                  data color rides the sky info family (brand rule: the
                  royal accent is the primary signal, not a data series). */}
              <div className={`tpg-att-stat${counts.e === 0 ? ' is-dim' : ''}`}>
                <ProgressBar value={counts.total > 0 ? Math.round((counts.e / counts.total) * 100) : 0} label={`بعذر (${counts.e})`} color="var(--terminal-secondary)" />
              </div>
            </div>
          )}
          {record.isError && (
            <div className="form-feedback fail tpg-feedback" role="alert">
              <Icon icon={AlertTriangle} size={16} />
              <span className="flex-1">
                {apiErrorMessage(record.error, 'تعذَّر حفظ سجلّ الحضور.')} أعد المحاولة بالضغط على «حفظ السجلّ».
              </span>
            </div>
          )}
          {savedCurrentRollCall && (
            <div className="form-feedback ok tpg-feedback" role="status">
              <Icon icon={CheckCircle2} size={16} />
              <span>تمّ حفظ سجلّ الحضور لهذا التاريخ.</span>
            </div>
          )}
        </SheetSection>
      </div>
    </div>
    </div>
  );
}

/* r365 loading-closure — the picker pages' first paint mirrors the
 * resolved anatomy's opening datum: the KpiBand's sg-kpis cells
 * (index/caption · numeral · label), so the data-land swap doesn't
 * move. Same skeleton register the DataSheet loading state speaks. */
function KpiBandSkeleton({ cells = 4 }: { cells?: number }) {
  return (
    <div className="sg-kpis" aria-busy="true" aria-live="polite">
      {Array.from({ length: cells }, (_, i) => (
        <div key={i} className="sg-kpi" aria-hidden="true">
          <Skeleton width={64} height={11} />
          <Skeleton width={92} height={34} />
          <Skeleton width={110} height={11} />
        </div>
      ))}
    </div>
  );
}

export function GradesPage() {
  const words = useTenantWords();
  const { offsQ, offerings, effectiveOfferingId, setOfferingId, offering } = useOfferingPicker();
  const stuQ = useTeacherStudents(effectiveOfferingId || undefined);
  const analytics = useOfferingAnalytics(effectiveOfferingId || undefined);
  /* R304: client-side column sorting on the read table — a view control
     over the already-fetched roster (the wire order stays the default). */
  const [sort, setSort] = useState<RosterSort | null>(null);
  const sortedStudents = useMemo(
    () => sortRoster(stuQ.data ?? [], sort),
    [stuQ.data, sort],
  );
  const cycleSort = useCallback((key: RosterSortKey) => {
    setSort((cur) => cycleRosterSort(cur, key));
  }, []);

  /* 5-C3 (A9 P1-3): gate the offerings query — during load AND on
     error this page rendered the false «اختر مقرّراً» empty plus a
     select claiming «— لا توجد مقرّرات —». Skeleton shaped like the
     table that lands; retry on failure. */
  if (offsQ.isPending) {
    return (
      <div className="page teacher-grades-workspace">
        {/* r351 A2 (Q3): header subtitle retired — the table explains itself. */}
        <PageHeader icon={BadgeCheck} title={words.provider ? 'درجات المتدرّبين' : 'درجات الطلاب'} />
        <TableSkeleton rows={5} cols={5} />
        <KpiBandSkeleton cells={4} />
      </div>
    );
  }
  if (offsQ.isError) {
    return (
      <div className="page teacher-grades-workspace">
        <PageHeader icon={BadgeCheck} title={words.provider ? 'درجات المتدرّبين' : 'درجات الطلاب'} />
        <ErrorState error={offsQ.error} onRetry={() => void offsQ.refetch()} />
      </div>
    );
  }

  /* R359 (A3 · W2-c) — the read-side ledger columns: the name, the mono
   * university id, the mono tabular grade/attendance percentages (bdi —
   * the Latin % stays stable inside the RTL cell), and the ONE grade
   * taxonomy (gradeBand, 22-a) as a hairline flag — the same label this
   * student wears on /students and the same bucket /performance counts. */
  const gradesColumns: DataSheetColumn<TeacherStudentRow>[] = [
    {
      key: 'name',
      label: words.provider ? 'المتدرّب' : 'الطالب',
      render: (s) => <span className="sg-cell-title">{s.name}</span>,
    },
    {
      key: 'universityId',
      label: words.provider ? 'رقم المتدرّب' : 'الرقم الجامعيّ',
      mono: true,
      render: (s) => <bdi>{s.universityId}</bdi>,
    },
    {
      key: 'avg',
      label: 'متوسّط الدرجات',
      numeric: true,
      /* r421-F2 — the score reads as a heat cell (band-tinted wash, the
         numeral unchanged): the eye finds the weak row before the chip. */
      render: (s) => {
        const grade = recordedGrade(s.avgGrade, s);
        return grade === null ? <MetricUnavailable metric="grade" known={!!s.metricEvidence} /> : (
          <bdi className="tpg-grade-value" data-band={gradeBand(grade).color}>{formatPctValue(grade)}</bdi>
        );
      },
    },
    {
      key: 'att',
      label: 'الحضور المسجّل',
      numeric: true,
      render: (s) => <MetricValue metric="attendance" value={observedAttendance(s)} known={!!s.metricEvidence} />,
    },
    {
      key: 'band',
      label: 'التقدير',
      render: (s) => {
        const grade = recordedGrade(s.avgGrade, s);
        if (grade === null) return <span className="text-muted">لا تقدير</span>;
        const band = gradeBand(grade);
        return <span className="sg-flag" data-tone={BAND_FLAG_TONE[band.color]}>{band.label}</span>;
      },
    },
  ];

  const roster = stuQ.data ?? [];
  const graded = roster.flatMap((s) => {
    const grade = recordedGrade(s.avgGrade, s);
    return grade === null ? [] : [grade];
  });
  const avgMean = graded.length ? Math.round((graded.reduce((sum, grade) => sum + grade, 0) / graded.length) * 10) / 10 : 0;
  const observedPct = analytics.isError ? null : observedAttendance(analytics.data);
  const gradeEmpty = roster.some((s) => !s.metricEvidence) ? 'الدرجات غير متاحة' : 'لا درجات مسجّلة';
  const attendanceEmpty = analytics.data?.metricEvidence ? 'لا سجلات حضور' : 'الحضور غير متاح';
  const passingCount = graded.filter((grade) => grade >= 50).length;

  return (
    /* R305 DS: .hr-scope declares the ember tokens + §A tqd- deltas. */
    <div className="hr-scope">
    <div className="page teacher-grades-workspace">
      <PageHeader icon={BadgeCheck}
        title={words.provider ? 'درجات المتدرّبين' : 'درجات الطلاب'}
        /* r351 A2 (Q3): header subtitle retired — the table explains itself. */
        brow={words.provider ? 'المدرّب · الدرجات' : 'عضو هيئة التدريس · الدرجات'}
        actions={(
          <>
            {/* R341 D8 — the page's ONE primary action on the accent
             * register: a first-fold jump to the semester-entry card
             * (the write half the read table above feeds). */}
            <a href="#grade-entry" className="btn primary sm">إدخال الدرجات</a>
            <OfferingPickerSelect
              offerings={offerings}
              effectiveOfferingId={effectiveOfferingId}
              onChange={setOfferingId}
              label={words.provider ? 'الدورة' : 'المقرّر'}
            />
          </>
        )}
      />

      {/* R359 (A3 · W2-c) — the framed grade roster: [01] GRADE ROSTER,
          the R304 sort control on the head rule, the DataSheet as the
          body (pad=none — the ledger IS the body). */}
      <SheetSection
        title={offering ? `${offering.course.name} · ${offering.course.code}` : 'الدرجات'}
        aside={<RosterSortControl sort={sort} onCycle={cycleSort} />}
        pad="none"
      >
        {!effectiveOfferingId ? (
          /* r351 A2 (Q3): empty-state prose retired — the picker sits
           * directly above. */
          <EmptyState title={words.provider ? 'اختر دورة' : 'اختر مقرّراً'} description="" illustration="empty-courses" />
        ) : stuQ.isError ? (
          <div className="sg-pad-in">
            <ErrorState error={stuQ.error} onRetry={() => stuQ.refetch()} />
          </div>
        ) : (
          <DataSheet
            caption={words.provider ? 'درجات المتدرّبين' : 'درجات الطلاب'}
            columns={gradesColumns}
            rows={sortedStudents}
            loading={stuQ.isPending}
            empty={(
              /* r351 A2 (Q3): empty-state prose retired — the title speaks. */
              <EmptyState title={words.provider ? 'لا يوجد متدرّبون' : 'لا يوجد طلاب'} description="" illustration="empty-list" />
            )}
          />
        )}
      </SheetSection>

      {/* r180-F2: the real write half — replaces the retired
          «إدخال الدرجات الفصليّة قيد التطوير» card (the endpoint it
          disclaimed now has its consumer). */}
      <SemesterGradeEntry offeringId={effectiveOfferingId} studentsQ={stuQ} />

      <section aria-label="ملخّص درجات الشعبة">
        <KpiBand
          items={[
            {
              label: words.provider ? 'متدرّبو الدورة' : 'طلاب المقرّر',
              value: roster.length,
              empty: stuQ.isPending || stuQ.isError || !effectiveOfferingId,
            },
            {
              label: words.provider ? 'متوسّط المتدرّبين المُقيّمين' : 'متوسّط الطلاب المُقيّمين',
              value: avgMean,
              unit: '٪',
              delta: graded.length === 0 && !stuQ.isPending && !stuQ.isError ? gradeEmpty : undefined,
              empty: stuQ.isPending || stuQ.isError || graded.length === 0,
            },
            {
              label: 'الحضور في السجلات الأخيرة',
              value: observedPct ?? 0,
              unit: '٪',
              delta: analytics.isError ? 'تعذّر التحميل' : observedPct === null && !analytics.isPending ? attendanceEmpty : undefined,
              empty: observedPct === null,
            },
            {
              label: 'الناجحون (50 فأعلى)',
              value: passingCount,
              empty: stuQ.isPending || stuQ.isError || graded.length === 0,
            },
          ]}
        />
      </section>
    </div>
    </div>
  );
}

/* ─── r180-F2: semester-grade entry ─────────────────────────────────
 * POST /offerings/:id/grades (bulk upsert, 1..200 rows, keyed by
 * student × GradeKind) + GET /offerings/:id/grades for the prefills.
 * Contract mirrors the page's own grading forms: only the rows the
 * teacher actually filled ride the payload (empty rows are skipped,
 * never zeroed); a stored grade for the picked kind prefills its row
 * (the upsert overwrites score/maxScore/weight/feedback together, so
 * the column's scale is ADOPTED from the stored rows until the teacher
 * edits it — a re-save never rewrites a stored row's denominator by
 * accident); client-side validation speaks before the wire does. */
const GRADE_KIND_LABEL: Record<GradeKindFE, string> = {
  HOMEWORK: 'واجب',
  QUIZ_1: 'اختبار قصير 1',
  QUIZ_2: 'اختبار قصير 2',
  MIDTERM: 'نصفي',
  PROJECT: 'مشروع',
  FINAL: 'نهائي',
};
const GRADE_KINDS = Object.keys(GRADE_KIND_LABEL) as GradeKindFE[];

/** One student's unsaved edit — keyed `${kind}:${studentId}` so each
 *  kind's column keeps its own drafts when the teacher switches. */
type GradeDraft = { score: string; feedback: string };

function SemesterGradeEntry({
  offeringId,
  studentsQ,
}: {
  offeringId: string;
  studentsQ: ReturnType<typeof useTeacherStudents>;
}) {
  const words = useTenantWords();
  const gradesQ = useOfferingGrades(offeringId || undefined);
  const upsert = useUpsertOfferingGrades();

  const [kind, setKind] = useState<GradeKindFE>('HOMEWORK');
  const [maxScore, setMaxScore] = useState('100');
  const [weight, setWeight] = useState('10');
  /* False until the teacher edits the scale by hand — until then the
   * max/weight inputs adopt the stored rows' scale for the picked
   * kind (see the component header comment). */
  const [scaleTouched, setScaleTouched] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, GradeDraft>>({});
  const [saveScope, setSaveScope] = useState<{ offeringId: string; kind: GradeKindFE } | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  /* r424-F2 — the grid cursor: the [row, col] the keyboard is on.
     Score inputs (col 0) and feedback inputs (col 1) are the two
     editable columns; roving focus mirrors the cursor so arrows move
     the real caret (no tabindex black hole). */
  const [cursor, setCursor] = useState<[number, number]>([0, 0]);
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const students = useMemo(() => studentsQ.data ?? [], [studentsQ.data]);
  const pending = upsert.isPending;

  const existingByKind = useMemo(() => {
    const m = new Map<GradeKindFE, OfferingGradeRow[]>();
    for (const g of gradesQ.data ?? []) {
      const bucket = m.get(g.kind);
      if (bucket) bucket.push(g);
      else m.set(g.kind, [g]);
    }
    return m;
  }, [gradesQ.data]);

  /* The current column's stored rows — the prefill source. */
  const existingByStudent = useMemo(() => {
    const m = new Map<string, OfferingGradeRow>();
    for (const g of existingByKind.get(kind) ?? []) m.set(g.studentId, g);
    return m;
  }, [existingByKind, kind]);

  /* Scale adoption: when untouched, follow the stored rows of the
   * picked kind (or keep the current values when none exist — never
   * silently reset a hand-set scale). */
  useEffect(() => {
    if (scaleTouched) return;
    const rows = existingByKind.get(kind);
    if (rows && rows.length > 0) {
      setMaxScore(String(rows[0]!.maxScore));
      setWeight(String(rows[0]!.weight));
    }
  }, [kind, existingByKind, scaleTouched]);

  const draftKey = (k: GradeKindFE, studentId: string) => `${offeringId}:${k}:${studentId}`;

  /* r424-F2 — the per-student sparkline datum: the stored score share
     (score/maxScore) across kinds, oldest kind first — drawn with the
     same ramp the roster's heat cells speak, never invented data. */
  const sparkByStudent = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const kindKey of GRADE_KINDS) {
      for (const g of existingByKind.get(kindKey) ?? []) {
        const arr = m.get(g.studentId) ?? [];
        arr.push(g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0);
        m.set(g.studentId, arr);
      }
    }
    return m;
  }, [existingByKind]);

  /* r424-F2 — keyboard grid: plain arrows move the cell cursor (the
     physical key names the direction the eye sees — Down = next row,
     Right = previous column in RTL, Left = next column); Tab keeps
     its native walk (never trapped). Focus follows the cursor. */
  const moveCursor = useCallback((row: number, col: number) => {
    const nextRow = Math.max(0, Math.min(students.length - 1, row));
    const nextCol = Math.max(0, Math.min(1, col));
    setCursor([nextRow, nextCol]);
    const id = students[nextRow]?.studentId;
    if (id) inputRefs.current.get(`${nextCol === 0 ? 'score' : 'fb'}:${id}`)?.focus();
  }, [students]);

  const onGridKeyDown = (row: number, col: number) => (e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); moveCursor(row + 1, col); break;
      case 'ArrowUp': e.preventDefault(); moveCursor(row - 1, col); break;
      case 'ArrowRight': e.preventDefault(); moveCursor(row, col - 1); break;
      case 'ArrowLeft': e.preventDefault(); moveCursor(row, col + 1); break;
    }
  };

  /* The rows the payload would carry: an edit under the CURRENT kind
   * whose score or feedback is non-empty. Both-empty drafts (a
   * prefilled row the teacher cleared completely) drop out — the wire
   * never sees a zeroed row the teacher did not mean. */
  const dirtyRows = students.filter((s) => {
    const d = drafts[draftKey(kind, s.studentId)];
    return d !== undefined && (d.score.trim() !== '' || d.feedback.trim() !== '');
  });

  /* r430-F3 — paste-from-spreadsheet: a pasted TSV/CSV block
     (score[, feedback] per line) fills the roster starting at the
     cursor row. Tab-separated and comma-separated both parse; empty
     cells keep the existing draft so a partial paste never wipes. */
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const text = e.clipboardData?.getData('text/plain') ?? '';
    if (!text.trim()) return;
    const lines = text.trim().split(/\r?\n/);
    const rows = lines.map((line) => line.split(/\t|,/).map((c) => c.trim()));
    if (rows.length === 0 || rows.every((r) => r.every((c) => c === ''))) return;
    e.preventDefault();
    const startRow = cursor[0] ?? 0;
    setDrafts((prev) => {
      const next = { ...prev };
      rows.forEach((cols, i) => {
        const student = students[startRow + i];
        if (!student) return;
        const key = draftKey(kind, student.studentId);
        const score = cols[0] ?? '';
        const feedback = cols[1] ?? '';
        const existing = next[key];
        next[key] = {
          score: score !== '' ? score : (existing?.score ?? ''),
          feedback: feedback !== '' ? feedback : (existing?.feedback ?? ''),
        };
      });
      return next;
    });
  };

  const maxVal = Number(maxScore);
  const weightVal = Number(weight);
  const maxInvalid = maxScore.trim() === '' || Number.isNaN(maxVal)
    || !Number.isInteger(maxVal) || maxVal < 1 || maxVal > 100;
  const weightInvalid = weight.trim() === '' || Number.isNaN(weightVal)
    || !Number.isInteger(weightVal) || weightVal < 0 || weightVal > 100;

  // A fully cleared row is still an edit, even though it never goes on the wire.
  const hasViewDrafts = students.some((s) => drafts[draftKey(kind, s.studentId)] !== undefined);
  const savedInThisView = upsert.isSuccess && saveScope?.offeringId === offeringId
    && saveScope.kind === kind && !hasViewDrafts;

  const onSave = async () => {
    if (maxInvalid) {
      /* r395 round-0c #42 — the range operands ride the bidi isolation
         (the waṣl + digits reorder across the RTL boundary: «100g 1 و…»). */
      setFormError(`الدرجة العظمى عدد صحيح بين ${bidi('1')} و${bidi('100')}.`);
      return;
    }
    if (weightInvalid) {
      setFormError(`الوزن عدد صحيح بين ${bidi('0')} و${bidi('100')}.`);
      return;
    }
    if (dirtyRows.length === 0) {
      setFormError('أدخل درجة واحدة على الأقل. الصفوف الفارغة لا تُرسَل ولا تمسّ الدرجات المسجَّلة.');
      return;
    }
    if (dirtyRows.length > 200) {
      // gradesUpsertSchema caps the array at 200 — the roster can exceed it.
      setFormError('الحدّ الأقصى 200 درجة في الحفظة الواحدة. احفظ على دفعات.');
      return;
    }
    /* Per-row validation mirrors GradeSubmissionModal's copy: a valid
     * number, not negative, within the column's ceiling. */
    const errors: Record<string, string> = {};
    for (const s of dirtyRows) {
      const d = drafts[draftKey(kind, s.studentId)]!;
      const value = Number(d.score);
      if (d.score.trim() === '' || Number.isNaN(value)) errors[s.studentId] = 'أدخل درجة صحيحة.';
      else if (value < 0) errors[s.studentId] = 'لا يمكن أن تكون الدرجة سالبة.';
      else if (value > maxVal) errors[s.studentId] = `الدرجة يجب ألّا تتجاوز ${maxVal}.`;
    }
    setRowErrors(errors);
    if (Object.keys(errors).length > 0) {
      setFormError('صحّح الصفوف المعلَّمة قبل الحفظ.');
      return;
    }
    setFormError(null);
    const savedPayload = dirtyRows.map((s) => {
      const d = drafts[draftKey(kind, s.studentId)]!;
      return {
        studentId: s.studentId,
        kind,
        score: Number(d.score),
        maxScore: maxVal,
        weight: weightVal,
        feedback: d.feedback.trim() || undefined,
      };
    });
    const savedDrafts = dirtyRows.map(({ studentId }) => {
      const key = draftKey(kind, studentId);
      return [key, drafts[key]!] as const;
    });
    setSaveScope({ offeringId, kind });
    try {
      await upsert.mutateAsync({ offeringId, grades: savedPayload });
      // Remove only the acknowledged drafts, never a different or newer edit.
      setDrafts((current) => {
        const next = { ...current };
        for (const [key, draft] of savedDrafts) if (next[key] === draft) delete next[key];
        return next;
      });
      setRowErrors({});
      setFormError(null);
      setScaleTouched(false);
      toast.success(words.provider ? 'حُفظت الدرجات وستظهر لمتدرّبي الدورة فوراً.' : 'حُفظت الدرجات وستظهر لطلاب المقرّر فوراً.', {
        title: 'تمّ الحفظ',
        // Restoring a draft does not change the persisted grade or any newer edits.
        action: {
          label: 'تراجع',
          onClick: () => {
            setDrafts((current) => {
              const next = { ...current };
              for (const [key, draft] of savedDrafts) if (next[key] === undefined) next[key] = draft;
              return next;
            });
            toast.info('استُعيدت المسودّات التي لا توجد لها تعديلات أحدث. لم تُرسَل أيّ تعديلات.', { title: 'تراجع' });
          },
        },
      });
    } catch {
      // surfaced inline from upsert.isError below
    }
  };

  return (
    /* R359 (A3 · W2-c) — the write half joins the sheet register: the
     * [02] SEMESTER ENTRY frame, the dirty-count honest note + the
     * save verb on the head rule. The #grade-entry anchor target
     * stays (the header CTA jumps here). */
    <div id="grade-entry">
    <SheetSection
      title="إدخال الدرجات الفصليّة"
      /* r351 A2 (Q3): trimmed to the honest core — empty rows are never
       * sent; the prefill sentence retired (the table shows it). */
      aside={(
        <>
          <span className="sg-label grade-entry-row-status" data-dirty={dirtyRows.length > 0 || undefined}>
            {dirtyRows.length > 0
              ? countAr(dirtyRows.length, ['صف واحد غير محفوظ', 'صفان غير محفوظان', 'صفوف غير محفوظة', 'صفاً غير محفوظاً'])
              : 'الصفوف الفارغة لا تُرسَل.'}
          </span>
          <button
            type="button"
            /* R305 DS: the section's ONE ember-flavored primary.
             * R341 D8 — accent register (the pattern-library primary). */
            className="btn accent hr-cta"
            onClick={() => void onSave()}
            disabled={pending || !offeringId || students.length === 0}
          >
            {pending ? 'جارٍ الحفظ…' : 'حفظ الدرجات'}
          </button>
        </>
      )}
    >
      {/* A real <form> — Enter in any score field saves (the
          GradeSubmissionModal / AssignmentFormModal contract). */}
      <form onSubmit={(e) => { e.preventDefault(); void onSave(); }} noValidate>
        <div className="form-row-3">
          <FormField label="نوع التقييم">
            <select
              className="input"
              value={kind}
              onChange={(e) => setKind(e.target.value as GradeKindFE)}
              disabled={pending}
            >
              {GRADE_KINDS.map((k) => (
                <option key={k} value={k}>{GRADE_KIND_LABEL[k]}</option>
              ))}
            </select>
          </FormField>
          <FormField
            label="الدرجة العظمى"
            /* r351 A2 (Q3): hint trimmed to the constraint — the
             * scale-adoption aside retired. */
            hint={`بين ${bidi('1')} و${bidi('100')}`}
            error={formError && maxInvalid ? formError : undefined}
          >
            <input
              type="number"
              className="input"
              min={1}
              max={100}
              step={1}
              value={maxScore}
              onChange={(e) => { setMaxScore(e.target.value); setScaleTouched(true); }}
              disabled={pending}
            />
          </FormField>
          <FormField
            label="الوزن (% من الدرجات)"
            error={formError && !maxInvalid && weightInvalid ? formError : undefined}
          >
            <input
              type="number"
              className="input"
              min={0}
              max={100}
              step={1}
              value={weight}
              onChange={(e) => { setWeight(e.target.value); setScaleTouched(true); }}
              disabled={pending}
            />
          </FormField>
        </div>
        <p className="hr-note tpg-grid-hint">الأسهم تنقّل بين الخلايا · Enter يحفظ الكلّ</p>

        {!offeringId ? (
          /* r351 A2 (Q3): empty-state prose retired — the picker sits
           * directly above. */
          <EmptyState title={words.provider ? 'اختر دورة' : 'اختر مقرّراً'} description="" illustration="empty-courses" />
        ) : studentsQ.isPending ? (
          <TableSkeleton rows={5} cols={3} />
        ) : studentsQ.isError ? (
          <ErrorState error={studentsQ.error} onRetry={() => studentsQ.refetch()} />
        ) : students.length === 0 ? (
          /* r351 A2 (Q3): empty-state prose retired — the title speaks. */
          <EmptyState title={words.provider ? 'لا يوجد متدرّبون' : 'لا يوجد طلاب'} description="" illustration="empty-list" />
        ) : gradesQ.isPending ? (
          <TableSkeleton rows={4} cols={3} />
        ) : gradesQ.isError ? (
          <ErrorState error={gradesQ.error} onRetry={() => gradesQ.refetch()} />
        ) : (
          /* 4C-c: the ledger scrollport — .table-wrap.sticky pins the
              header row while the roster scrolls (the shared opt-in).
              The table keeps the shared .tbl-stack DOM: desktop rows,
              mobile row-cards off the same data-label attributes. */
          <div className="table-wrap sticky" onPaste={handlePaste}>
            <table className="table tbl-stack tpg-grade-table">
              <thead>
                <tr>
                  <th scope="col">{words.provider ? 'المتدرّب' : 'الطالب'}</th>
                  <th scope="col">{`الدرجة (من 0 إلى ${maxInvalid ? 100 : maxVal})`}</th>
                  <th scope="col">{words.provider ? 'ملاحظات للمتدرّب (اختياري)' : 'ملاحظات للطالب (اختياري)'}</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, ri) => {
                  const d = drafts[draftKey(kind, s.studentId)];
                  const existing = existingByStudent.get(s.studentId);
                  /* r424-F2 — the live share under the cursor MAX: what
                     this row's score means right now (band wash, calm). */
                  const liveScore = d?.score ?? (existing !== undefined ? String(existing.score) : '');
                  const liveNum = Number(liveScore);
                  const livePct = liveScore.trim() !== '' && !Number.isNaN(liveNum) && maxVal > 0
                    ? Math.round((liveNum / maxVal) * 100)
                    : null;
                  /* Draft wins over the stored prefill; the first
                   * keystroke captures the prefill into the draft so
                   * editing feedback alone re-sends the stored score. */
                  const scoreValue = d ? d.score : existing !== undefined ? String(existing.score) : '';
                  const feedbackValue = d ? d.feedback : existing?.feedback ?? '';
                  const err = rowErrors[s.studentId];
                  const errId = `grade-row-err-${s.studentId}`;
                  return (
                    <tr key={s.studentId} data-cursor-row={cursor[0] === ri ? '' : undefined}>
                      <td className="tbl-strong" data-label={words.provider ? 'المتدرّب' : 'الطالب'}>
                        <div>{s.name}</div>
                        <div className="text-xs text-muted font-mono"><bdi>{s.universityId}</bdi></div>
                        {(sparkByStudent.get(s.studentId)?.length ?? 0) >= 2 && (
                          <span className="tpg-spark" role="img" aria-label={`مسار الدرجات المسجَّلة: ${sparkByStudent.get(s.studentId)!.join('٪، ')}٪`}>
                            {sparkByStudent.get(s.studentId)!.map((v, i) => (
                              <i key={i} style={{ blockSize: `${Math.max(12, Math.min(100, v))}%` }} />
                            ))}
                          </span>
                        )}
                      </td>
                      <td data-label="الدرجة">
                        <input
                          type="number"
                          className="input input-narrow"
                          ref={(el) => {
                            if (el) inputRefs.current.set(`score:${s.studentId}`, el);
                            else inputRefs.current.delete(`score:${s.studentId}`);
                          }}
                          placeholder={`0 – ${maxInvalid ? 100 : maxVal}`}
                          min={0}
                          max={maxInvalid ? 100 : maxVal}
                          step="any"
                          inputMode="decimal"
                          aria-label={`درجة ${s.name} (من 0 إلى ${maxInvalid ? 100 : maxVal})`}
                          value={scoreValue}
                          aria-invalid={err ? true : undefined}
                          aria-describedby={err ? errId : undefined}
                          disabled={pending}
                          onFocus={() => setCursor([ri, 0])}
                          onKeyDown={onGridKeyDown(ri, 0)}
                          onChange={(e) => setDrafts({
                            ...drafts,
                            [draftKey(kind, s.studentId)]: { score: e.target.value, feedback: feedbackValue },
                          })}
                        />
                        {livePct !== null && (
                          <span className="tpg-live-share" data-band={gradeBand(livePct).color} dir="ltr">{formatPctValue(livePct, 0)}</span>
                        )}
                        {err && (
                          <p id={errId} className="form-field-error" role="alert" style={{ marginBlockStart: 'var(--sp-1)' }}>
                            {err}
                          </p>
                        )}
                      </td>
                      <td data-label={words.provider ? 'ملاحظات للمتدرّب (اختياري)' : 'ملاحظات للطالب (اختياري)'}>
                        <input
                          type="text"
                          className="input"
                          ref={(el) => {
                            if (el) inputRefs.current.set(`fb:${s.studentId}`, el);
                            else inputRefs.current.delete(`fb:${s.studentId}`);
                          }}
                          placeholder={words.provider ? 'ملاحظة قصيرة تصل المتدرّب مع الدرجة…' : 'ملاحظة قصيرة تصل الطالب مع الدرجة…'}
                          aria-label={words.provider ? `ملاحظة للمتدرّب ${s.name}` : `ملاحظة للطالب ${s.name}`}
                          maxLength={2000}
                          value={feedbackValue}
                          disabled={pending}
                          onFocus={() => setCursor([ri, 1])}
                          onKeyDown={onGridKeyDown(ri, 1)}
                          onChange={(e) => setDrafts({
                            ...drafts,
                            [draftKey(kind, s.studentId)]: { score: scoreValue, feedback: e.target.value },
                          })}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {formError && (
          <div className="form-feedback fail" role="alert" style={{ marginBlockStart: 'var(--sp-3)' }}>
            <Icon icon={AlertTriangle} size={16} />
            <span className="flex-1">{formError}</span>
          </div>
        )}
        {upsert.isError && (
          <div className="form-feedback fail" role="alert" style={{ marginBlockStart: 'var(--sp-3)' }}>
            <Icon icon={AlertTriangle} size={16} />
            <span className="flex-1">
              {apiErrorMessage(upsert.error, 'تعذَّر حفظ الدرجات. حاول مرة أخرى.')}
            </span>
          </div>
        )}
        {savedInThisView && (
          <div className="form-feedback ok" role="status" style={{ marginBlockStart: 'var(--sp-3)' }}>
            <Icon icon={CheckCircle2} size={16} />
            <span>تمّ حفظ الدرجات المسجَّلة في هذا النوع.</span>
          </div>
        )}
      </form>
    </SheetSection>
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

/* 4C-c: the material row's file-type mark — one Lucide icon per
 * MaterialType (PDF is the house default). Content-driven iconography,
 * same grammar as the type badge beside it. */
const MATERIAL_TYPE_ICON: Record<string, typeof FileText> = {
  PDF: FileText,
  PPT: Presentation,
  VIDEO: Video,
  DOC: FileText,
  ZIP: FileArchive,
  IMAGE: ImageIcon,
  OTHER: Paperclip,
};

/* ─── r144: add-material-by-URL — the backend's POST /offerings/:id/
 * materials contract (by-link, no multipart — AGENTS §5.6). Replaces
 * the old «قيد التطوير» dead-end card with the actual channel.
 * P3 adds the FILE mode: POST /offerings/:id/materials/file uploads a
 * real PDF (raw body, name/description/type on the query string) — now
 * the default channel; the by-link form below stays verbatim for every
 * non-PDF type. */
function MaterialFormModal({ onClose }: { onClose: () => void }) {
  const words = useTenantWords();
  const offerings = useTeacherOfferings();
  const create = useCreateMaterial();
  /* P3: the direct-PDF channel (file mode). */
  const uploadMaterial = useUploadMaterialFile();

  /* P3: two honest channels, one modal — «ملف PDF» (direct upload)
   * | «رابط خارجي» (the r144 by-link form). The Pill pair carries
   * aria-pressed (the house two-way switch idiom); switching clears the
   * other mode's stale inline validation. */
  const [mode, setMode] = useState<'file' | 'link'>('file');
  const [offeringId, setOfferingId] = useState('');
  const [name, setName] = useState('');
  /* True while the name field holds the auto-fill derived from the
   * picked file's name — replacing the file refreshes the derived name,
   * but a manual edit always wins (nameAuto flips off on first edit). */
  const [nameAuto, setNameAuto] = useState(false);
  const [type, setType] = useState<'PDF' | 'PPT' | 'VIDEO' | 'DOC' | 'ZIP' | 'IMAGE' | 'OTHER'>('PDF');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  /* r164-h: determinate upload progress (0–100) — fed by the mutation's
   * onUploadProgress (axios), reset on every submit attempt. */
  const [progress, setProgress] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const submissionInFlight = useRef(false);
  const pending = uploadMaterial.isPending || create.isPending;
  const changeMode = (next: typeof mode) => {
    if (pending || submissionInFlight.current) return;
    setMode(next);
    setValidationError(null);
  };
  const dirty = mode === 'file'
    ? name.trim() !== '' || description.trim() !== '' || file !== null
    : name.trim() !== '' || url.trim() !== '' || description.trim() !== '';
  const { requestClose, escapeLocked, guard } = useDiscardGuard({
    dirty,
    pending,
    onClose,
  });

  const list = offerings.data ?? [];
  const effectiveOfferingId = offeringId || list[0]?.id || '';

  const pickFile = (f: File | null) => {
    setFile(f);
    if (f && (name.trim() === '' || nameAuto)) {
      setName(f.name.replace(/\.pdf$/i, ''));
      setNameAuto(true);
    }
    /* r164-h: the pick guard — reject a wrong file the MOMENT it is
     * picked, not at submit: the same validatePdfFile mirror of the
     * server caps, with immediate inline feedback; a valid pick (or a
     * removal) clears a stale file error. */
    setValidationError(f ? validatePdfFile(f) : null);
  };
  /* Clearing the value lets the SAME file be re-picked afterwards — a
   * file input only fires change when its value actually differs. */
  const removeFile = () => {
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const saveMaterial = async () => {
    if (mode === 'file') {
      /* P3: honest client-side caps (PDF only, 20MB) BEFORE any request
       * leaves the browser — the mirror of the server's guards. Early
       * returns (not one chained ternary) so the picked file narrows to
       * File for the mutation payload below. */
      if (!effectiveOfferingId) { setValidationError(words.provider ? 'اختر الدورة أولاً.' : 'اختر المقرّر أولاً.'); return; }
      if (name.trim().length < 1) { setValidationError('اسم الملف مطلوب.'); return; }
      if (!file) { setValidationError('اختر ملف PDF للرفع.'); return; }
      const fileErr = validatePdfFile(file);
      if (fileErr) { setValidationError(fileErr); return; }
      setValidationError(null);
      setProgress(0);
      try {
        await uploadMaterial.mutateAsync({
          offeringId: effectiveOfferingId,
          name: name.trim(),
          description: description.trim() || undefined,
          file,
          /* r164-h: the byte-accurate bar — axios reports loaded/total,
           * the hook rounds to 0–100. */
          onUploadProgress: setProgress,
        });
        toast.success(words.provider ? 'أُضيف الملف إلى الدورة وسيظهر لمتدرّبيها فوراً.' : 'أُضيف الملف إلى المقرّر وسيظهر لطلابه فوراً.', { title: 'تمّت الإضافة' });
        onClose();
      } catch {
        // surfaced inline from uploadMaterial.isError below
      }
      return;
    }
    const err =
      !effectiveOfferingId ? words.provider ? 'اختر الدورة أولاً.' : 'اختر المقرّر أولاً.' :
      name.trim().length < 1 ? 'اسم الملف مطلوب.' :
      !/^https:\/\//.test(url.trim()) ? 'الرابط يجب أن يبدأ بـ https://' :
      null;
    setValidationError(err);
    if (err) return;
    try {
      await create.mutateAsync({
        offeringId: effectiveOfferingId,
        name: name.trim(),
        type,
        url: url.trim(),
        description: description.trim() || undefined,
      });
      toast.success(words.provider ? 'أُضيف الملف إلى الدورة وسيظهر لمتدرّبيها فوراً.' : 'أُضيف الملف إلى المقرّر وسيظهر لطلابه فوراً.', { title: 'تمّت الإضافة' });
      onClose();
    } catch {
      // surfaced inline from create.isError below
    }
  };

  const onSubmit = async () => {
    // Guard the event itself as well as the disabled controls: two submit
    // events can arrive before the mutation's pending render commits.
    if (pending || submissionInFlight.current) return;
    submissionInFlight.current = true;
    try {
      await saveMaterial();
    } finally {
      submissionInFlight.current = false;
    }
  };

  return (
    <Modal
      open
      onClose={requestClose}
      ariaLabel="إضافة مادة تعليمية"
      closeOnOverlayClick={!pending}
      closeOnEscape={!escapeLocked}
    >
      {/* R305 DS: the dialog mounts its own scope — §0's crisp press
          feedback + focus offset reach the modal's controls. */}
      <div className="hr-scope">
      <div className="modal-header">
        <div className="modal-title">إضافة مادة</div>
        <button type="button" className="icon-btn" onClick={requestClose} aria-label="إغلاق" disabled={pending}>
          <Icon icon={X} size={16} />
        </button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void onSubmit(); }} noValidate>
        <div className="modal-body">
          <fieldset
            className="flex items-center gap-2"
            aria-label="طريقة إضافة المادة"
            disabled={pending}
            style={{ border: 0, margin: 0, padding: 0, minInlineSize: 0 }}
          >
            <Pill
              on={mode === 'file'}
              icon={FileText}
              onClick={() => changeMode('file')}
            >
              ملف PDF
            </Pill>
            <Pill
              on={mode === 'link'}
              icon={ExternalLink}
              onClick={() => changeMode('link')}
            >
              رابط خارجي
            </Pill>
          </fieldset>

          <FormField label={words.provider ? 'الدورة' : 'المقرّر'} error={list.length === 0 ? words.provider ? 'لا توجد دورات مرتبطة بحسابك. تواصل مع إدارة المركز.' : 'لا توجد مقرّرات مرتبطة بحسابك. تواصل مع المسجل العام.' : undefined}>
            <select
              className="input"
              value={effectiveOfferingId}
              onChange={(e) => setOfferingId(e.target.value)}
              disabled={pending || list.length === 0}
            >
              {list.map((o) => (
                <option key={o.id} value={o.id}>
                  {/* r168c: <bdi> is invalid inside <option> (text-only
                      content — React validateDOMNesting warned live during
                      the assignment flow). Plain text; option rendering
                      ignores bidi isolation anyway. */}
                  {o.course.name} · {o.course.code}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="اسم المادة" error={validationError && name.trim().length < 1 ? validationError : undefined}>
            <input
              className="input"
              value={name}
              onChange={(e) => { setName(e.target.value); setNameAuto(false); }}
              placeholder='مثال: محاضرة الأسبوع الثالث. الشرائح'
              maxLength={200}
              disabled={pending}
            />
          </FormField>

          {mode === 'file' ? (
            <>
              <FormField
                label="ملف PDF"
                hint="ملفات PDF فقط، بحد أقصى 20 ميغابايت."
                error={validationError && name.trim().length >= 1 && effectiveOfferingId ? validationError : undefined}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="input upload-file-input"
                  accept="application/pdf,.pdf"
                  onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                  disabled={pending}
                />
              </FormField>
              {file && (
                <div className="upload-file-field">
                  <Icon icon={FileText} size={16} className="text-muted" />
                  <span className="upload-file-name" title={file.name}><bdi>{file.name}</bdi></span>
                  <button
                    type="button"
                    className="btn ghost sm upload-file-remove"
                    onClick={removeFile}
                    disabled={pending}
                  >
                    <Icon icon={X} size={16} />
                    إزالة الملف
                  </button>
                </div>
              )}
              {/* r164-h: the determinate upload bar — real bytes (axios
                  onUploadProgress → 0–100), live-announced so screen
                  readers hear the upload is moving. */}
              {mode === 'file' && uploadMaterial.isPending && (
                <div aria-live="polite">
                  <ProgressBar
                    value={progress}
                    showValue={false}
                    label={`جارٍ رفع الملف… ${formatPctValue(progress, 0)}`}
                    color="var(--accent)"
                  />
                </div>
              )}
              {/* Locked type — the upload route is PDF-only, so the type
                  select collapses to an honest static chip (no fake
                  choice of types this channel cannot take). */}
              <div className="form-field">
                <div className="form-field-label">النوع</div>
                <Pill icon={FileText}>PDF</Pill>
              </div>
            </>
          ) : (
            <>
              <FormField label="النوع">
                <select
                  className="input"
                  value={type}
                  onChange={(e) => setType(e.target.value as typeof type)}
                  disabled={pending}
                >
                  <option value="PDF">PDF</option>
                  <option value="PPT">PPT</option>
                  <option value="VIDEO">فيديو</option>
                  <option value="DOC">DOC</option>
                  <option value="ZIP">ZIP</option>
                  <option value="IMAGE">صورة</option>
                  <option value="OTHER">أخرى</option>
                </select>
              </FormField>

              <FormField
                label="الرابط (https)"
                /* r351 A2 (Q3): where-it-points hint retired — the label
                 * + placeholder say it. */
                error={validationError && !/^https:\/\//.test(url.trim()) ? validationError : undefined}
              >
                <input
                  className="input" dir="ltr" style={{ textAlign: 'start' }}
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://…"
                  maxLength={500}
                  disabled={pending}
                  spellCheck={false}
                />
              </FormField>
            </>
          )}

          <FormField label="الوصف (اختياري)">
            <textarea
              className="input" rows={3} maxLength={2000}
              placeholder={words.provider ? 'وصف مختصر يساعد المتدرّب على معرفة محتوى المادة…' : 'وصف مختصر يساعد الطالب على معرفة محتوى المادة…'}
              value={description} onChange={(e) => setDescription(e.target.value)}
              disabled={pending} style={{ resize: 'vertical', fontFamily: 'inherit' }}
            />
          </FormField>

          {(mode === 'file' ? uploadMaterial.isError : create.isError) && (
            /* r164-h: the failure retry — the draft (file + name +
               description) stays in the modal, so «إعادة المحاولة»
               re-runs the SAME submit path instead of forcing the
               teacher to re-pick everything. */
            <div className="form-feedback fail" role="alert" style={{ marginBlockStart: 'var(--sp-2)' }}>
              <Icon icon={X} size={16} />
              <span className="flex-1">
                {/* r327 Y8: the file mode rides the shared upload-error
                    mapper — a 413 renders the numbered size-cap copy
                    (20 ميغابايت + the actionable fix) instead of the
                    generic fallback; the link mode keeps
                    apiErrorMessage. */}
                {mode === 'file'
                  ? pdfUploadErrorMessage(uploadMaterial.error, 'تعذّرت إضافة المادة. حاول مرة أخرى.')
                  : apiErrorMessage(create.error, 'تعذّرت إضافة المادة. حاول مرة أخرى.')}
              </span>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => void onSubmit()}
                disabled={pending}
              >
                <Icon icon={RefreshCw} size={16} /> إعادة المحاولة
              </button>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn ghost" onClick={requestClose} disabled={pending}>
            إلغاء
          </button>
          <button type="submit" className="btn primary hr-cta" disabled={pending}>
            {mode === 'file'
              ? (uploadMaterial.isPending ? 'جارٍ رفع الملف…' : 'إضافة المادة')
              : (create.isPending ? 'جارٍ الإضافة…' : 'إضافة المادة')}
          </button>
        </div>
      </form>
      {guard}
      </div>
    </Modal>
  );
}

export function MaterialsPage() {
  const words = useTenantWords();
  const q = useTeacherMaterials();
  const [adding, setAdding] = useState(false);

  /* R359 (A3 · W2-c) — the materials ledger: every file row carries the
   * same anatomy — the two-line file cell (linked name over the course
   * sub-line, the type's content-driven icon leading), the hairline
   * type flag, mono tabular views/downloads, the honest size, and the
   * relative update stamp. */
  const columns: DataSheetColumn<TeacherMaterial>[] = [
    {
      key: 'name',
      label: 'الملف',
      render: (m) => {
        const TypeIcon = MATERIAL_TYPE_ICON[m.type] ?? FileText;
        return (
          <span className="sg-cell-stack">
            <a href={m.url} target="_blank" rel="noreferrer noopener" className="text-link sg-cell-title">
              <Icon icon={TypeIcon} size={16} className="text-subtle" /> <bdi>{m.name}</bdi>
            </a>
            <span className="sg-cell-sub">{m.course.name}</span>
          </span>
        );
      },
    },
    {
      key: 'type',
      label: 'النوع',
      render: (m) => (
        <span className="sg-flag">{MATERIAL_TYPE_LABEL[m.type] ?? <bdi>{m.type}</bdi>}</span>
      ),
    },
    {
      key: 'views',
      label: 'المشاهدات',
      numeric: true,
      render: (m) => formatNum(m.views),
    },
    {
      key: 'downloads',
      label: 'التحميلات',
      numeric: true,
      render: (m) => formatNum(m.downloads),
    },
    {
      key: 'size',
      label: 'الحجم',
      mono: true,
      render: (m) => <bdi>{m.sizeBytes > 0 ? formatSize(m.sizeBytes) : '—'}</bdi>,
    },
    {
      key: 'updated',
      label: 'آخر تحديث',
      render: (m) => (
        <span className="sg-cell-sub" title={formatDateTimeAr(m.createdAt)}>
          حُدِّث {formatRelativeArShort(m.createdAt)}
        </span>
      ),
    },
  ];

  return (
    /* R305 DS: .hr-scope declares the ember tokens + §A tqd- deltas. */
    <div className="hr-scope">
    <div className="page">
      <PageHeader icon={FolderOpen}
        title="الملفات التعليمية"
        /* r351 A2 (Q3): header subtitle retired — the rows explain
         * themselves (views/downloads counts are in the rows). */
        brow={words.provider ? 'المدرّب · المواد' : 'عضو هيئة التدريس · المواد'}
        actions={(
          /* r144 (T1-h F2): the channel the old dead-end card pointed
           * at without providing. By-link creation (no multipart).
           * R305 DS: the page's ONE ember-flavored primary —
           * R341 D8 re-keyed to the accent register (the
           * pattern-library primary voice). */
          <button type="button" className="btn accent hr-cta" onClick={() => setAdding(true)}>
            <Icon icon={Upload} size={16} /> إضافة مادة
          </button>
        )}
      />

      {/* R190 D-2: the standalone "how to add" explainer card is gone —
          its honest channel copy folds into the modal's channel pills.
          R359: the [01] MATERIALS frame carries the ledger. */}
      <SheetSection title="ملفاتك" pad="none">
        {q.isError ? (
          <div className="sg-pad-in">
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          </div>
        ) : (
          <DataSheet
            caption="الملفات التعليمية"
            columns={columns}
            rows={q.data ?? []}
            loading={q.isPending}
            empty={(
              /* r351 A2 (Q3): empty-state prose retired — the header's
               * «إضافة مادة» button is the action. */
              <EmptyState title="لم ترفع ملفات بعد" description="" illustration="empty-list" />
            )}
          />
        )}
      </SheetSection>

      {adding && <MaterialFormModal onClose={() => setAdding(false)} />}
    </div>
    </div>
  );
}

export function ResearchPage() {
  return <ResearchReviewPage />;
}

/* ─── r164-h: the risk vocabulary shared by the students table's
 * «المخاطرة» column — the same labels TeacherIntelligencePage's risk
 * rows wear (kept local to this bundle; the intelligence page keeps
 * its own edge/ink maps local too). */
const STUDENT_RISK_LABEL: Record<TeacherStudentRow['riskLevel'], string> = {
  OK: 'مستقر',
  WATCH: 'تحت المراقبة',
  AT_RISK: 'في خطر',
  CRITICAL: 'حرج',
};

export function StudentsListPage() {
  const words = useTenantWords();
  const { offsQ, offerings, effectiveOfferingId, setOfferingId, offering } = useOfferingPicker();
  const stuQ = useTeacherStudents(effectiveOfferingId || undefined);
  const students = useMemo(() => stuQ.data ?? [], [stuQ.data]);
  /* R304: the same sortable-header grammar as the grades table — name /
     attendance / average cycle highest-first → lowest-first → default. */
  const [sort, setSort] = useState<RosterSort | null>(null);
  const sortedStudents = useMemo(() => sortRoster(stuQ.data ?? [], sort), [stuQ.data, sort]);
  const cycleSort = useCallback((key: RosterSortKey) => {
    setSort((cur) => cycleRosterSort(cur, key));
  }, []);

  /* 5-C3 (A9 P1-3): same offerings gate as GradesPage — the false
     «اختر مقرّراً» empty fired during load and on error here too. */
  if (offsQ.isPending) {
    return (
      <div className="page">
        {/* r351 A2 (Q3): header subtitle retired — the roster explains itself. */}
        <PageHeader icon={Users} title={words.provider ? 'قائمة المتدرّبين' : 'قائمة الطلاب'} />
        <KpiBandSkeleton cells={2} />
        <TableSkeleton rows={5} cols={6} />
      </div>
    );
  }
  if (offsQ.isError) {
    return (
      <div className="page">
        <PageHeader icon={Users} title={words.provider ? 'قائمة المتدرّبين' : 'قائمة الطلاب'} />
        <ErrorState error={offsQ.error} onRetry={() => void offsQ.refetch()} />
      </div>
    );
  }

  /* R359 (A3 · W2-c) — the class-roster ledger: the name is the row's
   * door (ONE tap to the offering's intelligence deep dive), the mono
   * id + percentages, and the TWO classifications as hairline flags —
   * التقدير (the ONE grade taxonomy, 22-a) and المخاطرة (the same risk
   * vocabulary the intelligence risk rows wear). At-risk students pin
   * their row's inline-start edge (warning) — the scan reads the pin
   * before the flag. */
  const columns: DataSheetColumn<TeacherStudentRow>[] = [
    {
      key: 'name',
      label: 'الاسم',
      render: (s) => (
        <Link
          to={`/teacher/intelligence/${effectiveOfferingId}`}
          className="text-link sg-cell-title teacher-roster-name"
          title="سياق المخاطرة والأداء في الذكاء الأكاديميّ"
        >
          {s.name}
        </Link>
      ),
    },
    {
      key: 'universityId',
      label: words.provider ? 'رقم المتدرّب' : 'الرقم الجامعيّ',
      mono: true,
      render: (s) => <bdi>{s.universityId}</bdi>,
    },
    {
      key: 'att',
      label: 'الحضور المسجّل',
      numeric: true,
      render: (s) => <MetricValue metric="attendance" value={observedAttendance(s)} known={!!s.metricEvidence} />,
    },
    {
      key: 'avg',
      label: 'المتوسّط',
      numeric: true,
      render: (s) => <MetricValue metric="grade" value={recordedGrade(s.avgGrade, s)} known={!!s.metricEvidence} />,
    },
    {
      key: 'band',
      label: 'التقدير',
      render: (s) => {
        const grade = recordedGrade(s.avgGrade, s);
        if (grade === null) return <span className="text-muted">لا تقدير</span>;
        const band = gradeBand(grade);
        return <span className="sg-flag" data-tone={band.color === 'brand' ? undefined : BAND_FLAG_TONE[band.color]}>{band.label}</span>;
      },
    },
    {
      key: 'risk',
      label: 'المخاطرة',
      render: (s) => lacksRiskEvidence(s) ? <span className="text-muted">لا بيانات</span> : (
        <span className="sg-flag" data-tone={s.riskLevel === 'AT_RISK' ? 'warning' : RISK_FLAG_TONE[s.riskLevel]}>{STUDENT_RISK_LABEL[s.riskLevel]}</span>
      ),
    },
  ];

  /* The KpiBand's honest numerals — roster count + the flagged tiers
   * the intelligence page's risk board owns in full. */
  const flaggedCount = students.filter((s) => s.riskLevel === 'AT_RISK' || s.riskLevel === 'CRITICAL').length;

  return (
    /* R305 DS: .hr-scope declares the ember tokens + §A tqd- deltas. */
    <div className="hr-scope">
    <div className="page">
      <PageHeader icon={Users}
        title={words.provider ? 'قائمة المتدرّبين' : 'قائمة الطلاب'}
        /* r351 A2 (Q3): header subtitle retired — the roster explains itself. */
        brow={words.provider ? 'المدرّب · الدفعة' : 'عضو هيئة التدريس · الفصل'}
        actions={(
          <>
            {/* R341 D8 — the roster's ONE primary action on the accent
             * register: the risk analysis hub (the per-offering deep
             * links stay the name rows' job — the r164-h pin counts
             * them). */}
            <Link to="/teacher/intelligence" className="btn accent sm">تحليل المخاطرة</Link>
            <OfferingPickerSelect
              offerings={offerings}
              effectiveOfferingId={effectiveOfferingId}
              onChange={setOfferingId}
              label={words.provider ? 'الدورة' : 'المقرّر'}
            />
          </>
        )}
      />

      <KpiBand
        items={[
          {
            label: words.provider ? 'متدرّبو الدورة' : 'طلاب المقرّر',
            value: students.length,
            empty: stuQ.isPending || stuQ.isError || !effectiveOfferingId,
          },
          {
            label: 'بحاجة متابعة (في خطر أو حرج)',
            value: flaggedCount,
            empty: stuQ.isPending || stuQ.isError || !effectiveOfferingId,
          },
        ]}
      />

      <SheetSection
        className="teacher-roster-ledger"
        title={offering ? (
          <span className="teacher-roster-heading">
            <span>{offering.course.name}</span>
            <span className="teacher-roster-context">
              <bdi dir="ltr">{offering.course.code}</bdi>
              <span aria-hidden="true"> · </span><bdi>{offering.term}</bdi>
              {stuQ.data && !stuQ.isError && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{students.length === 0
                    ? words.provider ? 'لا متدرّبين مسجَّلين' : 'لا طلاب مسجَّلين'
                    : countAr(students.length, [words.provider ? 'متدرّب واحد' : 'طالب واحد', words.provider ? 'متدرّبان' : 'طالبان', words.provider ? 'متدرّبين' : 'طلاب', words.provider ? 'متدرّباً' : 'طالباً'])}</span>
                </>
              )}
            </span>
          </span>
        ) : words.provider ? 'المتدرّبون' : 'الطلاب'}
        aside={<RosterSortControl sort={sort} onCycle={cycleSort} />}
        pad="none"
      >
        {!effectiveOfferingId ? (
          /* r351 A2 (Q3): empty-state prose retired — the picker sits
           * directly above. */
          <EmptyState title={words.provider ? 'اختر دورة' : 'اختر مقرّراً'} description="" illustration="empty-courses" />
        ) : stuQ.isError ? (
          <div className="sg-pad-in">
            <ErrorState error={stuQ.error} onRetry={() => stuQ.refetch()} />
          </div>
        ) : (
          <DataSheet
            caption={words.provider ? 'قائمة المتدرّبين' : 'قائمة الطلاب'}
            columns={columns}
            rows={sortedStudents}
            loading={stuQ.isPending}
            rowTone={(s) => lacksRiskEvidence(s) ? undefined : RISK_ROW_TONE[s.riskLevel]}
            empty={(
              /* r351 A2 (Q3): empty-state prose retired — the title speaks. */
              <EmptyState title={words.provider ? 'لا يوجد متدرّبون مسجَّلون' : 'لا يوجد طلاب مسجَّلون'} description="" illustration="empty-list" />
            )}
          />
        )}
      </SheetSection>

      {/* r323 B3.1 — the invite codes seat: mint scoped codes for the
          selected offering (the register page consumes them).
          r365: the seat rides INSIDE .page — it sat outside the
          1080px measure as .hr-scope's display:contents child and
          rendered full-bleed against the page's centered rhythm. */}
      <InviteCodesCard offeringId={effectiveOfferingId} />
    </div>
    </div>
  );
}

/* R190 D-2: the performance page's KPI row speaks the ledger stat
 * strip (mono label + metric value + trend note) — the icon-card tile
 * grid was the template pattern the transformation retires. Skeleton
 * mirrors the strip's anatomy so the data-land swap doesn't move. */
function StatStripSkeleton({ cells = 3 }: { cells?: number }) {
  return (
    <div className="stat-strip" aria-busy="true" aria-live="polite">
      {Array.from({ length: cells }, (_, i) => (
        <div key={i} className="stat-cell" aria-hidden>
          <Skeleton width={70} height={11} />
          <div style={{ marginBlock: 'var(--sp-1)' }}>
            <Skeleton width={90} height={28} />
          </div>
          <Skeleton width={110} height={11} />
        </div>
      ))}
    </div>
  );
}

export function PerformancePage() {
  const words = useTenantWords();
  const { offsQ, offerings, effectiveOfferingId, setOfferingId, offering } = useOfferingPicker();
  const stuQ = useTeacherStudents(effectiveOfferingId || undefined);
  const students = useMemo(() => stuQ.data ?? [], [stuQ.data]);

  // Derive the grade distribution from the SAME gradeBand the grades
  // and students tables render (A6 P2, 22-a) — a student at 62 counts
  // into «جيّد» here and wears a «جيّد» chip everywhere; the old
  // private buckets (85+/75-84/60-74/<60) disagreed with both tables.
  const graded = useMemo(() => students.flatMap((s) => {
    const grade = recordedGrade(s.avgGrade, s);
    return grade === null ? [] : [grade];
  }), [students]);
  const distribution = useMemo(() => {
    const total = graded.length;
    const counts = new Map(GRADE_BANDS.map((b) => [b.key, 0]));
    for (const grade of graded) {
      const band = gradeBand(grade);
      counts.set(band.key, (counts.get(band.key) ?? 0) + 1);
    }
    return GRADE_BANDS.map((band) => {
      const count = counts.get(band.key) ?? 0;
      return { band, count, pct: total > 0 ? Math.round((count / total) * 100) : 0 };
    });
  }, [graded]);

  /* 5-C3 (A9 P1-3): offerings gate, performance edition — the page
     used to render its «اختر مقرّراً» empty while the picker data was
     still in flight (or dead). Skeleton mirrors what lands: the KPI
     row + the distribution card. */
  if (offsQ.isPending) {
    return (
      <div className="page">
        {/* r351 A2 (Q3): header subtitle retired — the KPI band explains itself. */}
        <PageHeader icon={LineChart} title="الأداء والتحليل" />
        <StatStripSkeleton />
        <CardSkeleton lines={5} />
      </div>
    );
  }
  if (offsQ.isError) {
    return (
      <div className="page">
        <PageHeader icon={LineChart} title="الأداء والتحليل" />
        <ErrorState error={offsQ.error} onRetry={() => void offsQ.refetch()} />
      </div>
    );
  }

  const gradeEmpty = students.some((s) => !s.metricEvidence) ? 'الدرجات غير متاحة' : 'لا درجات مسجّلة';
  const passing = graded.filter((grade) => grade >= 50).length;
  const passRate = graded.length ? Math.round((passing / graded.length) * 100) : 0;
  const top = graded.filter((grade) => gradeBand(grade).key === 'EXCELLENT').length;
  const atRisk = students.filter((s) => s.riskLevel === 'AT_RISK' || s.riskLevel === 'CRITICAL').length;

  return (
    /* R305 DS: .hr-scope declares the ember tokens + §A tqd- deltas. */
    <div className="hr-scope">
    <div className="page">
      <PageHeader icon={LineChart}
        title="الأداء والتحليل"
        /* r351 A2 (Q3): header subtitle retired — the KPI band explains
         * itself (values are visibly roster-derived). */
        brow={words.provider ? 'المدرّب · التحليل' : 'عضو هيئة التدريس · التحليل'}
        actions={(
          <>
            {/* R341 D8 — the analysis ledger's ONE primary action on the
             * accent register: the intelligence drill-down (risk rows +
             * per-student context for the same offering). */}
            <Link
              to={effectiveOfferingId ? `/teacher/intelligence/${effectiveOfferingId}` : '/teacher/intelligence'}
              className="btn accent sm"
            >
              {words.provider ? 'ذكاء الدورة' : 'ذكاء المقرّر'}
            </Link>
            <OfferingPickerSelect
              offerings={offerings}
              effectiveOfferingId={effectiveOfferingId}
              onChange={setOfferingId}
              label={words.provider ? 'الدورة' : 'المقرّر'}
            />
          </>
        )}
      />

      {!effectiveOfferingId ? (
        /* r351 A2 (Q3): empty-state prose retired — the picker sits
         * directly above. */
        <EmptyState title={words.provider ? 'اختر دورة' : 'اختر مقرّراً'} description="" illustration="empty-courses" />
      ) : stuQ.isPending ? (
        /* 5-C3 (A9 P2-2): bare spinner → the shapes that land — the
           stat strip + the distribution card — so the data-land swap
           doesn't move the page (A9 V1 measured the spinner→content
           jump on this family). */
        <>
          <StatStripSkeleton />
          <CardSkeleton lines={5} />
        </>
      ) : stuQ.isError ? (
        <ErrorState error={stuQ.error} onRetry={() => stuQ.refetch()} />
      ) : (
        <>
          {/* R359 (A3 · W2-c) — the ONE KpiBand: roster-derived pass
              rate / excellence / need counts with the honest deltas
              (the ٪ unit keeps the band's dimension string distinct
              from the distribution's Latin-% rows). */}
          <KpiBand
            items={[
              {
                label: words.provider ? 'النجاح بين المتدرّبين المُقيّمين' : 'النجاح بين الطلاب المُقيّمين',
                value: passRate,
                unit: '٪',
                delta: graded.length ? `${passing} من ${graded.length}` : gradeEmpty,
                deltaTone: graded.length === 0 ? 'neutral' : passRate >= 70 ? 'positive' : passRate >= 50 ? 'neutral' : 'danger',
                empty: graded.length === 0,
              },
              {
                label: words.provider ? 'متدرّبون متفوّقون' : 'طلاب متفوّقون',
                value: top,
                delta: graded.length ? `من ${graded.length} مُقيّم` : gradeEmpty,
                empty: graded.length === 0,
              },
              {
                label: 'بحاجة دعم',
                value: atRisk,
                delta: atRisk > 0 ? 'مراقبة مستمرّة' : 'لا تنبيهات',
                deltaTone: atRisk === 0 ? 'positive' : 'warning',
                empty: students.length === 0,
              },
            ]}
          />

          {/* R359 (A3 · W2-c) — the distribution joins the register as
              the [01] GRADE DISTRIBUTION frame; the band ledger lines
              (label + range · tabular share · the quiet bar) stay. */}
          <SheetSection
            title={offering ? `توزيع الدرجات: ${offering.course.name}` : 'توزيع الدرجات'}
          >
            {graded.length === 0 ? (
              <EmptyState
                title={gradeEmpty}
                illustration="empty-list"
                description=""
              />
            ) : (
              /* A6 P2 (22-a): empty buckets dim instead of painting
                 full-weight 0% tracks — the honest zero, not the
                 "rendering bug" wall. 4C-c: each band reads as a ledger
                 line — label + range at the start, the tabular share at
                 the end, the bar as the quiet fill underneath. */
              <div className="tpg-dist">
                {distribution.map(({ band, pct }) => (
                  /* R304: the honest dim rides a class now (was inline
                     opacity/transition per bucket). */
                  <div key={band.key} className={`tpg-dist-row${pct === 0 ? ' is-dim' : ''}`}>
                    <div className="tpg-dist-head">
                      <span className="tpg-dist-label">{band.label} (<bdi>{band.range}</bdi>)</span>
                      <bdi className="tpg-dist-value">{formatPctValue(pct)}</bdi>
                    </div>
                    <ProgressBar
                      value={pct}
                      showValue={false}
                      /* ReactNode label omitted — the accessible name is
                         the explicit ariaLabel (the ledger head above
                         carries the visible text). */
                      ariaLabel={`حصة تقدير ${band.label} (${band.range}): ${formatPct1(pct)}%`}
                      color={band.barColor}
                    />
                  </div>
                ))}
              </div>
            )}
          </SheetSection>
        </>
      )}
    </div>
    </div>
  );
}

const DAY_MS = 86_400_000;

type AssignmentDeadline = {
  ledgerLabel: string;
  queueLabel: string;
  urgency?: 'overdue' | 'soon';
  isToday: boolean;
};

/** Urgency follows the exact instant; labels follow the calendar in Tripoli. */
export function describeAssignmentDeadline(iso: string, now: Date): AssignmentDeadline {
  const due = new Date(iso);
  const remainingMs = due.getTime() - now.getTime();
  if (!Number.isFinite(remainingMs)) return { ledgerLabel: '', queueLabel: '', isToday: false };

  // Parse the day keys as UTC dates only to count calendar boundaries.
  const days = (Date.parse(tripoliDayKey(due)) - Date.parse(tripoliDayKey(now))) / DAY_MS;
  const isToday = days === 0;
  if (remainingMs < 0) {
    const relative = isToday ? 'اليوم' : countAr(-days, ['منذ يوم', 'منذ يومين', 'منذ أيام', 'منذ يوماً']);
    return { ledgerLabel: `انتهى ${relative}`, queueLabel: `استحقّ ${relative}`, urgency: 'overdue', isToday };
  }

  const label = isToday ? 'اليوم' : days === 1 ? 'غداً' : days < 7
    ? `بعد ${countAr(days, ['يوم', 'يومين', 'أيام', 'يوماً'])}`
    : formatDate(due, { dateStyle: 'medium' });
  return { ledgerLabel: label, queueLabel: `يستحقّ ${label}`, urgency: remainingMs <= 3 * DAY_MS ? 'soon' : undefined, isToday };
}

/* ─── r144: the teaching loop's authoring half ─────────────────────
 * A modal on the backend's existing POST /offerings/:id/assignments
 * contract (title / description / type / dueAt / weight / maxScore).
 * Mirrors GradeSubmissionModal's structure: real <form>, FormField
 * wiring, discard guard, inline errors, toast on success. */
function AssignmentFormModal({ onClose }: { onClose: () => void }) {
  const words = useTenantWords();
  const offerings = useTeacherOfferings();
  const create = useCreateAssignment();

  const [offeringId, setOfferingId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<'HOMEWORK' | 'QUIZ' | 'PROJECT' | 'EXAM'>('HOMEWORK');
  const [dueAt, setDueAt] = useState('');
  const [weight, setWeight] = useState('10');
  const [maxScore, setMaxScore] = useState('100');
  type ValidationError = { field: 'offering' | 'title' | 'dueAt' | 'weight' | 'maxScore'; message: string };
  const [validationError, setValidationError] = useState<ValidationError | null>(null);

  const dirty = title.trim() !== '' || description.trim() !== '' || dueAt !== ''
    || weight !== '10' || maxScore !== '100';
  const { requestClose, escapeLocked, guard } = useDiscardGuard({
    dirty,
    pending: create.isPending,
    onClose,
  });

  const list = offerings.data ?? [];
  const canSelectOffering = list.length > 0;
  const effectiveOfferingId = canSelectOffering ? (offeringId || list[0]?.id || '') : '';
  const loadingOfferings = !canSelectOffering && (offerings.isPending || offerings.isFetching);
  const failedOfferings = !canSelectOffering && !loadingOfferings && offerings.isError;
  const emptyOfferings = !canSelectOffering && !loadingOfferings && offerings.isSuccess;
  const invalidWeight = Number(weight) < 0 || Number(weight) > 100;
  const invalidMaxScore = Number(maxScore) <= 0;

  const onSubmit = async () => {
    const err: ValidationError | null =
      !effectiveOfferingId ? { field: 'offering', message: words.provider ? 'اختر الدورة أولاً.' : 'اختر المقرّر أولاً.' } :
      title.trim().length < 2 ? { field: 'title', message: 'العنوان حرفان على الأقل.' } :
      !dueAt ? { field: 'dueAt', message: 'حدّد الموعد النهائي للتسليم.' } :
      Number.isNaN(Date.parse(dueAt)) ? { field: 'dueAt', message: 'قيمة الموعد النهائي غير صالحة.' } :
      invalidWeight ? { field: 'weight', message: 'الوزن بين 0 و100.' } :
      invalidMaxScore ? { field: 'maxScore', message: 'الدرجة العظمى أكبر من صفر.' } :
      null;
    setValidationError(err);
    if (err) return;
    try {
      await create.mutateAsync({
        offeringId: effectiveOfferingId,
        title: title.trim(),
        description: description.trim() || undefined,
        type,
        dueAt: new Date(dueAt).toISOString(),
        weight: Number(weight),
        maxScore: Number(maxScore),
      });
      toast.success(words.provider ? 'أُنشئ الواجب وسيظهر لمتدرّبي الدورة فوراً.' : 'أُنشئ الواجب وسيظهر لطلاب المقرّر فوراً.', { title: 'تمّ الإنشاء' });
      onClose();
    } catch {
      // surfaced inline from create.isError below
    }
  };

  return (
    <Modal
      open
      onClose={requestClose}
      ariaLabel="إنشاء واجب جديد"
      closeOnOverlayClick={!create.isPending}
      closeOnEscape={!escapeLocked}
    >
      <div className="modal-header">
        <div className="modal-title">واجب جديد</div>
        <button type="button" className="icon-btn" onClick={requestClose} aria-label="إغلاق" disabled={create.isPending}>
          <Icon icon={X} size={16} />
        </button>
      </div>
      {/* R305 DS: the dialog mounts its own .hr-scope (§0 press
          feedback + focus offset). */}
      <div className="hr-scope">
      <form onSubmit={(e) => { e.preventDefault(); void onSubmit(); }} noValidate>
        <div className="modal-body">
          <FormField
            label={words.provider ? 'الدورة' : 'المقرّر'}
            hint={loadingOfferings ? <span role="status">{words.provider ? 'جارٍ تحميل الدورات…' : 'جارٍ تحميل المقرّرات…'}</span> : undefined}
            error={failedOfferings ? words.provider ? 'تعذّر تحميل الدورات.' : 'تعذّر تحميل المقرّرات.' : emptyOfferings
              ? words.provider ? 'لا توجد دورات مرتبطة بحسابك. تواصل مع إدارة المركز.' : 'لا توجد مقرّرات مرتبطة بحسابك. تواصل مع المسجل العام.' : undefined}
          >
            <select
              className="input"
              value={effectiveOfferingId}
              onChange={(e) => setOfferingId(e.target.value)}
              disabled={create.isPending || !canSelectOffering}
            >
              {list.map((o) => (
                <option key={o.id} value={o.id}>
                  {/* r168c: <bdi> is invalid inside <option> (text-only
                      content — React validateDOMNesting warned live during
                      the assignment flow). Plain text; option rendering
                      ignores bidi isolation anyway. */}
                  {o.course.name} · {o.course.code}
                </option>
              ))}
            </select>
          </FormField>

          {failedOfferings && (
            <button type="button" className="btn ghost sm" onClick={() => void offerings.refetch()}>
              {words.provider ? 'إعادة تحميل الدورات' : 'إعادة تحميل المقرّرات'}
            </button>
          )}

          <FormField
            label="العنوان"
            error={validationError?.field === 'title' && title.trim().length < 2 ? validationError.message : undefined}
          >
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: واجب الأسبوع الأول. مقدمة في الموضوع"
              maxLength={200}
              disabled={create.isPending}
            />
          </FormField>

          <FormField label="النوع">
            <select
              className="input"
              value={type}
              onChange={(e) => setType(e.target.value as typeof type)}
              disabled={create.isPending}
            >
              <option value="HOMEWORK">واجب</option>
              <option value="QUIZ">اختبار قصير</option>
              <option value="PROJECT">مشروع</option>
              <option value="EXAM">اختبار</option>
            </select>
          </FormField>

          {/* r183-B8 (A7 finding 1): the due-date field now carries the
              hint + dir="ltr" + Arabic echo pattern its three exam-
              authoring siblings already have (ExamAuthorPages.tsx
              «يفتح في / يغلق في»): datetime-local renders in the
              browser's locale inside an Arabic modal, so the hint names
              the native calendar as the safe path and the picked value
              becomes an echo the author can verify against. */}
          <FormField
            label="الموعد النهائي للتسليم"
            error={validationError?.field === 'dueAt' && !dueAt ? validationError.message : undefined}
            hint={dueAt
              ? `المحدَّد: ${formatDateTimeAr(dueAt)}`
              : 'اختر من تقويم الحقل. ترتيب الصيغة داخله يتبع إعدادات المتصفح.'}
          >
            <input
              type="datetime-local"
              className="input"
              dir="ltr"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              disabled={create.isPending}
            />
          </FormField>

          <div className="flex gap-3" style={{ gap: 'var(--sp-3)' }}>
            <FormField
              label="الوزن (% من الدرجات)"
              error={validationError?.field === 'weight' && invalidWeight ? validationError.message : undefined}
            >
              <input
                type="number" className="input input-narrow" min={0} max={100} step={1}
                value={weight} onChange={(e) => setWeight(e.target.value)} disabled={create.isPending}
              />
            </FormField>
            <FormField
              label="الدرجة العظمى"
              error={validationError?.field === 'maxScore' && invalidMaxScore ? validationError.message : undefined}
            >
              <input
                type="number" className="input input-narrow" min={1} step={1}
                value={maxScore} onChange={(e) => setMaxScore(e.target.value)} disabled={create.isPending}
              />
            </FormField>
          </div>

          <FormField label="الوصف (اختياري)">
            <textarea
              className="input" rows={3} maxLength={4000}
              placeholder="تعليمات التسليم، المراجع، معايير التقييم…"
              value={description} onChange={(e) => setDescription(e.target.value)}
              disabled={create.isPending} style={{ resize: 'vertical', fontFamily: 'inherit' }}
            />
          </FormField>

          {create.isError && (
            <p role="alert" className="text-xs text-red" style={{ marginBlockStart: 'var(--sp-2)' }}>
              {apiErrorMessage(create.error, 'تعذّر إنشاء الواجب. حاول مرة أخرى.')}
            </p>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn ghost" onClick={requestClose} disabled={create.isPending}>
            إلغاء
          </button>
          <button type="submit" className="btn primary hr-cta" disabled={create.isPending || !canSelectOffering}>
            {create.isPending ? 'جارٍ الإنشاء…' : 'إنشاء الواجب'}
          </button>
        </div>
      </form>
      {guard}
      </div>
    </Modal>
  );
}

export function AssignmentsPage() {
  const words = useTenantWords();
  const q = useTeacherAssignments();
  /* r157 / 6A8: the queue rides its OWN endpoint — the dashboard feed
   * only ever previewed 6 rows, so the 7th+ pending submission was
   * invisible on the very page built to grade it. The new hook walks
   * the full shared set (SUBMITTED + LATE, oldest-first, take 100). */
  const pendingQ = usePendingSubmissions();

  const [gradeTarget, setGradeTarget] = useState<GradeTarget | null>(null);
  const [creating, setCreating] = useState(false);

  const pending = useMemo(
    () => queueToPending(pendingQ.data ?? []),
    [pendingQ.data],
  );

  const currentTarget = gradeTarget && pending.find((row) => row.submissionId === gradeTarget.submissionId);
  const updatedTarget = gradeTarget && currentTarget && !sameGradeReview(gradeTarget, currentTarget)
    ? currentTarget
    : null;

  /* The next row after the one on screen — computed from the same
   * pending list, skipping the submission being graded. After a save
   * the queue refetch (the modal's post-save invalidation drops the
   * graded row, so this stays honest even mid-refetch. */
  const nextTarget = gradeTarget
    ? pending.find((p) => p.submissionId !== gradeTarget.submissionId) ?? null
    : null;

  const deadlineNow = new Date();
  const ledgerRows = (q.data ?? []).map((row) => ({ ...row, deadline: describeAssignmentDeadline(row.dueAt, deadlineNow) }));

  /* R359 (A3 · W2-c) — the assignments ledger columns: the two-line
   * work cell (kind: title over course · code), the mono ceiling, the
   * flat flag due-date (overdue danger · imminent warning-ink · else
   * positive), the mono submissions fraction, and the pinned .badge
   * ratio whose tone still keys off the deadline (E / 3-a). */
  const assignmentsColumns: DataSheetColumn<TeacherAssignmentRow & { deadline: AssignmentDeadline }>[] = [
    {
      key: 'title',
      label: 'الواجب',
      render: (a) => (
        <span className="sg-cell-stack">
          <span className="sg-cell-title">
            {ASSIGNMENT_KIND_LABEL[a.type] ?? <bdi>{a.type}</bdi>}: {a.title}
          </span>
          <span className="sg-cell-sub">{a.course.name} · <bdi>{a.course.code}</bdi></span>
        </span>
      ),
    },
    {
      key: 'max',
      label: 'الدرجة العظمى',
      numeric: true,
      render: (a) => a.maxScore,
    },
    {
      key: 'due',
      label: 'الموعد',
      render: (a) => {
        /* 5-B6 (A7): the due flag carries its own tone so a teacher
         * scanning the ledger reads urgency without parsing relative
         * dates — the full date rides the title (P3-2). */
        const dueTone = a.deadline.urgency === 'overdue' ? 'danger' : a.deadline.urgency === 'soon' ? 'warning' : 'positive';
        return (
          <span className="sg-flag" data-tone={dueTone} title={formatDateTimeAr(a.dueAt)}>
            {a.deadline.ledgerLabel}
          </span>
        );
      },
    },
    {
      key: 'subs',
      label: 'التسليمات',
      numeric: true,
      render: (a) => (
        <span className="sg-cell-stack" title="التسليمات مقابل المسجّلين">
          <bdi>{a.submissions} / {a.enrolled}</bdi>
          {/* P2-1 (5-A7): the zero case names the reality — countAr(0)
           * renders the broken «0 تسليماً». */}
          <span className="sg-cell-sub">
            {a.submissions === 0 ? 'لا تسليمات بعد' : countAr(a.submissions, ['تسليم', 'تسليمان', 'تسليمات', 'تسليماً'])}
          </span>
        </span>
      ),
    },
    {
      key: 'ratio',
      label: 'نسبة التسليم',
      render: (a) => {
        const ratio = a.enrolled > 0 ? a.submissions / a.enrolled : 0;
        const atOrPastDueDay = a.deadline.isToday || a.deadline.urgency === 'overdue';
        /* Submission-ratio tone keys off the deadline too: strict
         * green/amber/red only once the deadline is here or past — a
         * future-due assignment with a low ratio is not a problem yet,
         * so it renders NEUTRAL unless more than half already
         * submitted. Overdue keeps the strict mapping; due today
         * counts as urgent. The .badge primitive stays (unit-pinned). */
        const ratioTone: 'green' | 'amber' | 'red' | undefined = atOrPastDueDay
          ? (ratio > 0.5 ? 'green' : ratio > 0.25 ? 'amber' : 'red')
          : (ratio > 0.5 ? 'green' : undefined);
        return <Badge color={ratioTone}>{formatPctValue(ratio * 100, 0)}</Badge>;
      },
    },
  ];

  return (
    /* R305 DS: .hr-scope declares the ember tokens + §A tqd- deltas. */
    <div className="hr-scope">
    <div className="page">
      <PageHeader icon={ClipboardList}
        title="الواجبات والاختبارات"
        /* r351 A2 (Q3): header subtitle retired — the two cards (queue +
         * list) explain the page. */
        brow={words.provider ? 'المدرّب · التصحيح' : 'عضو هيئة التدريس · التصحيح'}
        actions={(
          /* r144 (T1-h F1): the teaching loop's missing authoring half —
           * the copy used to promise «ستظهر هنا فور إنشاء أيّ واجب» with
           * no creation affordance anywhere in the product.
           * R305 DS: the page's ONE ember-flavored primary — R341 D8
           * re-keyed to the accent register (the pattern-library
           * primary voice; the ember ring stays). */
          <button type="button" className="btn accent hr-cta" onClick={() => setCreating(true)}>
            <Icon icon={ClipboardList} size={16} /> واجب جديد
          </button>
        )}
      />

      {/* R359 (A3 · W2-c) — the page's ONE KpiBand: every numeral is a
          live payload count (the queue endpoint · the assignments
          endpoint · the submitted total). Honest-empty while pending. */}
      <KpiBand
        items={[
          {
            label: 'تسليمات بانتظار درجتك',
            value: pending.length,
            empty: pendingQ.isPending || pendingQ.isError,
          },
          {
            label: 'واجبات واختبارات منشورة',
            value: q.data?.length ?? 0,
            empty: q.isPending || q.isError,
          },
          {
            label: 'إجمالي التسليمات المستلمة',
            value: (q.data ?? []).reduce((sum, a) => sum + a.submissions, 0),
            empty: q.isPending || q.isError,
          },
        ]}
      />

      <NeedsReviewCard
        pending={pending}
        deadlineNow={deadlineNow}
        isPending={pendingQ.isPending}
        isError={pendingQ.isError}
        error={pendingQ.error}
        onRetry={() => pendingQ.refetch()}
        onGrade={(target) => setGradeTarget(target)}
      />

      {/* R359 (A3 · W2-c) — the assignments ledger: the roster of
          authored work as a DataSheet (hairline rows, mono ceilings,
          flat flag due-dates, the pinned .badge ratio). pad=none — the
          table IS the body. */}
      <SheetSection title="جميع الواجبات" pad="none">
        {q.isError ? (
          <div className="sg-pad-in">
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          </div>
        ) : (
          <DataSheet
            caption="جميع الواجبات"
            columns={assignmentsColumns}
            rows={ledgerRows}
            loading={q.isPending}
            empty={(
              /* r351 A2 (Q3): empty-state prose retired — the header's
               * «واجب جديد» button is the action. */
              <EmptyState title="لا توجد واجبات بعد" description="" illustration="empty-list" />
            )}
          />
        )}
      </SheetSection>

      {gradeTarget && (
        /* Keyed by submission: «تقييم التالي» swaps the target and the
         * fresh draft + done state remount with it — a graded-then-next
         * flow never inherits the previous row's score box. */
        <GradeSubmissionModal
          key={gradeTarget.submissionId}
          target={gradeTarget}
          nextTarget={nextTarget}
          updatedTarget={updatedTarget}
          onReviewUpdate={setGradeTarget}
          onClose={() => setGradeTarget(null)}
          onNext={() => nextTarget && setGradeTarget(nextTarget)}
        />
      )}

      {creating && <AssignmentFormModal onClose={() => setCreating(false)} />}
    </div>
    </div>
  );
}

interface GradeTarget {
  submissionId: string;
  studentName: string;
  assignmentTitle: string;
  courseCode?: string;
  maxScore?: number;
  submittedAt: string;
  dueAt: string;
  /** LATE submissions (the queue row's status) — drives the «متأخر» chip
   *  on the row. Never folded into assignmentTitle: groupPending keys
   *  by title. */
  late: boolean;
  /** 5-B6 (audit 5-A7 P1-2): the student's answer, carried by the
   *  queue row (the backend projects textAnswer + fileUrl). */
  textAnswer?: string | null;
  fileUrl?: string | null;
}

/** r157 / 6A8 — the pending-queue row → GradeTarget mapping. The
 * dedicated queue endpoint ships the assignment's title/maxScore (and
 * course code) as real fields, so the old feed-path hacks — the
 * "s-" prefix strip and the «سلّم / سلّم/ت» title strip the maxScore
 * lookup needed — are gone: the queue row IS the target.
 * R341 deadcode: the export keyword is retired — the unit seat that
 * once imported it is gone (knip: unusedExport); the function stays
 * (TeacherPages' own queue consumes it above). */
function queueToPending(rows: PendingSubmissionRow[]): GradeTarget[] {
  return rows.map((r) => ({
    submissionId: r.id,
    studentName: `${r.student.firstName} ${r.student.lastName}`,
    assignmentTitle: r.assignment.title,
    courseCode: r.assignment.offering.course.code,
    maxScore: r.assignment.maxScore,
    submittedAt: r.submittedAt,
    dueAt: r.assignment.dueAt,
    late: r.status === 'LATE',
    textAnswer: r.textAnswer,
    fileUrl: r.fileUrl,
  }));
}

// Compare the review data supplied by the existing queue, not just its submission ID.
function sameGradeReview(open: GradeTarget, current: GradeTarget) {
  return open.submittedAt === current.submittedAt
    && open.textAnswer === current.textAnswer
    && open.fileUrl === current.fileUrl
    && open.late === current.late
    && open.maxScore === current.maxScore
    && open.assignmentTitle === current.assignmentTitle
    && open.courseCode === current.courseCode
    && open.studentName === current.studentName;
}

/* ─── Pending submissions awaiting grading ───────────────── */

/** One assignment's pending rows — the queue groups by assignment so 30
 *  pending submissions read as a handful of groups (A7 plan item 4),
 *  each carrying its own grading ceiling + due date. */
interface QueueGroup {
  key: string;
  assignmentTitle: string;
  courseCode?: string;
  maxScore?: number;
  /** The assignment's dueAt (ISO) — the group header renders the
   * relative due copy (VLM residue 5-B6). */
  dueAt?: string;
  rows: GradeTarget[];
}

function groupPending(pending: GradeTarget[]): QueueGroup[] {
  const groups: QueueGroup[] = [];
  for (const p of pending) {
    // The feed has no stable assignment ID. Separate rows by the assignment facts it does return.
    const key = JSON.stringify([p.assignmentTitle, p.courseCode, p.dueAt, p.maxScore]);
    const existing = groups.find((g) => g.key === key);
    if (existing) {
      existing.rows.push(p);
    } else {
      groups.push({
        key,
        assignmentTitle: p.assignmentTitle,
        courseCode: p.courseCode,
        maxScore: p.maxScore,
        dueAt: p.dueAt,
        rows: [p],
      });
    }
  }
  return groups;
}

function NeedsReviewCard({
  pending,
  deadlineNow,
  isPending,
  isError,
  error,
  onRetry,
  onGrade,
}: {
  pending: GradeTarget[];
  deadlineNow: Date;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  onGrade: (target: GradeTarget) => void;
}) {
  const words = useTenantWords();
  const groups = useMemo(() => groupPending(pending), [pending]);

  /* R359 (A3 · W2-c) — the queue LEDGER columns. The old card was "a
   * half-built table" (the VLM verdict): orphaned تصحيح buttons,
   * misaligned rows, a ragged vertical rule. The DataSheet rebuild
   * gives every row the same anatomy — the two-line student cell
   * (name over the arrival sub-line), the hairline status flag
   * (متأخر vs في الموعد — aligned column, never a floating chip),
   * and ONE verb button per row (تصحيح, the 44px-floor primary).
   * The late state rides ONE channel — the flag (the VLM verdict:
   * pin + flag + bar was three accents for one state). */
  const columns: DataSheetColumn<GradeTarget>[] = [
    {
      key: 'student',
      label: words.provider ? 'المتدرّب' : 'الطالب',
      render: (p) => (
        <span className="sg-cell-stack">
          <span className="sg-cell-title">{p.studentName}</span>
          <span className="sg-cell-sub" title={formatDateTimeAr(p.submittedAt)}>
            وصل {formatRelativeArShort(p.submittedAt)}
          </span>
        </span>
      ),
    },
    {
      key: 'status',
      label: 'الحالة',
      render: (p) =>
        p.late ? (
          /* 18-G's late flag — a state of the submission, never a
           * suffix inside the assignment title (the 16-B1 hazard). */
          <span className="sg-flag" data-tone="warning">متأخر</span>
        ) : (
          <span className="sg-flag" data-tone="quiet">في الموعد</span>
        ),
    },
    {
      key: 'grade',
      label: '',
      noLabel: true,
      render: (p) => (
        <button type="button" className="btn primary sm" onClick={() => onGrade(p)}>
          <Icon icon={ClipboardCheck} size={16} /> تصحيح
        </button>
      ),
    },
  ];

  return (
    /* R359 (A3 · W2-c) — the framed queue section: [01] GRADING QUEUE,
     * the counted honest subtitle on the head rule (the pinned countAr
     * copy, byte-exact), pad=none — the ledger IS the body. The
     * .queue-group frames stay (grouping is content, not chrome). */
    <SheetSection
      title="تسليمات بانتظار التقييم"
      /* P2-1: countAr(0) renders the broken «0 تسليماً…» — the zero case
       * gets its own honest copy (the dashboard-badge pattern). */
      aside={
        <span className="sg-label">
          {pending.length === 0
            ? 'لا تسليمات بانتظار درجتك'
            : countAr(pending.length, ['تسليم واحد بانتظار درجتك', 'تسليمان بانتظار درجتك', 'تسليمات بانتظار درجتك', 'تسليماً بانتظار درجتك'])}
        </span>
      }
      pad="none"
    >
      {isPending ? (
        <DataSheet caption="تسليمات بانتظار التقييم" columns={columns} rows={[]} loading />
      ) : isError ? (
        <div className="sg-pad-in">
          <ErrorState error={error} onRetry={onRetry} />
        </div>
      ) : pending.length === 0 ? (
        /* r351 A2 (Q3): empty-state prose retired — the subtitle's
         * honest zero copy carries the state. */
        <EmptyState
          title="لا تسليمات بانتظار التصحيح"
          illustration="empty-list"
          description=""
        />
      ) : (
        /* The groups: one framed ledger per assignment — the head rule
         * (title · course · due meta · mono ceiling · counted flag)
         * over the submission rows. */
        <div className="tpg-queue">
          {groups.map((g) => {
            /* R304: the «what needs me first» edge — overdue queues wear
               the danger rule, due within 3 days the warning rule (same
               inline-start-edge grammar as the quality alerts rows). */
            const deadline = g.dueAt ? describeAssignmentDeadline(g.dueAt, deadlineNow) : undefined;
            const dueEdge = deadline?.urgency;
            return (
            <div key={g.key} className="queue-group tpg-queue-section hr-edge" data-due={dueEdge} data-severity={dueEdge}>
              <div className="queue-group-head tpg-queue-head">
                <div className="queue-group-main">
                  <div className="queue-group-title tpg-queue-title">{g.assignmentTitle}</div>
                  {(g.courseCode || g.dueAt) && (
                    <div className="queue-group-sub">
                      {g.courseCode && <bdi>{g.courseCode}</bdi>}
                      {g.dueAt && (
                        <>
                          {g.courseCode ? ' · ' : ''}
                          <span title={formatDateTimeAr(g.dueAt)}>{deadline?.queueLabel}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
                {g.maxScore !== undefined && (
                  /* The ceiling badge keeps the .badge primitive (the
                   * unit suite pins the counted mono numeral on it). */
                  <Badge>الدرجة من <bdi className="font-mono">{g.maxScore}</bdi></Badge>
                )}
                <span className="sg-flag">
                  {countAr(g.rows.length, ['تسليم واحد', 'تسليمان', 'تسليمات', 'تسليماً'])}
                </span>
              </div>
              <DataSheet
                caption={`تسليمات بانتظار التقييم: ${g.assignmentTitle}`}
                columns={columns}
                rows={g.rows}
                rowTone={(p) => (p.late ? 'warning' : undefined)}
              />
            </div>
            );
          })}
        </div>
      )}
    </SheetSection>
  );
}

/* ─── Teacher grading modal (grade + feedback) ──────────── */

/** The student's file, linked the way the research flow links papers:
 *  platform-served files open the in-app /document/ viewer (annotations
 *  included); external https URLs open in a new tab. */
function SubmissionFileLink({ fileUrl, assignmentTitle }: { fileUrl: string; assignmentTitle: string }) {
  if (fileUrl.startsWith('/api/v1/files/papers/')) {
    return (
      <Link
        to={`/document/${encodeURIComponent(fileUrl.split('/').pop() ?? '')}?title=${encodeURIComponent(assignmentTitle)}&back=${encodeURIComponent('/teacher/assignments')}`}
        className="btn outline sm"
      >
        <Icon icon={FileText} size={16} />
        فتح الملف في العارض
      </Link>
    );
  }
  return (
    <a href={fileUrl} target="_blank" rel="noreferrer noopener" className="btn outline sm">
      <Icon icon={ExternalLink} size={16} />
      فتح الملف الخارجي
    </a>
  );
}

function GradeSubmissionModal({
  target,
  nextTarget,
  updatedTarget,
  onReviewUpdate,
  onClose,
  onNext,
}: {
  target: GradeTarget;
  /** The next pending submission after this one — powers «تقييم التالي»
   *  (A7 P2-2): 30 submissions ≈ 30 saves, not 30 × save+close+hunt. */
  nextTarget: GradeTarget | null;
  updatedTarget: GradeTarget | null;
  onReviewUpdate: (target: GradeTarget) => void;
  onClose: () => void;
  onNext: () => void;
}) {
  const words = useTenantWords();
  const grade = useGradeSubmission(target.submissionId);
  const qc = useQueryClient();
  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [reviewRequired, setReviewRequired] = useState(false);
  // This modal is keyed by submission ID. Record divergence before commit:
  // a later capped/pending-only response may omit the row, but that does not
  // make the open answer current again. Only an explicit re-review clears it.
  if (updatedTarget && !reviewRequired) setReviewRequired(true);
  const answerRef = useRef<HTMLDivElement>(null);
  const contextRef = useRef<HTMLDivElement>(null);
  const focusUpdatedAnswer = useRef(false);
  useEffect(() => {
    if (!focusUpdatedAnswer.current) return;
    focusUpdatedAnswer.current = false;
    (answerRef.current ?? contextRef.current)?.focus();
  }, [target]);

  const reviewUpdate = () => {
    if (!updatedTarget || grade.isPending) return;
    setScore('');
    setFeedback('');
    setValidationError(null);
    grade.reset();
    focusUpdatedAnswer.current = true;
    setReviewRequired(false);
    onReviewUpdate(updatedTarget);
  };
  /* «تقييم التالي» grabs focus when the done state renders — after a
   * save the teacher's Enter key walks straight into the next
   * submission (the whole queue is gradeable without the mouse).
   * Imperative (not the autofocus attribute) so jsdom and every
   * browser behave the same. */
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (done) nextBtnRef.current?.focus();
  }, [done]);

  // 15-e P1-6: the score + up-to-2000-char feedback is the teacher's
  // longest unsaved prose — Esc / close X / cancel / overlay-click now
  // route through the shared discard guard (the same one the curriculum
  // builders use) instead of silently dropping the draft. Once the save
  // lands the draft is no longer unsaved — closing is free.
  const { requestClose, escapeLocked, guard } = useDiscardGuard({
    dirty: !done && (score !== '' || feedback !== ''),
    pending: grade.isPending,
    onClose,
  });

  const onSubmit = async () => {
    if (reviewRequired || grade.isPending) return;
    const value = Number(score);
    if (score.trim() === '' || Number.isNaN(value)) {
      setValidationError('أدخل درجة صحيحة.');
      return;
    }
    if (value < 0) {
      setValidationError('لا يمكن أن تكون الدرجة سالبة.');
      return;
    }
    if (target.maxScore !== undefined && value > target.maxScore) {
      setValidationError(`الدرجة يجب ألّا تتجاوز ${target.maxScore}.`);
      return;
    }
    setValidationError(null);
    try {
      await grade.mutateAsync({
        grade: value,
        feedback: feedback.trim() || undefined,
      });
      // r157 / 6A8: useGradeSubmission refreshes the dashboards — but the
      // QUEUE this page now renders is its own query key. Drop the graded
      // row from ['teacher','me','pending-submissions'] so «تقييم التالي»
      // and the NeedsReviewCard counts stay honest immediately.
      void qc.invalidateQueries({ queryKey: ['teacher', 'me', 'pending-submissions'] });
      setDone(true);
      toast.success(words.provider ? 'تمّ حفظ الدرجة وسيصل المتدرّب إشعار بالنتيجة.' : 'تمّ حفظ الدرجة وسيصل الطالب إشعار بالنتيجة.', { title: 'تمّ التقييم' });
    } catch {
      // surfaced inline from grade.isError below
    }
  };

  return (
    <Modal
      open
      onClose={requestClose}
      ariaLabel={`تقييم تسليم ${target.assignmentTitle}`}
      closeOnOverlayClick={!grade.isPending}
      closeOnEscape={!escapeLocked}
    >
      <div className="modal-header">
        <div className="modal-title">تقييم التسليم</div>
        <button type="button" className="icon-btn" onClick={requestClose} aria-label="إغلاق" disabled={grade.isPending}>
          <Icon icon={X} size={16} />
        </button>
      </div>
      {/* R305 DS: the dialog mounts its own .hr-scope (§0 press
          feedback + focus offset). */}
      <div className="hr-scope">
      {/* A7 P2-2: a real <form> — Enter in the score field submits the
          grade (the GradeAttemptModal contract; this was the only
          grading/authoring modal without one). */}
      <form
        onSubmit={(e) => { e.preventDefault(); void onSubmit(); }}
        noValidate
      >
        <div className="modal-body">
          <div ref={contextRef} tabIndex={-1} className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{target.assignmentTitle}</div>
          <div className="text-xs text-subtle" style={{ marginBottom: 'var(--sp-4)' }} title={formatDateTimeAr(target.submittedAt)}>
            {target.studentName}
            {target.courseCode ? <> · <bdi>{target.courseCode}</bdi></> : null} · وصل {formatRelativeArShort(target.submittedAt)}
          </div>

          {!done && reviewRequired && (
            <div className="form-feedback fail" role="alert">
              <Icon icon={AlertTriangle} size={16} />
              <span className="flex-1">
                تغيّر هذا التسليم أثناء مراجعته.{' '}
                {updatedTarget
                  ? 'اعرض الإجابة المحدّثة قبل حفظ الدرجة. سيُمسح ما أدخلته من درجة وملاحظات غير محفوظة عند فتحها.'
                  : 'الإجابة المحدّثة غير متاحة في قائمة الانتظار الآن. أغلق هذه النافذة وحدّث الصفحة، ثم افتح التسليم مجددًا إذا ظهر في القائمة.'}
              </span>
            </div>
          )}

          {/* A7 P1-2 — the answer the teacher is grading. Carried by the
              queue row (see GradeTarget); a submission always has at
              least one of textAnswer/fileUrl server-side, so an absent
              pair means a legacy payload, not an empty answer. */}
          {(target.textAnswer != null && target.textAnswer !== '') || target.fileUrl != null ? (
            <div ref={answerRef} tabIndex={-1} className="grade-answer">
              <div className="grade-answer-head">
                <Icon icon={FileText} size={16} />
                <span>{words.provider ? 'إجابة المتدرّب' : 'إجابة الطالب'}</span>
              </div>
              {target.textAnswer != null && target.textAnswer !== '' && (
                <p className="grade-answer-text">{target.textAnswer}</p>
              )}
              {target.fileUrl != null && (
                <SubmissionFileLink fileUrl={target.fileUrl} assignmentTitle={target.assignmentTitle} />
              )}
            </div>
          ) : null}

          {done ? (
            <div className="form-feedback ok" role="status">
              <Icon icon={CheckCircle2} size={16} />
              <span className="flex-1">{words.provider ? 'تمّ حفظ الدرجة وسيصل المتدرّب إشعار بالنتيجة.' : 'تمّ حفظ الدرجة وسيصل الطالب إشعار بالنتيجة.'}</span>
            </div>
          ) : (
            <>
              {/* 23-b (21-b hand-off, A9 P2-4): the two grade-modal fields
                  ride the shared FormField primitive — the label is
                  htmlFor-wired and the validation error now injects
                  aria-invalid + aria-describedby into the control itself
                  (announced on re-focus, not only via the role=alert),
                  instead of the hand-rolled label + loose alert <p>. */}
              <FormField
                label={`الدرجة${target.maxScore !== undefined ? ` (من 0 إلى ${target.maxScore})` : ''}`}
                error={validationError}
              >
                <input
                  type="number"
                  className="input input-narrow"
                  placeholder={target.maxScore !== undefined ? `0 – ${target.maxScore}` : '0'}
                  min={0}
                  max={target.maxScore}
                  step="any"
                  inputMode="decimal"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  disabled={grade.isPending || reviewRequired}
                />
              </FormField>

              <FormField label={words.provider ? 'ملاحظات للمتدرّب (اختياري)' : 'ملاحظات للطالب (اختياري)'}>
                <textarea
                  className="input"
                  rows={4}
                  placeholder="اكتب ملاحظاتك على الإجابة…"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  disabled={grade.isPending || reviewRequired}
                  maxLength={2000}
                  style={{ resize: 'vertical', fontFamily: 'inherit' }}
                />
              </FormField>

              {grade.isError && (
                <p role="alert" className="text-xs text-red" style={{ marginBlockStart: 'var(--sp-2)' }}>
                  {apiErrorMessage(grade.error, 'تعذَّر حفظ الدرجة. حاول مرة أخرى.')}
                </p>
              )}
            </>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn ghost" onClick={requestClose} disabled={grade.isPending}>
            {done ? 'إغلاق' : 'إلغاء'}
          </button>
          {done ? (
            nextTarget && (
              <button type="button" className="btn primary" onClick={onNext} ref={nextBtnRef}>
                <Icon icon={Send} size={16} /> تقييم التالي
              </button>
            )
          ) : updatedTarget ? (
            <button type="button" className="btn primary hr-cta" onClick={(e) => { e.preventDefault(); reviewUpdate(); }} disabled={grade.isPending}>
              عرض الإجابة المحدّثة
            </button>
          ) : reviewRequired ? null : (
            <button
              type="submit"
              /* R305 DS: the dialog's ONE ember-flavored primary. */
              className="btn primary hr-cta"
              disabled={grade.isPending}
            >
              {grade.isPending ? 'جارٍ الحفظ…' : 'حفظ الدرجة'}
            </button>
          )}
        </div>
      </form>
      {guard}
      </div>
    </Modal>
  );
}


/* ── Messages (r170a inbox) — r171a shared extraction ──────────
 *
 * The inbox (rows, unread sweep, pagination) and the compose/reply
 * lifecycle (validation, send, toast, error mapping) moved verbatim to
 * the role-agnostic components/messages/ pair so the STUDENT side
 * could ship the same full loop — students previously received DMs
 * with no inbox at all (notification link:null). This file keeps every
 * exported name the route table and the unit suites use: MessagesPage
 * (a thin wrapper now) + the pure helpers re-exported below. The
 * teacher-specific half — the offering selector and its roster
 * optgroup — rides renderCompose/extraFields into the shared modal. */

/* Re-exports keep every existing import site (the route table's lazy
 * wrapper, the unit suites) working unchanged. */
export {
  isUnreadIncoming,
  MESSAGE_MAX_CHARS,
  validateMessageDraft,
  sendErrorMessage,
  collectCorrespondents,
} from '../../components/messages/MessagesInbox';

/** The teacher compose shell: the offering selector + its roster
 * optgroup (the only real student pool a teacher can call — see the
 * RECIPIENT SCOPE note in MessagesInbox). The offering selector feeds
 * the student optgroup only; it starts empty so useTeacherStudents
 * stays disabled (enabled: !!offeringId) until the teacher actually
 * picks a course — no roster fetch on a plain reply. */
function TeacherMessageCompose({
  preset,
  correspondents,
  onClose,
}: {
  preset: { id: string; name: string } | null;
  correspondents: Array<{ id: string; name: string }>;
  onClose: () => void;
}) {
  const words = useTenantWords();
  const [offeringId, setOfferingId] = useState('');
  const offsQ = useTeacherOfferings();
  const offerings = offsQ.data ?? [];
  const rosterQ = useTeacherStudents(offeringId || undefined);
  const roster = rosterQ.data ?? [];
  const offeringLabel = offerings.find((o) => o.id === offeringId)?.course.name;

  /* The roster's loading/error states ride the recipient select as
   * disabled options — exactly the r170a modal's rows. */
  const statusOptions = [
    ...(rosterQ.isPending ? [words.provider ? 'جارٍ تحميل متدرّبي الدورة…' : 'جارٍ تحميل طلاب المقرّر…'] : []),
    ...(rosterQ.isError ? [words.provider ? 'تعذَّر تحميل متدرّبي الدورة' : 'تعذَّر تحميل طلاب المقرّر'] : []),
  ];

  return (
    <MessageComposeModal
      presetRecipient={preset}
      correspondents={correspondents}
      recipientGroups={roster.length > 0 ? [{
        label: offeringLabel ? words.provider ? `متدرّبو ${offeringLabel}` : `طلاب ${offeringLabel}` : words.provider ? 'متدرّبو الدورة' : 'طلاب المقرّر',
        options: roster.map((s) => ({ id: s.studentId, name: s.name, detail: s.universityId })),
      }] : undefined}
      statusOptions={statusOptions}
      noRecipientsHint={words.provider ? 'لا يوجد مستلمون متاحون بعد. اختر دورة لمتدرّبيها.' : 'لا يوجد مستلمون متاحون بعد. اختر مقرّراً لطلابه.'}
      extraDirty={preset ? false : offeringId !== ''}
      extraFields={offerings.length > 0 && !preset ? ({ sendPending }) => (
        <FormField
          label={words.provider ? 'الدورة (لاختيار أحد متدرّبيك)' : 'المقرّر (لاختيار أحد طلابك)'}
          /* r351 A2 (Q3): how-it-works hint retired — the label says it. */
        >
          <select
            className="input"
            value={offeringId}
            onChange={(e) => setOfferingId(e.target.value)}
            disabled={sendPending}
          >
            <option value="">{words.provider ? '— بدون دورة —' : '— بدون مقرّر —'}</option>
            {offerings.map((o) => (
              <option key={o.id} value={o.id}>{o.course.name} ({o.course.code})</option>
            ))}
          </select>
        </FormField>
      ) : undefined}
      onClose={onClose}
    />
  );
}

export function MessagesPage() {
  const words = useTenantWords();
  return (
    /* R305 DS: the inbox keeps its own component contract — the
     * scope wrapper only declares the ember tokens around it. */
    <div className="hr-scope">
      <MessagesInbox
        title="الرسائل"
        /* r351 A2 (Q3): subtitle trimmed to the honest recipient scope —
         * the compose/reply instructions retired (the buttons exist). */
        subtitle={words.provider ? 'متدرّبو دوراتك ومن راسلك سابقاً.' : 'طلاب مقرّراتك ومن راسلك سابقاً.'}
        renderCompose={(args) => <TeacherMessageCompose {...args} />}
      />
    </div>
  );
}

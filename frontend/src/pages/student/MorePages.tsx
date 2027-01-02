import { useEffect, useRef, useState } from 'react';
import { datedDocDays } from '../../components/schedule/tripoliClock';
import { useUpcomingSessions } from '../../hooks/useUpcomingSessions';
import { DatedSessions } from '../../components/schedule/DatedSessions';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../lib/routes';
import {
  Medal, Activity,
  Headset,
  Bell, AlertTriangle, BookOpen, Download, CalendarDays,
  CheckCircle2, Check, Heart, GraduationCap, Printer,
  Hourglass, ArrowLeft, X, Megaphone,
  Library, BadgeCheck, FlaskConical, Radio, MapPin, Wallet,
  Sparkles,
} from 'lucide-react';
/* r395 — the paper kit (lead lane D): the transcript print seat on the
 * results page and the weekly-schedule sheet on the schedule page.
 * Consumed as-is — prop changes go to HANDOFF row 6. */
import { PrintDocHost, usePrintDoc } from '../../components/paper/PrintDocHost';
import { PrintableTranscript } from '../../components/paper/PrintableTranscript';
import { PrintableSchedule } from '../../components/paper/PrintableSchedule';
import { Bar, Radar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, RadialLinearScale, PointElement, LineElement, Filler } from 'chart.js';
import { ProgressBar, Badge, UserAvatar, AlertRow } from '../../components/primitives';
import { ErrorState, EmptyState, Skeleton, ChartSkeleton, ListSkeleton } from '../../components/primitives/States';
import { ChartFrame } from '../../components/charts';
import { Icon } from '../../components/Icon';
import { EmojiIcon } from '../../components/EmojiIcon';
import { useMyAchievements, useMySkills, useStudentResults, useMyEnrollments, useNotificationsFeed, useMarkNotifRead, useMarkAllNotifsRead, notifDeepLink, useArExperiences, useStudentMaterials, useFaculties, useCurrentInstitutionSlug, useStudentDashboard, useTrainingMe, submissionStatusAr, useAnnouncements, type AnnouncementRow, type StudentMaterial } from '../../hooks/useResources';
import { materialHref } from '../../lib/materialHref';
import { usePostsFeed } from '../../components/community/usePostsFeed';
import { formatNum, formatPctValue } from '../../utils/numbers';
import { useAuthStore, type InstitutionSummary } from '../../stores/auth.store';
import { cartesianOptions, chartAnimation, chartColors, useChartThemeKey } from '../../lib/chartTheme';
import { arUnit, countAr, timeAgoAr, WEEKDAY_NAMES_AR, formatDateTimeAr } from '../../lib/format';
import { tripoliWeekday } from '../../lib/calendar';
import { TIER_LABEL } from '../../lib/gamification';
import { gradeBand, type GradeBandKey } from '../../lib/courseMeta';
import { PageFrame, PageHeader as PatternPageHeader, RowList, RowItem, StatLine } from '../../components/patterns';
/* R359 (A3) — the sheet grammar: the framed sections + the KPI band of
 * real payload counts + the DataSheet register replace the §B2
 * SectionBar seats (the roster exemplar's recomposition); ResultsPage's
 * summary StatLine keeps its test-pinned deep-band seat. */
import { SheetSection, KpiBand, DataSheet, SheetEmpty, type DataSheetColumn } from '../../components/patterns';
import { MyCertificates } from '../../components/student/MyCertificates';
/* r369 slice 03 — the 20-level ladder: the landing's generated badge
 * rule (same geometry, extracted) driven by the REAL training level —
 * never a mock ladder. */
import { LEVEL_NAMES, LEVEL_TIER_GROUPS } from '../../components/gamification/LevelBadge';
import { Celebrate } from '../../components/gamification/Celebrate';
/* R319 (c3-S2) — the §B2 kit: the BarCount meta, the mono status chip +
 * the today week strip (the pages-B sweep's shared barrel for this
 * file's pages; the SectionBar seats retire onto the framed sheets). */
import { BarCount, EmptyCell, StatusChip, WeekStrip } from '../../components/student';
import '../../styles/training.css'; // gamification .tier-orb/.xp-*/.leaderboard-*/.achievement-* families (D11 css split, 12-15)
/* r404 W2 — the student home's own sheet: the living mastery map, the
   matrix heat grid, the انتظام الدراسة ribbon. */
import '../../styles/student/app-student.css';
import { MasteryPathMap } from '../../components/student/MasteryPathMap';
import { formatDate } from '../../utils/numbers';
/* ── r305-c (schedule family) + r305-d (supplemental family) imports —
   collapsed by the R305 integrator (handoff N1): the duplicated
   r305-student.css import was legal (Vite dedupes) but confusing. ── */
import '../../styles/student/ds-core.css';
import '../../styles/student/ds-schedule.css';
import '../../styles/student/ds-supplemental.css';
/* R319 (c3-S2): the sheet system — the §B2 component anatomy + the
 * academic family's harmonics (the same pair every converted student
 * page rides; this file's pages opt in per-page via .r319s-page). */
import '../../styles/student/pages.css';
import '../../styles/student/academic-pages.css';
/* r395 — product-surface scoped fixes (the social like-pair restructure). */
import '../../styles/surfaces/r395-student.css';
/* r405 W1 — the alerts surface's own harmonics (the unread rail + the
   body's legibility step), scoped under .r405-alerts. */
import '../../styles/student/student-alerts.css';

/* r405 — the family's header CTA touch floor (pointer-independent). */
import '../../styles/student/student-touchfloor.css';
import '../../styles/student/results-workspace.css';
import { useTenantWords } from '../../hooks/useTenantWords';
ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, RadialLinearScale, PointElement, LineElement, Filler);

/** Counted Arabic noun for point values (D17-2): ar-LY grouping with the
 *  proper one/dual/few/many forms — «نقطة واحدة»، «نقطتان»، «5 نقاط»، «25 نقطة».
 *  Local twin of TrainingPages' helper (lib/format is frozen this wave). */
function pointsAr(n: number): string {
  if (n === 1) return 'نقطة واحدة';
  if (n === 2) return 'نقطتان';
  return `${formatNum(n)} ${n <= 10 ? 'نقاط' : 'نقطة'}`;
}

/* r395 round-0 (voice-law + canonical terms): the mastery-points noun —
 * the ONE term for the XP economy on this surface is «نقطة إتقان»
 * (the topbar chip and the landing already speak it); «نقطة الإنجاز»
 * and «نقطة للمستوى» are retired level-speak. */
function masteryPointsAr(n: number): string {
  if (n === 1) return 'نقطة إتقان واحدة';
  if (n === 2) return 'نقطتا إتقان';
  return `${formatNum(n)} ${n <= 10 ? 'نقاط إتقان' : 'نقطة إتقان'}`;
}

/* ─── Gamification ─────────────────────────────────────────── */
/* Tier display maps (lib/gamification.ts, 13-15) for the training-points
 * economy. Visual system shared with the training module:
 * styles/training.css §gamification (tier orbs, XP bar, achievement
 * rows, leaderboard ranks). */

export function GamificationPage() {
  const words = useTenantWords();
  const ach = useMyAchievements();
  // Real XP economy — same scale the leaderboard ranks by.
  const dash = useStudentDashboard();
  // Real self-development progression (level / tier / distance to next level).
  const training = useTrainingMe();

  const xp = dash.data?.kpi?.totalXp ?? null;
  const me = training.data;
  const authUser = useAuthStore((s) => s.user);

  /* r369 slice 05 — <Celebrate/> fires on a REAL recorded level-up only:
     the remembered level (localStorage per user) vs the level the
     training payload reports. First-ever visit records silently (we
     observed no change — inventing a celebration would be a lie); a
     level drop (data correction) updates silently. The effect updates
     memory before any paint that could re-fire, so the moment is
     once-only across remounts, sessions and the celebration's own
     re-render. */
  const [celebration, setCelebration] = useState<{ id: string; rise?: string; label: string } | null>(null);
  const levelNow = me?.level?.level ?? null;
  const userId = authUser?.id ?? null;
  useEffect(() => {
    if (levelNow === null || !userId) return;
    const key = `ula-level:${userId}`;
    let remembered: number | null;
    try {
      const raw = window.localStorage.getItem(key);
      remembered = raw !== null ? Number(raw) : null;
      if (remembered !== null && !Number.isFinite(remembered)) remembered = null;
    } catch { /* storage unavailable — no memory, no celebration */ return; }
    if (remembered !== null && levelNow > remembered) {
      const name = LEVEL_NAMES[Math.min(Math.max(levelNow, 1), LEVEL_NAMES.length) - 1];
      setCelebration({
        id: `${key}:${levelNow}`,
        label: `تحديث المستوى: بلغت المستوى ${levelNow} · ${name}`,
      });
      /* r369 tone: a quiet text notice only — no sound, no rise counter. */
    }
    if (remembered !== levelNow) {
      try { window.localStorage.setItem(key, String(levelNow)); } catch { /* ignore */ }
    }
  }, [levelNow, userId]);

  /* r224 (4A redesign — Superlist): the page opens with the pattern
     header + one calm stat line (points / tier / cohort rank), then the
     two playful panels keep their system grammar (training.css §
     gamification: the tier orb and gold ride achievements ONLY). */
  return (
    <div className="r319s-page r404-gamif">
    <PageFrame width="default">
      <PatternPageHeader
        eyebrow={words.students}
        title="الإنجازات ونقاط الإتقان"
        description="تقدّمك ومستواك في مسارات التطوير الذاتي."
        actions={
          /* 22-c (A5 P3-2): one unit voice — the page mixed «XP»,
             «نقطة/نقاط» and bare «+N». pointsAr everywhere.
             R342-08 — the header CTA pair joins the points badge
             (the D11/D8 measured seat; the phone band hides the
             topbar «اسأل AI» ≤920, D6): the growth family's honest
             siblings — «الإنجازات والشهادات» (the badges/certs
             surface) and «مهاراتي».
             R359: the points readout rides the flat hairline flag —
             XP is an INK numeral, never a gold orb/badge (the color
             law; the gold seat stays on medal glyphs alone). */
          <>
            <Link to="/achievements" className="btn primary sm">
              <Icon icon={BadgeCheck} size={16} />
              {words.provider ? 'الشهادات' : 'الإنجازات والشهادات'}
            </Link>
            <Link to="/student/skills" className="btn ghost sm">
              <Icon icon={Sparkles} size={16} />
              مهاراتي
            </Link>
            {xp !== null && (
              <span className="sg-flag"><Icon icon={BadgeCheck} size={16} aria-hidden /> {pointsAr(xp)}</span>
            )}
          </>
        }
      />

      {/* R359 — the KPI band as INK numerals (the color law — progress
          values never ride colored orbs or tinted badges). r376: the
          captions speak the mastery vocabulary (نقاط الإتقان · المحطة ·
          الإنجازات) instead of the retired XP/LEVEL/BADGES game labels. The tier + distance-to-next survive as the
          LEVEL cell's delta; the honest error notes ride the deltas'
          tone register; the retry verbs stay one tap away below. */}
      <KpiBand
        items={[
          {
            /* r395 reconciliation: the caption/label pair is the R376-pinned
               register (caption «نقاط الإتقان» over label «نقاط الإنجاز») —
               the ONE-term unification moved to the delta voice below
               (masteryPointsAr) and the topbar chip, not this seat. */
            caption: 'نقاط الإتقان',
            label: 'نقاط الإنجاز',
            value: xp ?? 0,
            empty: xp === null,
            delta: dash.isError ? 'تعذّر تحميل نقاط الإتقان' : undefined,
            deltaTone: dash.isError ? 'danger' : undefined,
          },
          {
            caption: 'المحطة',
            label: 'محطة مسار الإتقان',
            value: me?.level ? me.level.level : 0,
            empty: !me?.level,
            delta: training.isError
              ? 'تعذّر تحميل المستوى'
              : me?.level
                /* r420a9 — delta shortened (measured 4-line pill @390, 98px):
                   the tier already reads in the ladder readout below and
                   the remaining-points note repeats under the progress
                   bar, so the pill carries the distance only. */
                ? `متبقّي ${masteryPointsAr(me.level.toNext)}`
                : 'لم يبدأ المسار بعد',
            deltaTone: training.isError ? 'danger' : undefined,
          },
          {
            caption: 'الإنجازات',
            label: 'الإنجازات الموثّقة',
            value: me?.badgeCount ?? 0,
            empty: !me,
          },
        ]}
      />

      {/* slice 05 — the once-only celebration moment for a real,
          freshly-recorded level-up (spec 05: never for an invented
          event). */}
      {celebration && (
        <Celebrate
          id={celebration.id}
                    label={celebration.label}
          onSettle={() => setCelebration(null)}
        />
      )}

      {/* r224 retries (the old deep band's affordances, preserved):
          a failed XP or level read keeps its honest retry verb. */}
      {(dash.isError || training.isError) && (
        <div className="flex items-center gap-2 flex-wrap text-xs text-muted">
          <span>
            تعذّر تحميل {dash.isError ? 'نقاط الإتقان' : ''}
            {dash.isError && training.isError ? ' و' : ''}
            {training.isError ? 'المستوى' : ''} — بيانات القسمين أعلاه قد تكون ناقصة.
          </span>
          {dash.isError && (
            <button type="button" className="btn ghost sm" onClick={() => dash.refetch()}>
              إعادة تحميل نقاط الإتقان
            </button>
          )}
          {training.isError && (
            <button type="button" className="btn ghost sm" onClick={() => training.refetch()}>
              إعادة تحميل المستوى
            </button>
          )}
        </div>
      )}

      {/* r369 slice 03 — the ladder section: the reference's 20-level
          grammar made honest. The current level, the tier, the /N
          progress into the next level and the remaining points all
          come from useTrainingMe (the same payload the LEVEL cell
          reads); when the read fails the section says so and offers
          the same retry, and when the student has not started the
          track the ladder renders fully locked — never a fabricated
          rung. STREAK: no streak field exists in any payload the app
          reads (verified hooks/resources/* — slice 02's finding), so
          no streak row renders; the gap rides the LEDGER. */}
      <SheetSection
        title="مسار الإتقان"
        desc="أربع مراحل أكاديمية وعشرون محطة، من القراءة إلى التخرّج. تُقرأ من نقاط التطوير الذاتي المسجَّلة."
      >
        {(() => {
          /* The real level, clamped to the ladder's twenty rungs — a
             level past 20 keeps its number in the readout and lights
             the full ladder (the honest reading of «ما بعد المعلّم»).
             On a failed read the ladder still renders — fully locked —
             under the honest error + retry (the grammar is never a
             blank box). */
          const real = training.isError ? 0 : (me?.level?.level ?? 0);
          const current = Math.min(Math.max(real, 0), 20);
          return (
            <>
              {training.isError && (
                <SheetEmpty
                  code="ERROR"
                  title="تعذّر تحميل المستوى"
                  desc="لم نستطع قراءة مستواك الحالي. المسار يظهر كاملاً دون تحديد."
                  action={<button type="button" className="btn ghost sm" onClick={() => training.refetch()}>إعادة المحاولة</button>}
                />
              )}
              {!training.isError && (() => {
            const pct = me?.level ? Math.max(0, Math.min(100, me.level.pctIntoLevel)) : 0;
            const name = current >= 1 ? LEVEL_NAMES[current - 1] : null;
            const group = current >= 1 ? LEVEL_TIER_GROUPS[Math.floor((current - 1) / 5)] : null;
            return (
              <div className="g369-progress">
                <div className="g369-progress-read">
                  <span className="g369-progress-name">
                    {name ? `المحطة ${formatNum(real)} · ${name}` : 'لم يبدأ المسار بعد'}
                  </span>
                  {group && me?.level && (
                    <span className="g369-progress-tier">
                      {group} · {TIER_LABEL[me.level.tier]}
                    </span>
                  )}
                </div>
                {me?.level && (
                  <>
                    <ProgressBar
                      value={pct}
                      color="var(--gold)"
                      ariaLabel={`التقدّم نحو المحطة ${formatNum(real + 1)}`}
                      label={`${formatNum(pct)}٪ من الطريق إلى المحطة ${formatNum(real + 1)}`}
                      showValue={false}
                    />
                    <p className="g369-progress-note">
                      {me.level.toNext > 0 && real < 20
                        ? `متبقّي ${masteryPointsAr(me.level.toNext)} حتى «${LEVEL_NAMES[real]}». المحطة ${formatNum(real + 1)}.`
                        : 'بلغت آخر محطة في المسار. إتقان موثّق.'}
                    </p>
                  </>
                )}
              </div>
            );
          })()}
          {/* r404 W2: THE LIVING MAP — the flat rung list became a
              serpentine map with a drawn-in trail, sealed stations and
              the one amber pulse on the current station (the ol stays
              the semantic surface inside the component). */}
          <MasteryPathMap current={current} names={LEVEL_NAMES} groups={LEVEL_TIER_GROUPS} />
            </>
          );
        })()}
      </SheetSection>

      <div>
        <SheetSection
          title="الإنجازات المحققة"
          aside={!ach.isPending && !ach.isError && (ach.data?.length ?? 0) > 0 ? (
            <BarCount
              n={ach.data!.length}
              srLabel={countAr(ach.data!.length, ['إنجاز واحد محقّق', 'إنجازان محقّقان', 'إنجازات محقّقة', 'إنجازاً محقّقاً'])}
            />
          ) : undefined}
        >
          {ach.isError ? <ErrorState error={ach.error} onRetry={() => ach.refetch()} /> : (
            <RowList
              aria-label="الإنجازات المحققة"
              loading={ach.isPending}
              empty={
                /* R359: the reserved-but-empty region — the hairline
                   placeholder frame (same copy, same one action). */
                <>
                  <SheetEmpty
                    code="NO-DATA"
                    title="لا إنجازات بعد"
                    desc="أكمل دروساً ومسارات في التطوير الذاتي لتفتح أول إنجاز."
                    action={<Link to="/training" className="btn primary sm">استكشف المسارات</Link>}
                  />
                </>
              }
            >
              {ach.data?.map((a) => (
                <RowItem
                  key={a.achievement.id}
                  leading={<span className="achievement-icon" aria-hidden><Icon icon={BadgeCheck} size={16} /></span>}
                  title={a.achievement.name}
                  meta={a.achievement.description}
                  /* R359: the earned points are an INK mono numeral — the
                     gold seat stays on the medal glyph alone. r374: the
                     unit reads «نقطة تطوير», not the game abbreviation XP. */
                  trailing={<span className="sg-label"><bdi dir="ltr">+{a.achievement.xp}</bdi> نقطة تطوير</span>}
                />
              ))}
            </RowList>
          )}
        </SheetSection>
      </div>
    </PageFrame>
    </div>
  );
}

/* ─── Local Arabic unit helper — arUnit + timeAgoAr now live in
   lib/format.ts (13-15 fold, audit 11-f P2-1; byte-identical copies
   of the former local helpers shared with CommunityPages). ── */

/* ─── Skills ───────────────────────────────────────────── */
export function SkillsPage() {
  const words = useTenantWords();
  const skills = useMySkills();
  const themeKey = useChartThemeKey();
  const cc = chartColors();
  /* Highest-mastery skill feeds the ChartFrame prose summary. Undefined
     in the pending/empty/error branches (this JSX block renders only
     with data present). */
  const topSkill = skills.data?.length
    ? skills.data.reduce((a, b) => (b.progressPct > a.progressPct ? b : a))
    : undefined;
  return (
    <div className="r319s-page">
    <PageFrame width="default">
      <PatternPageHeader
        eyebrow={words.students}
        title="المهارات والشهادات"
        description="رصد مهاراتك التقنية وتطوّرها مع الوقت."
        /* R342-08 — the header CTA pair (the D11/D8 measured seat;
           the phone band hides the topbar «اسأل AI» ≤920, D6):
           «التطوير الذاتي» is where skills GROW (the tracks),
           «مسار الإتقان» is the growth family's progress record. */
        actions={(
          <>
            <Link to="/training" className="btn primary sm">
              <Icon icon={GraduationCap} size={16} />
              التطوير الذاتي
            </Link>
            {!words.provider && (
              <Link to="/student/gamification" className="btn ghost sm">
                <Icon icon={Medal} size={16} />
                مسار الإتقان
              </Link>
            )}
          </>
        )}
      />

      {/* R359 — the KPI band: the measured-skill count + the honest
          mastery extremes from the same payload the radar renders
          (top + mean over the measured skills). */}
      <KpiBand
        items={[
          {
            label: 'مهارات مُقاسة',
            value: skills.isPending ? 0 : skills.isError ? '—' : (skills.data?.length ?? 0),
            empty: skills.isPending,
          },
          {
            label: 'أعلى إتقان',
            value: topSkill ? formatPctValue(topSkill.progressPct) : '—',
          },
          {
            label: 'متوسط الإتقان',
            value: skills.data?.length
              ? formatPctValue(skills.data.reduce((n, x) => n + x.progressPct, 0) / skills.data.length)
              : '—',
          },
        ]}
      />

      {/* R359 — the framed skill map: [01] with the honest measured-skill
          count on the head rule's aside slot. */}
      <SheetSection
        title="خريطة المهارات التقنية"
        aside={!skills.isPending && !skills.isError && (skills.data?.length ?? 0) > 0 ? (
          <BarCount
            n={skills.data!.length}
            srLabel={countAr(skills.data!.length, ['مهارة واحدة مُسجَّلة', 'مهارتان مُسجَّلتان', 'مهارات مُسجَّلة', 'مهارةً مُسجَّلة'])}
          />
        ) : undefined}
      >
        {skills.isPending ? (
          /* shape-matched skeleton: radar pane + progress rows */
          <div className="grid-1-2" style={{ alignItems: 'center' }} aria-busy="true">
            <ChartSkeleton height={300} />
            <div className="flex-col gap-4">
              {[0, 1, 2].map((i) => (
                <div className="flex-col gap-2" key={i} aria-hidden>
                  <div className="flex items-center justify-between">
                    <Skeleton width={90} height={13} />
                    <Skeleton width={72} height={18} rounded="var(--r-full)" />
                  </div>
                  <Skeleton width="100%" height={6} rounded="var(--r-full)" />
                </div>
              ))}
            </div>
          </div>
        ) : skills.isError ? <ErrorState error={skills.error} onRetry={() => skills.refetch()} /> :
         !skills.data?.length ? (
          /* R359: the empty map is the sheet's reserved-but-empty
             region — the hairline placeholder frame (same copy). */
          <SheetEmpty
            code="NO-DATA"
            title="لم تُسجَّل أي مهارة بعد"
            desc="تُحتسب المهارات تلقائياً من إنجازاتك الأكاديمية ومسارات التطوير."
          />
        ) : (
          <div className="grid-1-2" style={{ alignItems: 'center' }}>
            {/* 5-A6 (A11 P2-10): ChartFrame — the radar canvas gains
                role=img + an accessible name, a prose summary naming the
                top skill, and a visually-hidden data table (a bare
                <canvas> is opaque to screen readers; same treatment as
                the results bar chart further down the file). */}
            <ChartFrame
              ariaLabel="خريطة مهاراتك التقنية · مستوى الإتقان لكل مهارة"
              summary={topSkill ? `أعلى إتقان: ${topSkill.skill.name} · ${formatPctValue(topSkill.progressPct)}` : undefined}
              height={300}
              table={{
                caption: 'مستوى الإتقان لكل مهارة',
                columns: ['المهارة', 'مستوى الإتقان'],
                rows: skills.data.map((s) => [s.skill.name, `${formatPctValue(s.progressPct)}`]),
              }}
            >
              <Radar
                key={themeKey}
                data={{
                  labels: skills.data.map((s) => s.skill.name),
                  datasets: [{
                    label: 'مستوى الإتقان',
                    data: skills.data.map((s) => s.progressPct),
                    backgroundColor: `color-mix(in srgb, ${cc.accent} 18%, transparent)`,
                    borderColor: cc.accent,
                    borderWidth: 2,
                    pointBackgroundColor: cc.accent,
                    pointRadius: 3,
                  }],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  /* shared calm animation profile (token-based +
                     reduced-motion aware) instead of a raw 750ms */
                  animation: chartAnimation(),
                  plugins: { legend: { display: false } },
                  scales: {
                    r: {
                      min: 0, max: 100,
                      angleLines: { color: cc.grid },
                      grid: { color: cc.grid },
                      // NOTE: font family duplicated inline because chartTheme
                      // does not export its font stack yet (audit 0-d P3 —
                      // resolves when chartTheme exports FONT).
                      pointLabels: { color: cc.text, font: { family: 'IBM Plex Sans Arabic', size: 11 } },
                      ticks: { display: false, stepSize: 25 },
                    },
                  },
                }}
              />
            </ChartFrame>
            <div className="flex-col gap-4">
              <span className="r305s-eyebrow">سجلّ الإتقان</span>
              {skills.data.map((s) => (
                <div key={s.skill.id} className="flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>{s.skill.name}</span>
                    <span className="r305s-chip r305s-chip--accent"><span className="r305s-chip-dot" aria-hidden />المستوى {s.level} / 5</span>
                  </div>
                  <ProgressBar value={s.progressPct} showValue ariaLabel={`تقدّم مهارة ${s.skill.name}`} />
                </div>
              ))}
            </div>
          </div>
        )}
      </SheetSection>
    </PageFrame>
    </div>
  );
}

/* ─── Alerts ───────────────────────────────────────────── */
/* r155b: صفحة الإشعارات الكاملة كانت تُعرض «للقراءة فقط» — عدد غير
 * المقروء بلا تمييز بصري ولا سبيل للتعليم. تُضيف نفس قدرات
 * NotificationDropdown (الخطّ العلوي): تعليم صفّ فردي عبر hook
 * useMarkNotifRead، و«تعليم الكل» عبر useMarkAllNotifsRead (طلب
 * POST واحد)، والصفوف غير المقروءة تحمل شارة «غير مقروء» بنفس لون
 * العلامة (brand) الذي يحمله العدّاد في الترويسة.
 *
 * r157 (F8, 6A6): القصّ slice(0,30) كان يُخفي كل إشعار بعد الثلاثين
 * (الاستعلام نفسه limit=50). الآن صفحة كاملة عبر useNotificationsFeed
 * («عرض المزيد» تُلحق الصفحات)، وعدّاد غير المقروء يقرأه من meta الخادم
 * لا من الصفوف المحمّلة، وسطر «آخر N من M» يقول بصدق كم بقي مخفيّاً.
 *
 * r261 (4E إعادة تصميم — اتجاه Superlist): القائمة تتحوّل من بطاقات
 * تنبيه ملوّنة (.alert) إلى صفوف إدارة هادئة — قائمة أولًا، التفصيل
 * على الصف نفسه، فواصل شعرية وسطح ساكن. بئر أيقونة بلون النوع
 * (soft) فقط، والعنوان/الوصف/الوقت بلون الحبر بحسب القراءة؛ غير
 * المقروء يُقرأ من العنوان القويّ وبئر الإشارة قبل أي شارة، والتحكّم
 * «تعليم كمقروء» يبقى داخل الصف (عرف variables-gating). الأنماط في
 * notifications.css قسم .np-*.
 *
 * R304 (6-d): الصفحة على عقد الأنماط المشترك — PageFrame + PageHeader
 * (الشارة المعدودة وزرّ «تعليم الكل» يعلون الصفحة بدل بطاقة وسيطة)،
 * ولافتة فشل «تعليم الكل» مباشرة تحت الترويسة. تشريح القائمة
 * (np-list/np-row) وسلوكياتها مثبّتة كما هي. */
const NP_TONE_CLASS: Record<'red' | 'brand' | 'amber' | 'green', 'danger' | 'accent' | 'warning' | 'success'> = {
  red: 'danger',
  brand: 'accent',
  amber: 'warning',
  green: 'success',
};

/* إعلانات الجامعة — the audience word each announcement's scope rides.
 * The wire enum is backend/social.routes.ts's Announcement.scope; the
 * words are the institution's own vocabulary (الجامعة / الكليّة /
 * القسم / المقرّر), never engineering speak. */
const ANNOUNCEMENT_SCOPE_LABEL: Record<AnnouncementRow['scope'], string> = {
  PLATFORM: 'الجامعة',
  FACULTY: 'الكليّة',
  DEPARTMENT: 'القسم',
  OFFERING: 'المقرّر',
};
const PROVIDER_SCOPE_LABEL: Partial<Record<AnnouncementRow['scope'], string>> = {
  PLATFORM: 'المركز',
  FACULTY: 'المركز',
  OFFERING: 'الدورة',
};

function StudentAnnouncements() {
  const words = useTenantWords();
  const announcements = useAnnouncements();
  return (
      <section aria-label={words.provider ? 'إعلانات المركز' : 'إعلانات الجامعة'}>
      <SheetSection
        title={words.provider ? 'إعلانات المركز' : 'إعلانات الجامعة'}
        pad="none"
        aside={!announcements.isPending && !announcements.isError && (announcements.data?.length ?? 0) > 0 ? (
          <BarCount
            n={announcements.data?.length ?? 0}
            srLabel={countAr(announcements.data?.length ?? 0, ['إعلان واحد', 'إعلانان', 'إعلانات', 'إعلاناً'])}
          />
        ) : undefined}
      >
        {announcements.isPending ? (
          /* shape-matched skeleton: announcement rows (well + title + sub) */
          <div className="np-list" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div className="np-row np-skel" key={i} aria-hidden>
                <Skeleton width={36} height={36} rounded="var(--r-md)" />
                <div className="np-body flex-col gap-2">
                  <Skeleton width="46%" height={13} />
                  <Skeleton width="72%" height={11} />
                </div>
              </div>
            ))}
          </div>
        ) : announcements.isError ? (
          <div className="sg-pad-in">
            <div className="ledger-row ledger-row-flat" role="alert">
              <span className="ledger-lead"><b>الإعلانات</b></span>
              <span className="ledger-what">
                {words.provider ? 'تعذَّر تحميل إعلانات المركز.' : 'تعذَّر تحميل إعلانات الجامعة.'}{' '}
                <button type="button" className="btn ghost sm" onClick={() => announcements.refetch()}>إعادة المحاولة</button>
              </span>
            </div>
          </div>
        ) : (announcements.data?.length ?? 0) === 0 ? (
          <div className="sg-pad-in">
            <SheetEmpty
              code="NO-DATA"
              title="لا إعلانات منشورة الآن"
              desc={words.provider ? 'ستظهر إعلانات المركز هنا فور نشرها.' : 'ستظهر إعلانات الجامعة والكليّة هنا فور نشرها.'}
            />
          </div>
        ) : (
          <div className="sg-pad-in flex-col gap-2">
            {announcements.data!.map((a) => (
              <div key={a.id} className="list-row">
                <Icon icon={Megaphone} size={16} className="text-muted" />
                <div className="list-row-body">
                  <div className="list-row-title">
                    {a.title}
                    {a.pinned && (
                      <span className="sg-flag" data-tone="signal" style={{ marginInlineStart: 'var(--sp-2)' }}>مُثبّت</span>
                    )}
                  </div>
                  {a.body && <div className="list-row-sub">{a.body}</div>}
                  <div className="list-row-sub">
                    {a.author.firstName} {a.author.lastName} · {(words.provider ? PROVIDER_SCOPE_LABEL[a.scope] : undefined) ?? ANNOUNCEMENT_SCOPE_LABEL[a.scope]} · {timeAgoAr(a.publishedAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SheetSection>
      </section>
  );
}

export function AlertsPage() {
  const words = useTenantWords();
  const feed = useNotificationsFeed();
  const markRead = useMarkNotifRead();
  const markAllRead = useMarkAllNotifsRead();
  const logRef = useRef<HTMLElement>(null);
  const loadOlderRef = useRef<HTMLButtonElement>(null);
  const loadingOlder = useRef(false);
  // Keep a verified page visible only for this recoverable older-page
  // failure. Initial, background and auth failures keep their usual path.
  const status = (feed.error as { response?: { status?: number } } | null)?.response?.status;
  const nextPageUnavailable = !!feed.data && feed.isFetchNextPageError && status === 503;
  const hardError = feed.isError && !nextPageUnavailable;
  const showOlderError = nextPageUnavailable && !feed.isFetchingNextPage;

  const loadOlder = async () => {
    if (feed.isFetching || loadingOlder.current) return;
    loadingOlder.current = true;
    const button = loadOlderRef.current;
    const hadFocus = document.activeElement === button;
    try {
      const result = await feed.fetchNextPage({ cancelRefetch: false });
      // On the last page the footer goes away. Do not leave its keyboard
      // focus on the document, or steal focus from another control.
      if (result.isSuccess && !result.hasNextPage && hadFocus
        && (document.activeElement === button || document.activeElement === document.body)) {
        logRef.current?.focus({ preventScroll: true });
      }
    } finally {
      loadingOlder.current = false;
    }
  };
  // This page serves every role's bell; the announcements are for students.
  const isStudent = useLocation().pathname === ROUTES.studentAlerts;

  const items = feed.data?.pages.flatMap((p) => p.data) ?? [];
  /* Server truth: the unread badge reads the LAST page's meta.unread —
     a client-side filter would under-count as soon as pagination loads
     more rows than the first page (and lie about rows never fetched). */
  const meta = feed.data?.pages.at(-1)?.meta;
  const unreadCount = meta?.unread ?? 0;
  const total = meta?.total ?? items.length;

  const toneFor = (type: 'URGENT' | 'ACADEMIC' | 'SYSTEM' | 'SOCIAL'): 'red' | 'brand' | 'amber' | 'green' => {
    if (type === 'URGENT') return 'red';
    if (type === 'ACADEMIC') return 'brand';
    if (type === 'SYSTEM') return 'amber';
    return 'green';
  };
  const iconFor = (type: 'URGENT' | 'ACADEMIC' | 'SYSTEM' | 'SOCIAL') => {
    if (type === 'URGENT') return AlertTriangle;
    if (type === 'ACADEMIC') return BookOpen;
    if (type === 'SYSTEM') return Bell;
    return CheckCircle2;
  };

  return (
    <div className="r319s-page r405-alerts">
    <PageFrame width="default">
      <PatternPageHeader
        eyebrow={words.students}
        title="الإشعارات"
        description={isStudent ? words.provider ? 'آخر التحديثات والتذكيرات، وإعلانات المركز.' : 'آخر التحديثات والتذكيرات الأكاديمية، وإعلانات الجامعة والكليّة.' : 'آخر التحديثات والتذكيرات الأكاديمية.'}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {unreadCount > 0 ? (
              <>
                {/* R359: the unread count rides the flat hairline flag
                    (the ONE signal tone) — never a tinted pill. */}
                <span className="sg-flag" data-tone="signal">{arUnit(unreadCount, 'إشعار غير مقروء', 'إشعاران غير مقروءان', 'إشعارات غير مقروءة')}</span>
                {/* r395 recompose (BEFORE finding 4): reading and
                    following the notifications is the page's primary
                    act — the mark-all sweep steps down from the accent
                    slab to a quiet trailing ghost (behaviour, icon and
                    the variables-gating pending freeze are unchanged;
                    the unread flag above keeps the ONE signal tone). */}
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => markAllRead.mutate()}
                  disabled={markAllRead.isPending}
                >
                  <Icon icon={Check} size={16} />
                  {markAllRead.isPending ? 'جارٍ التعليم…' : 'تعليم الكل كمقروء'}
                </button>
              </>
            ) : (
              <span className="sg-flag" data-tone="positive">الكلّ مقروء</span>
            )}
          </div>
        }
      />

      {/* R359 — the KPI band: the server's honest totals (meta.total ·
          meta.unread from the LAST page — never a client-side filter)
          + the rows actually loaded. Honest-empty while pending. */}
      <KpiBand
        items={[
          {
            label: 'إشعارات في السجلّ',
            value: feed.isPending ? 0 : hardError ? '—' : total,
            empty: feed.isPending,
          },
          {
            /* r405 W1 voice: «من الخادم» was engineering speak — the
               student reads the count, not its transport. */
            label: 'غير مقروءة',
            value: feed.isPending ? 0 : hardError ? '—' : unreadCount,
            empty: feed.isPending,
          },
          {
            label: 'مقروءة',
            value: feed.isPending ? 0 : hardError ? '—' : total - unreadCount,
            empty: feed.isPending,
          },
        ]}
      />

      {/* r165d (D3): فشل «تعليم الكل كمقروء» كان صامتًا — الزرّ يعطّل نفسه
          أثناء الانتظار ثم يعود دون أي أثر (الخطّاف لا يُبطل الذاكرة
          إلا عند النجاح). نفس عرف صفحة رسائل الأستاذ (TeacherPages —
          form-feedback fail + «إعادة المحاولة» يعيد إطلاق العملية
          نفسها): اللافتة تسمّي الفشل، والمحاولة تعيد الطلب الجماعي —
          وتسكن مباشرة تحت الترويسة التي يقع فيها الفعل. */}
      {markAllRead.isError && (
        <div className="form-feedback fail" role="alert">
          <Icon icon={X} size={16} />
          <span className="flex-1">تعذَّر تعليم الإشعارات كمقروءة — تحقّق من اتصالك ثم أعد المحاولة.</span>
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
          >
            <Icon icon={Check} size={16} /> إعادة المحاولة
          </button>
        </div>
      )}

      {/* سطح القائمة الصامت — الترويسة أعلاه هي صاحبة العنوان والإجراءات.
          R305 DS: البطاقة تُسْقَط — الصفوف الشعرية تسكن سطح الصفحة مباشرة
          (القائمة أولًا) واللاصق المشترك يصنّف الكتلة. هذا المقطع محايد
          الدور: نفس المكوّن يخدم /admin/alerts و /teacher/alerts
          و /quality/notifications و /owner/notifications. */}
      <section ref={logRef} tabIndex={-1} className="r305p-alerts" aria-label="سجل الإشعارات">
        {/* R359 — the log's framed sheet (role-neutral — this section
            serves every role's alerts route): [01] NOTIFICATION LOG,
            the server's honest total on the head rule's aside slot
            (countAr for assistive tech). The np-row anatomy is pinned
            by its own suites and keeps its seat inside the frame. */}
        <SheetSection
          title="آخر الإشعارات"
          aside={!feed.isPending && !hardError && total > 0 ? (
            <BarCount
              n={total}
              srLabel={countAr(total, ['إشعار واحد', 'إشعاران', 'إشعارات', 'إشعاراً'])}
            />
          ) : undefined}
        >
        {feed.isPending ? (
          /* shape-matched skeleton: np rows (well + title + desc lines) */
          <div className="np-list" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div className="np-row np-skel" key={i} aria-hidden>
                <Skeleton width={36} height={36} rounded="var(--r-md)" />
                <div className="np-body flex-col gap-2">
                  <Skeleton width="42%" height={13} />
                  <Skeleton width="74%" height={11} />
                </div>
              </div>
            ))}
          </div>
        ) : hardError ? (
          <ErrorState error={feed.error} onRetry={() => feed.refetch()} />
        ) : items.length === 0 ? (
          /* R359: the reserved-but-empty region — the hairline
             placeholder frame (same honest copy). */
          /* r369 tone: no mascot in product empty states — a calm,
             plain zero-state. */
          <SheetEmpty code="NO-DATA" title="لا توجد إشعارات بعد" desc="ستظهر التذكيرات والتحديثات الأكاديميّة هنا." />
        ) : (
          <div className="np-list">
            {items.map((n) => {
              const unread = !n.readAt;
              /* r165d (D1): رابط التعمّق للإشعار — نفس قرار التوجيه الذي
                 يحمله صف اللوحة المنسدلة (notifDeepLink). العنوان هو باب
                 الصف (عرف r164-h في قائمة طلاب الأستاذ: «الاسم هو باب
                 الصفّ») — لا يمكن لفّ الصفّ كاملًا في رابط لأنّ صفوف غير
                 المقروء تحمل زرّ «تعليم كمقروء» داخل حدّ الـactions،
                 والتحكّم التفاعلي المتشعّب داخل مرساة مخالفٌ للقانون
                 الأدقّ (A12 P1-3: أزال CoursesPage تحكّمًا متشعّبًا داخل
                 مرساة البطاقة لهذا السبب نفسه). الروابط الخارجية
                 والنسبية للبروتوكول تُهمَل (الرابط الداخلي فقط). */
              const deepLink = notifDeepLink(n);
              const titleNode = deepLink ? (
                <Link
                  to={deepLink}
                  className="text-link"
                  title="الانتقال إلى مصدر الإشعار"
                >
                  {n.title}
                </Link>
              ) : n.title;
              /* variables-gating (the likeInFlight idiom): only the row
                 whose id is in flight goes pending — a shared isPending
                 would freeze every row's button + flip its label. */
              const rowPending = markRead.isPending && markRead.variables === n.id;
              return (
                <div key={n.id} className={`np-row${unread ? ' unread' : ''}`}>
                  <span className={`np-well ${NP_TONE_CLASS[toneFor(n.type)]}`} aria-hidden>
                    <Icon icon={iconFor(n.type)} size={16} />
                  </span>
                  <div className="np-body">
                    <p className="np-title">
                      {unread ? (
                        <span className="flex items-center gap-2 flex-wrap">
                          {titleNode}
                          {/* R359: the unread state rides the flat hairline
                              flag (the ONE signal tone). */}
                          <span className="sg-flag" data-tone="signal">غير مقروء</span>
                        </span>
                      ) : titleNode}
                    </p>
                    {n.body && <p className="np-desc">{n.body}</p>}
                    <p className="np-time">{timeAgoAr(n.createdAt)}</p>
                  </div>
                  <div className="np-tail">
                    {unread ? (
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => markRead.mutate(n.id)}
                        disabled={rowPending}
                        aria-label={`تعليم «${n.title}» كمقروء`}
                      >
                        <Icon icon={Check} size={16} />
                        {rowPending ? 'جارٍ التعليم…' : 'تعليم كمقروء'}
                      </button>
                    ) : (
                      <span className="np-read-mark" title="مقروء" aria-hidden>
                        <Icon icon={Check} size={16} />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            {/* r157 (F8): الصفحات الإضافية — سطر الإفصاح يقول بصدق كم
                إشعاراً محمّلاً من أصل الكل، و«عرض المزيد» تُلحق الصفحة
                التالية. عند استنفاد الصفحات يسقط العنصران معاً (لا زر
                ميّت ولا سطر يوهم بوجود المزيد). */}
            {feed.hasNextPage && (
              <div className="flex-col gap-2" style={{ alignItems: 'center', marginTop: 'var(--sp-2)' }}>
                {items.length < total && (
                  <p className="text-xxs text-subtle" style={{ margin: 0 }} role="note">
                    آخر <bdi>{formatNum(items.length)}</bdi> من <bdi>{formatNum(total)}</bdi>
                  </p>
                )}
                <div className={showOlderError ? 'form-feedback fail' : 'sr-only'} role="status">
                  {showOlderError ? 'تعذّر تحميل الإشعارات الأقدم.' : ''}
                </div>
                <button
                  ref={loadOlderRef}
                  type="button"
                  className="btn ghost sm"
                  onClick={() => void loadOlder()}
                  aria-disabled={feed.isFetching || undefined}
                >
                  {feed.isFetchingNextPage ? 'جارٍ التحميل…' : showOlderError ? 'إعادة المحاولة' : 'عرض المزيد'}
                </button>
              </div>
            )}
          </div>
        )}
        </SheetSection>
      </section>

      {isStudent && <StudentAnnouncements />}
    </PageFrame>
    </div>
  );
}

/* ─── Schedule ─────────────────────────────────────────── */
/* Weekday names live in lib/format.ts (WEEKDAY_NAMES_AR, 13-15). */

/* R359 — the weekday's real Latin classification (the framed day
 * sheets' captions): the same 0=Sunday contract WEEKDAY_NAMES_AR and
 * Date#getDay carry. */
const LATIN_WEEKDAYS = [
  'SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY',
] as const;

export function SchedulePage() {
  const words = useTenantWords();
  const q = useMyEnrollments();
  const dated = useUpcomingSessions('LEARNER');
  /* r395 HANDOFF row 6 — the printable weekly sheet's session facts.
   * Hooks live ABOVE the early returns (the rules-of-hooks contract);
   * the doc data itself is computed in the settled branch below. */
  const scheduleUser = useAuthStore((s) => s.user);
  const scheduleInstitution = useAuthStore((s) => s.currentInstitution);
  const print = usePrintDoc();

  if (q.isPending) {
    return (
      <div className="r319s-page">
      <PageFrame width="default">
        <PatternPageHeader eyebrow={words.students} title="الجدول الدراسي" description="جارٍ جمع جدولك…" />
        {/* R319 (c3-S2): the week strip — the page's genuine today/week
            context (the day rotation below anchors on it). */}
        <WeekStrip />
        {/* 5-C3 (A9 P2-2): bare spinner → day-section skeletons. The
            settled page is a stack of day sections (SectionBar +
            RowList rows); two day skeletons hold the visible band so
            the data-land swap doesn't jump (A9 V1). r299: the mirror
            recomposed for the pattern anatomy. */}
        {/* r365 batch-2: the mirror holds the settled page's own framed
            day sheets (the r172b loading-closure law — the old
            .pf-section-header bar encoded the pre-R359 seat). The
            weekday title/index are payload facts, so the pending head
            is a bar, never a lie. */}
        {[0, 1].map((d) => (
          <section key={d} aria-hidden>
            <SheetSection
              pad="none"
              title={<Skeleton width={90} height={16} />}
              aside={<Skeleton width={44} height={14} />}
            >
              <ListSkeleton rows={d === 0 ? 3 : 2} />
            </SheetSection>
          </section>
        ))}
      </PageFrame>
      </div>
    );
  }
  if (q.isError) {
    return (
      <div className="r319s-page">
      <PageFrame width="default">
        <PatternPageHeader eyebrow={words.students} title="الجدول الدراسي" />
        {/* r365 batch-2: the error rides the framed day sheet like the
            settled week (the calendar/matrix precedent). */}
        <SheetSection title="جدول الأسبوع">
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </SheetSection>
      </PageFrame>
      </div>
    );
  }

  // Flatten all schedule slots across all enrolments, then group by day-of-week.
  type Slot = { time: string; startTime: string; name: string; room: string; teacher: string };
  const byDay: Record<number, Slot[]> = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const e of q.data ?? []) {
    for (const slot of e.offering.schedule) {
      byDay[slot.dayOfWeek]?.push({
        time: `${slot.startTime} — ${slot.endTime}`,
        startTime: slot.startTime,
        name: e.offering.course.name,
        room: slot.room ?? e.offering.room ?? '—',
        teacher: `${e.offering.teacher.firstName} ${e.offering.teacher.lastName}`,
      });
    }
  }
  // Sort each day chronologically.
  for (const dayList of Object.values(byDay)) {
    dayList.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  const daysWithItems = Object.entries(byDay)
    .map(([dow, items]) => ({ dow: Number(dow), items }))
    .filter((d) => d.items.length > 0);

  /* r305-c (the reference): the header's meta line carries the week's real
   * load — the counted slot total (honest data, never decoration). */
  const totalSlots = daysWithItems.reduce((sum, d) => sum + d.items.length, 0);

  /* 22-c (A5 P3-6): the week rendered in a fixed 0–6 order regardless
     of the actual day. Anchor the rotation on TODAY (today's group
     first, then the coming days) and badge today's title. */
  const todayDow = tripoliWeekday(new Date());
  const orderedDays = [
    ...daysWithItems.filter((d) => d.dow === todayDow),
    ...daysWithItems.filter((d) => d.dow !== todayDow)
      .sort((a, b) => ((a.dow - todayDow + 7) % 7) - ((b.dow - todayDow + 7) % 7)),
  ];

  /* r395 HANDOFF row 6 — the printable weekly sheet consumes the SAME
   * slots the page renders, regrouped in FIXED day order (الأحد first,
   * the paper's contract — the screen's today-first rotation is a
   * screen affordance, not the record). Empty days print nothing. */
  const scheduleDocDays = WEEKDAY_NAMES_AR.map((day, dow) => ({
    day,
    items: byDay[dow] ?? [],
  }));

  return (
    <div className="r319s-page">
    <PageFrame width="default">
      <PatternPageHeader
        eyebrow={words.students}
        title="الجدول الدراسي"
        description="جدولك الأسبوعيّ مع أماكن المحاضرات."
        meta={totalSlots > 0
          ? countAr(totalSlots, ['حصة واحدة أسبوعياً', 'حصتان أسبوعياً', 'حصص أسبوعياً', 'حصة أسبوعياً'])
          : undefined}
        /* R341 (D7c): the header carries the page's CTA pair — the
            accent primary (the pages.mjs hover axis' measured primary;
            the shared .btn.accent wipe owns the ≥2-channel hover) and
            the quiet secondary. Honest navigation only: the same week
            on the month grid, and the offerings the slots come from. */
        actions={(
          <div className="flex items-center gap-2 flex-wrap">
            <Link to="/student/calendar" className="btn accent sm">
              <Icon icon={CalendarDays} size={16} />
              تقويم الشهر
            </Link>
            {/* r395 HANDOFF row 6 — the weekly sheet rides the paper kit:
                a quiet ghost beside the CTA pair (the page's ONE primary
                stays the month grid). */}
            <button type="button" className="btn ghost sm" onClick={print.show}>
              <Icon icon={Printer} size={16} />
              طباعة
            </button>
            <Link to="/student/courses" className="btn ghost sm">
              <Icon icon={BookOpen} size={16} />
              {words.provider ? 'دوراتي' : 'مقرّراتي'}
            </Link>
          </div>
        )}
      />

      {/* R319 (c3-S2): the week strip — the page's genuine today/week
          context: the current week as one hairline row of 7 cells with
          today inked (the day rotation below anchors on it). */}
      <WeekStrip />

      {/* R359 — the KPI band: the week's real load (the counted slot
          total the header meta speaks) + the active weekdays + the
          enrolled courses the slots come from. */}
      <DatedSessions feed={dated} />

      {totalSlots === 0 && (dated.sessions.length > 0 || dated.isLoading) ? null : (<>
      <KpiBand
        items={[
          {
            label: 'حصص أسبوعياً',
            value: totalSlots,
          },
          {
            label: 'أيام لها حصص',
            value: daysWithItems.length,
          },
          {
            label: words.provider ? 'دورات في جدولك' : 'مقرّرات في جدولك',
            value: q.data?.length ?? 0,
          },
        ]}
      />

      {daysWithItems.length === 0 ? (
        /* R359: the empty week is the sheet's reserved-but-empty
           region — the hairline placeholder frame (the old
           EmptyCell's copy, kept honest and verbatim). */
        <SheetEmpty
          code="NO-SCHEDULE"
          title="لا يوجد جدول مسجّل"
          desc={words.provider ? 'ستظهر محاضراتك هنا فور أن يُسجَّل الجدول دوراتك.' : 'ستظهر محاضراتك هنا فور أن يُسجَّل الجدول مقرّراتك.'}
        />
      ) : (
        /* r299 (final C): day sections on the pattern anatomy —
           R359: each day is a framed sheet whose [nn] index + Latin
           caption are the WEEKDAY's own number and name (real
           classifications — never the rotation position, so the
           today-anchored ordering can never lie). The day's honest
           slot count rides the head rule's aside slot (countAr for
           AT); today's marker keeps the mono chip register. RowList
           rows + separators stay the RowList's own. */
        <div className="flex-col gap-5">
          {orderedDays.map((d) => (
            <SheetSection
              key={d.dow}
              className="schedule-day"
              index={String(d.dow).padStart(2, '0')}
              caption={LATIN_WEEKDAYS[d.dow] ?? undefined}
              title={WEEKDAY_NAMES_AR[d.dow] ?? ''}
              aside={(
                <>
                  <BarCount
                    n={d.items.length}
                    srLabel={countAr(d.items.length, ['حصة واحدة', 'حصتان', 'حصص', 'حصة'])}
                  />
                  {d.dow === todayDow ? <StatusChip label="اليوم" tone="due" /> : null}
                </>
              )}
              pad="none"
            >
              <RowList aria-label={`حصص يوم ${WEEKDAY_NAMES_AR[d.dow]}`}>
                {d.items.map((it, i) => (
                  <RowItem
                    key={i}
                    leading={<bdi className="font-mono">{it.time}</bdi>}
                    title={it.name}
                    meta={<>{it.room} · {it.teacher}</>}
                  />
                ))}
              </RowList>
            </SheetSection>
          ))}
        </div>
      )}
      </>)}
    </PageFrame>

    {/* r395 HANDOFF row 6 — the weekly-sheet preview (body-level portal;
        print CSS shows the paper alone). */}
    <PrintDocHost open={print.open} onClose={print.close} onPrint={print.print} label="الجدول الدراسي الأسبوعي">
      <PrintableSchedule
        data={{
          recipient: scheduleUser ? `${scheduleUser.firstName} ${scheduleUser.lastName}`.trim() : '—',
          institution: scheduleInstitution?.name ?? 'أولارا',
          days: scheduleDocDays,
          dated: datedDocDays(dated.sessions),
          printedAt: new Date().toISOString(),
        }}
      />
    </PrintDocHost>
    </div>
  );
}

/* ─── Results ──────────────────────────────────────────── */
/* r299: the canonical grade band (r164-a) projected onto the StatLine's
 * semantic tone ladder — the value's color still comes from the SAME
 * band the teacher's table and the chart bars consume.
 * r395 reconciliation: the summary band's one-amber recompose retired
 * this ladder and broke the pinned r164-a tone contract — restored;
 * per-grade band color still stays on the detail feed too. */
function bandTone(gradePct: number): 'positive' | 'signal' | 'warning' | 'danger' {
  const color = gradeBand(gradePct).color;
  if (color === 'green') return 'positive';
  if (color === 'brand') return 'signal';
  if (color === 'amber' || color === 'gold') return 'warning';
  return 'danger';
}
export function ResultsPage() {
  const words = useTenantWords();
  const q = useStudentResults();
  // Remount the chart (and re-resolve its colours) when the theme flips.
  const themeKey = useChartThemeKey();
  /* r395 HANDOFF row 6 — the transcript print seat. The doc renders ONLY
   * the loaded record: recipient from the session user, institution from
   * the session context, rows from /me/results (a null grade prints
   * «—» inside the component). */
  const user = useAuthStore((s) => s.user);
  const institution = useAuthStore((s) => s.currentInstitution);
  const doc = usePrintDoc();

  if (q.isPending) {
    return (
      <div className="r319s-page student-results-workspace">
      <PageFrame width="default">
        <PatternPageHeader eyebrow="السجل الأكاديمي" title="النتائج والتقييمات" description="جارٍ جمع درجاتك…" />
        <SheetSection title="تفصيل النتائج">
          <ListSkeleton rows={4} />
        </SheetSection>
        {/* Keep the loaded summary and course-detail footprints while results arrive. */}
        <div className="r305s-band r305s-band--deep results-summary flex-col gap-3">
          <p className="r305s-eyebrow">ملخّص الدرجات</p>
          <div className="pf-statline" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="pf-stat">
                <Skeleton width={70} height={13} />
                <Skeleton width={56} height={24} />
              </div>
            ))}
          </div>
        </div>
      </PageFrame>
      </div>
    );
  }
  if (q.isError || !q.data) {
    return (
      <div className="r319s-page student-results-workspace">
      <PageFrame width="default">
        <PatternPageHeader eyebrow="السجل الأكاديمي" title="النتائج والتقييمات" />
        {/* r365 batch-2: the error rides the framed sheet like every
            other section on the page (the calendar/matrix precedent). */}
        <SheetSection>
          <ErrorState
          message="تعذَّر تحميل هذا القسم"
          error={q.error}
          onRetry={() => q.refetch()}
        />
        </SheetSection>
      </PageFrame>
      </div>
    );
  }

  const d = q.data;
  /* R355 (empty-state guard): a degraded/legacy payload (or the audit's
     empty envelope) can land without the nested aggregates — the typed
     contract is real but the wire is not validated. Normalize ONCE here
     instead of guarding every seat below (the 355dbe5 sweep fixed the
     courses.some read; this closes the whole access family — the
     headline/courseCount crash the fresh capture found). */
  const headline = d?.headline ?? { avgGradePct: null, highest: null, lowest: null, courseCount: 0 };
  const courses = d?.courses ?? [];
  const recentAssignments = d?.recentAssignments ?? [];
  const gradedCourses = courses.flatMap((course) => course.gradePct == null
    ? []
    : [{ ...course, gradePct: course.gradePct }]);
  const hasGrades = gradedCourses.length > 0;
  const cc = chartColors();
  /* r164-a (status semantics): النتائج الطالبية كانت تحمل سلّمًا
     خاصًا 85/70/60 يخالف سلّم النطاقات الكنونيّ الواحد
     (GRADE_BANDS 85/75/65/50 — lib/courseMeta): درجة 55٪ كانت تُرى
     حمراء «راسب» للطالب بينما جدول الأستاذ يعرضها «مقبولًا» ذهبية،
     و70–74 كانت «brand» بدل «جيّد». الآن كل سطح من أسطح هذه الصفحة
     يستهلك gradeBand نفسه الذي يستهلكه الأستاذ — طالب واحد، شارة
     واحدة، في كل مكان (عقد 22-a A6 P2). */
  const BAND_CHART_COLOR: Record<GradeBandKey, string> = {
    EXCELLENT: cc.success,
    VERY_GOOD: cc.accent,
    GOOD: cc.warning,
    PASS: cc.gold,
    WEAK: cc.danger,
  };
  // r164-e: the awaiting-grading half of the timeline. Optional on the
  // wire (additive backend field) — an older payload degrades to the
  // honest "nothing pending" copy instead of crashing.
  const pendingSubs = d?.pendingSubmissions ?? [];
  // Build the shared chart options ONCE per render (each cartesianOptions()
  // call resolves CSS custom properties — it is not free).
  const baseOpts = cartesianOptions({ horizontal: true });

  return (
    <div className="r319s-page student-results-workspace">
    <PageFrame width="default">
      <PatternPageHeader
        eyebrow="السجل الأكاديمي"
        title="النتائج والتقييمات"
        description={words.provider ? 'درجاتك بحسب الدورة وحالة تسليماتك.' : 'درجاتك بحسب المقرّر وحالة تسليماتك.'}
        meta={headline.courseCount > 0
          ? <>{countAr(headline.courseCount, [words.provider ? 'دورة واحدة مُقيَّمة' : 'مقرّر واحد مُقيَّم', words.provider ? 'دورتان مُقيَّمتان' : 'مقرّران مُقيَّمان', words.provider ? 'دورات مُقيَّمة' : 'مقرّرات مُقيَّمة', words.provider ? 'دورة مُقيَّمة' : 'مقرّراً مُقيَّماً'])}</>
          : undefined}
        /* R341 (D7c): the page's CTA pair — honest navigation to the
            assessments that produce these grades (the accent primary
            carries the measured hover; the ghost secondary stays
            quiet). Same family as the schedule header's pair. */
        actions={(
          <div className="flex items-center gap-2 flex-wrap">
            <Link to="/student/online-exams" className="btn primary sm">
              <Icon icon={Activity} size={16} />
              الاختبارات
            </Link>
            {/* r395 HANDOFF row 6 — the transcript rides the paper kit:
                a quiet ghost beside the CTA pair (the page's ONE primary
                stays the assessments link). */}
            <button type="button" className="btn ghost sm" onClick={doc.show}>
              <Icon icon={Printer} size={16} />
              طباعة
            </button>
            <Link to="/student/courses" className="btn ghost sm">
              <Icon icon={BookOpen} size={16} />
              {words.provider ? 'دوراتي' : 'مقرّراتي'}
            </Link>
          </div>
        )}
      />

      <SheetSection title="تفصيل النتائج">
        {courses.length === 0 ? (
          <EmptyCell label="لم تُسجَّل درجات بعد." />
        ) : (
          <div className="flex-col gap-4">
            {courses.map((course) => {
              const label = (
                <>
                  {course.courseName}{' '}
                  (<bdi dir="ltr" className="font-mono">{course.courseCode}</bdi>)
                  {course.term && <> · {words.provider ? 'الدفعة' : 'الفصل'} <bdi dir="ltr" className="font-mono">{course.term}</bdi></>}
                </>
              );
              return course.gradePct == null ? (
                <div key={course.offeringId} className="results-ungraded">
                  <span>{label}</span>
                  <span className="text-muted">لم تُرصد درجة</span>
                </div>
              ) : (
                <ProgressBar
                  key={course.offeringId}
                  value={course.gradePct}
                  label={label}
                  ariaLabel={words.provider ? `درجة دورة ${course.courseName}` : `درجة مقرّر ${course.courseName}`}
                  color={gradeBand(course.gradePct).barColor}
                />
              );
            })}
          </div>
        )}
      </SheetSection>

      <MyCertificates />

      {/* r164-e (assessment loop) — the timeline's middle step. Submitted
          work that has not been graded yet had NO student surface at all:
          it silently dropped out of the agenda (which only lists the
          un-submitted) and never appeared in the graded feed below. This
          section keeps the state visible — with its own timestamp and the
          honest what-happens-next — until the teacher's grade lands.
          R304 (6-d): the block rides the pattern row grammar (SectionHeader
          + RowList/RowItem) — the same day-section anatomy the schedule
          page carries; the graded feed below keeps its AlertRow tones. */}
      <SheetSection
        title="تسليمات بانتظار التقييم"
        /* R341 (D7c) reconciliation — tests are law: the honest empty
            state keeps its pinned sentence (ResultsPage-timeline ×2)
            on the head rule's aside; the counted meta rides the
            non-empty branch only. */
        aside={pendingSubs.length === 0
          ? words.provider ? 'لا شيء بانتظار تقييم المدرّب حالياً' : 'لا شيء بانتظار تقييم الأستاذ حالياً'
          : (
            <BarCount
              n={pendingSubs.length}
              srLabel={countAr(pendingSubs.length, ['تسليم واحد بانتظار التقييم', 'تسليمان بانتظار التقييم', 'تسليمات بانتظار التقييم', 'تسليماً بانتظار التقييم'])}
            />
          )}
      >
      {pendingSubs.length === 0 ? (
        <p className="text-sm text-muted" style={{ margin: 0 }}>
          كل ما سلّمته وتمّ تقييمه يظهر في «آخر الواجبات المقيَّمة» أدناه — وسيصلك إشعار لحظة رصد أي درجة جديدة.
        </p>
      ) : (
        <RowList aria-label="تسليمات بانتظار التقييم">
          {pendingSubs.slice(0, 6).map((p) => {
            const st = submissionStatusAr(p.status);
            return (
              <RowItem
                key={p.id}
                leading={
                  /* نفس بئر الإشارة اللين الذي تحمله صفوف الإشعارات —
                     العبرة بالحالة قبل أي شارة (amber = سلّم في وقته،
                     red = سلّم متأخرًا). */
                  <span className={`np-well ${p.late ? 'danger' : 'warning'}`} aria-hidden>
                    <Icon icon={Hourglass} size={16} />
                  </span>
                }
                title={p.title}
                meta={
                  <span className="flex-col gap-1" style={{ display: 'flex' }}>
                    <span title={formatDateTimeAr(p.submittedAt)}>
                      {p.courseName} · <bdi className="font-mono" dir="ltr">{p.courseCode}</bdi> · سلّمته {timeAgoAr(p.submittedAt)}
                    </span>
                    <span>{st.hint}</span>
                  </span>
                }
                trailing={
                  <span className="flex items-center gap-2">
                    <Badge color={st.color}>{st.label}</Badge>
                    {p.offeringId && (
                      <Link
                        to={`/student/courses/${p.offeringId}`}
                        className="btn ghost sm"
                        title={words.provider ? 'الرجوع إلى سياق الدورة حيث يظهر هذا الواجب' : 'الرجوع إلى سياق المقرّر حيث يظهر هذا الواجب'}
                      >
                        <Icon icon={ArrowLeft} size={16} />
                        {words.provider ? 'الدورة' : 'المقرّر'}
                      </Link>
                    )}
                  </span>
                }
              />
            );
          })}
        </RowList>
      )}
      </SheetSection>

      <SheetSection title="آخر الواجبات المقيَّمة">
          {recentAssignments.length === 0 ? (
            <EmptyCell
              label="لا توجد تقييمات حديثة."
            />
          ) : (
            <div className="flex-col gap-2">
              {recentAssignments.slice(0, 6).map((a) => {
                /* r164-a (status semantics): الصفّ يحمل نطاق درجته من
                   السلّم الكنونيّ — الشارة نفسها («ممتاز»…«ضعيف») التي
                   يعرضها جدول درجات الأستاذ لنفس الرقم، ومحاذاة اللون
                   مع الشارة تحلّ الانفصال البصريّ القديمّ (55٪ حمراء
                   هنا بينما هي «مقبول» عند الأستاذ). الأيقونة تقول
                   الحالة الصادقة فقط: علامة تحقّق لكل اجتياز (≥50)
                   ومثلث تحذير للضعيف (<50) — قبل r164-a كان الوجب
                   «الجيّد» 60–69 يظهر بمثلث التحذير.
                   r395 round-0: النطاق يُقرأ من النسبة المشتقّة من الكسر
                   نفسه حين يوجد (grade/maxScore) — قياس واحد لا اثنان. */
                const bandPct = a.grade != null && a.maxScore != null
                  ? (a.grade / a.maxScore) * 100
                  : a.gradePct;
                const band = gradeBand(bandPct);
                return (
                  <AlertRow
                    key={a.id}
                    color={band.color}
                    icon={band.key === 'WEAK' ? AlertTriangle : CheckCircle2}
                    /* r164-e: the graded step carries the full verdict —
                       score AND ceiling (the pct alone hid the rubric),
                       falling back to the legacy pct-only title for a
                       pre-r164-e payload. */
                    title={
                      <span className="flex items-center gap-2 flex-wrap">
                        {/* r395 round-0 (honest pairing): when the rubric
                            fraction (grade/maxScore) exists, the % beside
                            it is DERIVED from that same fraction — the old
                            render trusted the payload's separate gradePct,
                            and a weighted/inconsistent payload printed
                            «100 / 100 (84%)», a self-contradiction. The
                            verdict band keys on the same derived measure
                            so the badge can't disagree with the number. */}
                        {a.grade != null && a.maxScore != null
                          ? <>{a.title} — <bdi className="font-mono">{a.grade} / {a.maxScore}</bdi> <span className="text-xs text-subtle">(<bdi>{formatPctValue((a.grade / a.maxScore) * 100)}</bdi>)</span></>
                          : <>{a.title} — <bdi>{formatPctValue(a.gradePct)}</bdi></>}
                        <Badge color={band.color}>{band.label}</Badge>
                      </span>
                    }
                    /* r164-e: ملاحظة الأستاذ داخل الصف — الخطوة الأخيرة
                       من الحلقة كانت تنتهي عند الرقم. */
                    description={
                      a.feedback
                        ? <span className="flex-col gap-1" style={{ display: 'flex' }}>
                            <span>{words.provider ? 'ملاحظة المدرّب:' : 'ملاحظة الأستاذ:'}{' '} {a.feedback}</span>
                            {a.submittedAt && (
                              <span className="text-xs text-subtle" title={formatDateTimeAr(a.submittedAt)}>
                                سلّمته {timeAgoAr(a.submittedAt)} · قُيِّم {a.gradedAt ? timeAgoAr(a.gradedAt) : '—'}
                              </span>
                            )}
                          </span>
                        : a.gradedAt ? `قُيِّم ${timeAgoAr(a.gradedAt)}` : ''
                    }
                    actions={(
                      <Link
                        to={`/student/courses/${a.offeringId}`}
                        className="btn ghost sm"
                        title={words.provider ? 'الرجوع إلى سياق الدورة حيث يظهر هذا الواجب' : 'الرجوع إلى سياق المقرّر حيث يظهر هذا الواجب'}
                      >
                        <Icon icon={ArrowLeft} size={16} />
                        {words.provider ? 'الدورة' : 'المقرّر'}
                      </Link>
                    )}
                  />
                );
              })}
            </div>
          )}
      </SheetSection>
      {/* r299 (final C): the three headline KPI cards ride ONE StatLine —
          the same fact line the dashboard and the course page open
          with. The r164-a canonical grade band still colors each value
          (tone is derived from the band, never re-invented here).
          r305-c (the reference): the strip is the page's ONE deep band — the
          theme-reactive inversion earns the hierarchy; the sheet
          re-derives every inner ink toward the band's own fg pole so
          the canonical tones stay AA in both themes.
          R341 (D7c): the ink pole now rides the SHARED band class
          (ds-core.css §3); this seat keeps the test-pinned
          .results-summary hook with the layout on utilities. */}
      <div className="r305s-band r305s-band--deep results-summary flex-col gap-3">
        <p className="r305s-eyebrow">ملخّص الدرجات</p>
        {/* r365 batch-2: the band IS the page's KPI seat - the three
            headline stats spread across the full line (the r348 opt-in)
            and a not-yet datum rides the honest-empty register. */}
        <StatLine
        spread
        items={[
          {
            label: 'أعلى درجة',
            value: headline.highest ? <bdi>{formatPctValue(headline.highest.gradePct)}</bdi> : '—',
            empty: !headline.highest,
            hint: headline.highest?.courseName ?? 'لا توجد درجات بعد',
            /* r395 reconciliation: the canonical r164-a band tone is the
               pinned register — the value's color IS the same grade
               band the teacher's table reads. */
            tone: headline.highest ? bandTone(headline.highest.gradePct) : 'neutral',
          },
          {
            label: 'المتوسّط',
            value: headline.avgGradePct !== null ? <bdi>{formatPctValue(headline.avgGradePct)}</bdi> : '—',
            empty: headline.avgGradePct === null,
            hint: headline.courseCount > 0
              ? words.provider ? `عبر ${countAr(headline.courseCount, ['دورة واحدة', 'دورتين', 'دورات', 'دورة'])}` : `عبر ${countAr(headline.courseCount, ['مقرّر واحد', 'مقرّرين', 'مقرّرات', 'مقرّراً'])}`
              : 'لا تقييمات بعد',
            tone: headline.avgGradePct !== null ? bandTone(headline.avgGradePct) : 'neutral',
          },
          {
            label: 'أدنى درجة',
            value: headline.lowest ? <bdi>{formatPctValue(headline.lowest.gradePct)}</bdi> : '—',
            empty: !headline.lowest,
            hint: headline.lowest?.courseName ?? '—',
            /* r395 reconciliation: the canonical r164-a band tone is the
               pinned register (see أعلى درجة). */
            tone: headline.lowest ? bandTone(headline.lowest.gradePct) : 'neutral',
          },
        ]}
        />
      </div>

      {/* 5-A6 P2-9 — r365 batch-2: the page's one data visualization
          rides the framed sheet ([01] GRADE CHART) like every other
          section — the §6.2 hairline anatomy, not a floating card. The
          .results-chart-card hook class stays on the section. */}
      <SheetSection
        title={words.provider ? 'درجاتك حسب الدورة' : 'درجاتك حسب المقرّر'}
        desc={hasGrades ? words.provider ? 'النسبة المرجَّحة لكل دورة' : 'النسبة المرجَّحة لكل مقرّر' : 'ستظهر درجاتك هنا فور تسجيلها'}
        className="results-chart-card"
      >
        {!hasGrades ? (
          <EmptyState illustration="empty-list" title="لم تُسجَّل أي درجات بعد" description={words.provider ? 'يبدأ الحساب فور رصد أوّل تقييم في أي دورة.' : 'يبدأ الحساب فور رصد أوّل تقييم في أي مقرّر.'} />
        ) : (
          // 5-A6 P1-2 — ChartFrame: the canvas gains role=img + an
          // accessible name, a prose summary and a visually-hidden data
          // table (the dashboard doughnut's treatment 40 lines away in
          // spirit; a bare <canvas> is opaque to screen readers).
          <ChartFrame
            className="results-chart-frame"
            ariaLabel={words.provider ? 'درجاتك حسب الدورة بالنسبة المئوية' : 'درجاتك حسب المقرّر بالنسبة المئوية'}
            summary={
              headline.avgGradePct !== null
                ? words.provider ? `متوسّط درجاتك ${formatPctValue(headline.avgGradePct)} عبر ${countAr(headline.courseCount, ['دورة واحدة', 'دورتين', 'دورات', 'دورة'])}` : `متوسّط درجاتك ${formatPctValue(headline.avgGradePct)} عبر ${countAr(headline.courseCount, ['مقرّر واحد', 'مقرّرين', 'مقرّرات', 'مقرّراً'])}`
                : 'لم تُسجَّل درجات بعد.'
            }
            height={Math.max(180, gradedCourses.length * 32)}
            table={{
              caption: words.provider ? 'درجاتك حسب الدورة بالنسبة المئوية' : 'درجاتك حسب المقرّر بالنسبة المئوية',
              columns: [words.provider ? 'الدورة' : 'المقرّر', 'الدرجة'],
              rows: gradedCourses.map((r) => [r.courseName, formatPctValue(r.gradePct)]),
            }}
          >
            {/* Horizontal bars — Arabic course names read at full width on
                the start edge, and the reversed value axis anchors 0 at the
                inline-start edge so bars grow in the reading direction
                (audit 0-d P2). Inline value labels are dropped: the shared
                valueLabels plugin draws at the value-end assuming an
                LTR axis (chartTheme.ts, wave-2); exact values stay
                readable in the adjacent detail card and in tooltips. */}
            <Bar
              key={themeKey}
              data={{
                labels: gradedCourses.map((r) => r.courseName),
                datasets: [{
                  label: 'الدرجة',
                  data: gradedCourses.map((r) => r.gradePct),
                  /* r164-a: كل عمود يحمل لون نطاقه من السلّم الكنونيّ
                     (PASS = cc.gold) بدل السلّم الخاصّ القديم الذي كان
                     يصبغ 50–64٪ بالأحمر. */
                  backgroundColor: gradedCourses.map((r) => BAND_CHART_COLOR[gradeBand(r.gradePct).key]),
                  borderRadius: 6,
                  maxBarThickness: 26,
                }],
              }}
              options={{
                ...baseOpts,
                indexAxis: 'y',
                scales: {
                  x: { ...baseOpts.scales!.x, reverse: true, min: 0, max: 100 },
                  y: { ...baseOpts.scales!.y, position: 'right' },
                },
              } as unknown as never}
            />
          </ChartFrame>
        )}
      </SheetSection>

    </PageFrame>

    {/* r395 HANDOFF row 6 — the transcript preview: a body-level portal
        outside #root; print CSS shows the paper alone. */}
    <PrintDocHost open={doc.open} onClose={doc.close} onPrint={doc.print} label="كشف الدرجات">
      <PrintableTranscript
        data={{
          recipient: user ? `${user.firstName} ${user.lastName}`.trim() : '—',
          institution: institution?.name ?? 'أولارا',
          rows: courses.map((r) => ({
            courseCode: r.courseCode,
            courseName: r.courseName,
            term: r.term,
            gradePct: r.gradePct,
          })),
          avgGradePct: headline.avgGradePct,
          courseCount: headline.courseCount,
          printedAt: new Date().toISOString(),
        }}
      />
    </PrintDocHost>
    </div>
  );
}

/* ─── Labs / AR-VR ─────────────────────────────────────── */
// LabsPage moved to its own file (LabsPage.tsx).

/* ─── AR/VR ────────────────────────────────────────────── */
export function ArVrPage() {
  const words = useTenantWords();
  const q = useArExperiences();

  return (
    <PageFrame width="default">
      {/* r168b: honesty — the page is a CATALOG of seeded AR/VR titles;
          no launch action exists yet (the dead launch button was removed
          earlier). The subtitle no longer promises interactive 3D
          content delivery. */}
      <PatternPageHeader
        eyebrow="المعامل والتقنيات"
        title="تجارب AR / VR"
        description={words.provider ? 'فهرس تجارب AR/VR للدورات العمليّة. التشغيل غير متاح بعد.' : 'فهرس تجارب AR/VR للمقرّرات العمليّة. التشغيل غير متاح بعد.'}
        /* R342-08 — the [01] numeral + eyebrow seat this page on the
           family grammar (live/map's header precedent), and the CTA
           pair rides the masthead (the D11/D8 measured seat; the
           phone band hides the topbar «اسأل AI» ≤920, D6): the
           immersive trio's honest siblings — navigation-only (the
           catalog is honest about no launch action yet). */
        actions={(
          <>
            <Link to="/student/labs" className="btn primary sm">
              <Icon icon={FlaskConical} size={16} />
              المعامل الافتراضية
            </Link>
            <Link to="/student/live" className="btn ghost sm">
              <Icon icon={Radio} size={16} />
              البث المباشر
            </Link>
          </>
        )}
      />

      {/* R359 — the KPI band: the catalog's real counts (the total +
          the AR/VR split from the same payload the index renders). */}
      {!q.isPending && !q.isError && q.data && q.data.length > 0 && (
        <KpiBand
          items={[
            {
              label: 'تجارب في الفهرس',
              value: q.data.length,
            },
            {
              label: 'تجارب واقع افتراضي',
              value: q.data.filter((e) => e.type === 'VR').length,
            },
            {
              label: 'تجارب واقع معزّز',
              value: q.data.filter((e) => e.type === 'AR').length,
            },
          ]}
        />
      )}

      {/* R359 — the framed index: [01] AR/VR INDEX; every honest state
          (loading/error/empty/resolved) lives inside the frame. */}
      <SheetSection title="فهرس التجارب">
      {q.isPending ? (
        /* r148 (AUDIT-2 L8): هيكل مطابق الشكل بدل السبينر الصفحي —
           R305 DS: نفس صفوف القائمة (بئر + عنوان + سطران). */
        <ListSkeleton rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data || q.data.length === 0 ? (
        <EmptyState illustration="empty-list"
          title="لا توجد تجارب AR/VR بعد"
          description="ستظهر هنا حين يضيفها المسجل العام."
        />
      ) : (
        <RowList aria-label="فهرس تجارب AR/VR">
          {q.data.map((e) => (
            <RowItem
              key={e.id}
              leading={
                <span className="r305v-well" aria-hidden>
                  <Icon icon={Headset} size={18} />
                </span>
              }
              title={e.title}
              meta={
                <>
                  <span>{e.subject}</span>
                  {e.description && <span className="r305v-desc">{e.description}</span>}
                </>
              }
              /* R359: the experience type rides the flat hairline flag
                  (mono content, never a tinted Badge fill). */
              trailing={<span className="sg-flag"><bdi className="font-mono" dir="ltr">{e.type}</bdi></span>}
            />
          ))}
        </RowList>
      )}
      </SheetSection>
    </PageFrame>
  );
}

/* ─── Social ───────────────────────────────────────────── */
/* The trending derivation + the whole feed state machine live in
   usePostsFeed (shared with the /community PostsFeedPanel). */

export function SocialPage() {
  const words = useTenantWords();
  /* The feed's state machine — draft persistence, the optimistic
   * like/un-like ledger, the reaction snapshots, the trending
   * derivation — is the SAME machine /community's PostsFeedPanel
   * renders (usePostsFeed, one shared draft per user, one ledger per
   * session). This sheet owns only the r319 pattern presentation. */
  const {
    user, posts, createPost, draft, setDraft, submit, publish,
    hasReacted, reactedIds, unreactedIds, reactionBase, burstId, failedLike,
    onLike, onUnlike, likeInFlight, trending,
  } = usePostsFeed();


  return (
    <div className="r319s-page">
    <PageFrame width="default">
      <PatternPageHeader
        eyebrow={words.students}
        title="الشبكة الاجتماعية"
        description={words.provider ? 'تواصل مع زملائك ومدرّبيك حول الدورات والمشاريع.' : 'تواصل مع زملائك وأساتذتك حول المقرّرات والمشاريع.'}
      />

      <div className="grid-2-1">
        <div className="flex-col gap-3">
          {/* Composer — R359: the framed [01] COMPOSER sheet (the form
              keeps its anatomy; the Card wrapper retires). */}
          {user && (
            <SheetSection title="منشور جديد">
              <form onSubmit={submit} className="flex-col gap-3">
                <div className="flex items-start gap-3">
                  <UserAvatar
                    initials={user.avatarInitials ?? `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`}
                    color={user.avatarColor ?? undefined}
                    size={36}
                  />
                  <textarea
                    className="social-composer"
                    aria-label="اكتب منشوراً جديداً"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="ماذا يدور في ذهنك؟ (يمكنك استخدام #هاشتاج)"
                    rows={2}
                    maxLength={2000}
                  />
                </div>
                {createPost.isError && (
                  <div className="social-compose-error" role="alert">
                    <Icon icon={AlertTriangle} size={16} aria-hidden />
                    <span>تعذّر نشر المنشور. نصّك ما زال محفوظاً بالأعلى.</span>
                    <button type="button" className="btn ghost sm" onClick={publish}>
                      إعادة المحاولة
                    </button>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="r305s-meta-row">
                    {draft.trim() !== '' && <span>مسودة محفوظة تلقائيّاً</span>}
                    {/* r395 recompose (BEFORE finding 5): the counter is a
                        numeric line — it reads LTR like every numeral run
                        («0 / 2000», current first). In the RTL flow the
                        bare runs resolved to the backwards «2000 / 0». */}
                    <span dir="ltr"><bdi>{formatNum(draft.length)}</bdi> / <bdi>2000</bdi></span>
                  </span>
                  <button
                    type="submit"
                    className="btn primary sm"
                    disabled={!draft.trim() || createPost.isPending}
                    /* r405 W6: the empty-draft state explains itself
                       (the click law's disabled-with-reason seat). */
                    aria-disabled={!draft.trim() || undefined}
                    title={!draft.trim() ? 'اكتب نصّ المنشور أولاً' : undefined}
                  >
                    {createPost.isPending ? 'جارٍ النشر…' : 'نشر'}
                  </button>
                </div>
              </form>
            </SheetSection>
          )}

          {/* R359 — the framed [02] FEED sheet: every honest state
              (loading/error/empty/resolved) lives inside the frame;
              the article.post anatomy is pinned by its own suite. */}
          <SheetSection title="آخر المنشورات">
          {posts.isPending ? (
            <div>
              {/* shape-matched skeleton: two post cards */}
              <div className="flex-col gap-4" aria-busy="true">
                {[0, 1].map((i) => (
                  <div key={i} aria-hidden>
                    <div className="flex items-center gap-3" style={{ marginBlockEnd: 'var(--sp-3)' }}>
                      <Skeleton width={36} height={36} rounded="50%" />
                      <div className="flex-col gap-2">
                        <Skeleton width={120} height={13} />
                        <Skeleton width={64} height={10} />
                      </div>
                    </div>
                    <div className="flex-col gap-2">
                      <Skeleton width="92%" height={12} />
                      <Skeleton width="70%" height={12} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : posts.isError ? (
            <div>
              <ErrorState
                message="تعذَّر تحميل المنشورات"
                error={posts.error}
                onRetry={() => posts.refetch()}
              />
            </div>
          ) : !posts.data?.length ? (
            /* R359: the empty feed is the sheet's reserved-but-empty
               region — the hairline placeholder frame (the old
               EmptyCell's copy, kept honest and verbatim). */
            <SheetEmpty
              code="NO-POSTS"
              title="لا منشورات بعد"
              desc="كن أول من يشارك تجربته أو سؤاله."
            />
          ) : (
            posts.data.map((p) => {
              const initials = p.author.avatarInitials ?? `${p.author.firstName?.[0] ?? ''}${p.author.lastName?.[0] ?? ''}`;
              const reacted = hasReacted(p.id);
              /* The optimistic ±1 applies ONLY to this session's clicks —
                 a server-truth reaction is already inside _count.reactions.
                 An un-like reads the click-time snapshot − 1 (the server
                 count still carries the like until the refetch lands). */
              const optimisticAdd = reactedIds.has(p.id) && !unreactedIds.has(p.id);
              const optimisticRemove = !optimisticAdd && unreactedIds.has(p.id);
              const displayed = optimisticAdd
                ? Math.max(p._count.reactions, (reactionBase[p.id] ?? p._count.reactions) + 1)
                : optimisticRemove
                  ? Math.max(0, (reactionBase[p.id] ?? p._count.reactions) - 1)
                  : p._count.reactions;
              return (
                <article className="post" key={p.id}>
                  <div className="post-header">
                    <UserAvatar initials={initials} color={p.author.avatarColor ?? undefined} size={36} />
                    <div className="flex-1">
                      <div className="post-author">{p.author.firstName} {p.author.lastName}</div>
                      <div className="post-time">{timeAgoAr(p.createdAt)}</div>
                    </div>
                  </div>
                  <div className="post-body">{p.body}</div>
                  {p.hashtags && p.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1" style={{ marginTop: 'var(--sp-1-5)' }}>
                      {p.hashtags.map((t) => (
                        // r183-B3 (A6 P3): Arabic hashtags never ride the
                        // numeric-mono costume (same ruling as the library
                        // labels) — the chip keeps the accent-ink colour
                        // only. 5-C5 (A12 P2-5): --accent on white is
                        // 3.8:1 at 11px — r416 re-measure: --accent-ink
                        // (the amber re-key) reads 4.11:1 on paper at
                        // text-xxs, still sub-AA; --w-amber-text is the
                        // AA amber TEXT rung (6.51:1 light / 8.28:1 dark,
                        // same family as A11 P2-2's profile fix).
                        <span key={t} className="text-xxs" style={{ color: 'var(--w-amber-text)' }}>#{t}</span>
                      ))}
                    </div>
                  )}
                  <div className="post-actions">
                    {/* r395: the count rides BESIDE the action, not inside
                        it — a visible label the accessible name doesn't
                        contain is axe label-content-name-mismatch
                        (serious). The pinned names stay exact; the count
                        was never AT-reachable (the aria-label overrides
                        the content), so the flat structure loses nothing
                        and the pair reads as one control (r395-student.css). */}
                    <span className="post-like-pair">
                      <button
                        type="button"
                        className={`post-action${reacted ? ' on' : ''}`}
                        onClick={() =>
                          (reacted ? onUnlike(p.id, p._count.reactions) : onLike(p.id, p._count.reactions))}
                        aria-pressed={reacted}
                        aria-label={reacted ? 'إزالة الإعجاب' : 'أعجبني بهذا المنشور'}
                        disabled={likeInFlight(p.id)}
                      >
                        <Icon icon={Heart} size={16} aria-hidden />
                      </button>
                      <span className={`post-count${burstId === p.id ? ' pop' : ''}`}>
                        {formatNum(displayed)}
                      </span>
                    </span>
                    {/* The old comment button was a dead control (there is no
                        post-comment API) — removed instead of faked. */}
                  </div>
                  {failedLike?.id === p.id && (
                    <div className="post-like-fail" role="alert">
                      <Icon icon={AlertTriangle} size={16} aria-hidden />
                      <span>{failedLike.mode === 'unlike' ? 'تعذّر إلغاء الإعجاب.' : 'تعذّر تسجيل الإعجاب.'}</span>
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() =>
                          (failedLike.mode === 'unlike'
                            ? onUnlike(p.id, p._count.reactions)
                            : onLike(p.id, p._count.reactions))}
                      >
                        إعادة المحاولة
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
          </SheetSection>
        </div>

        {trending.length > 0 && (
          /* R319 (c3-S2): the rail's heading joins the §B2 title-bar
             register — [01] الأكثر تداولاً, the honest measured-tag count
             as the bar's mono meta; the old Card subtitle survives
             verbatim as the under-bar note. The rail keeps its
             start-aligned hug (22-c A5 P2-1). */
          <div style={{ alignSelf: 'start' }}>
            <SheetSection
              title="الأكثر تداولاً"
              aside={(
                <BarCount
                  n={trending.length}
                  srLabel={countAr(trending.length, ['وسم واحد متداولاً', 'وسمان متداولاان', 'وسوم متداولة', 'وسماً متداولاً'])}
                />
              )}
            >
            <p className="r319sp-sec-note">الوسوم الأكثر تكراراً في آخر 20 منشوراً محمَّلاً.</p>
            <ol className="trend-list">
              {trending.map((t, i) => (
                <li className="trend-item" key={t.tag}>
                  <span className="trend-rank" aria-hidden>{i + 1}</span>
                  <span className="trend-tag" title={`#${t.tag}`}>
                    <bdi>#{t.tag}</bdi>
                  </span>
                  <span
                    className="trend-count"
                    title={arUnit(t.count, 'منشور', 'منشوران', 'منشورات')}
                  >
                    <bdi>{t.count}</bdi>
                  </span>
                </li>
              ))}
            </ol>
            </SheetSection>
          </div>
        )}
      </div>
    </PageFrame>
    </div>
  );
}

/* ─── Downloads ────────────────────────────────────────── */
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}
function formatShortDate(iso: string): string {
  return formatDate(iso, { day: 'numeric', month: 'short' });
}

/* r157 (F8, 6A7): فعل التحميل كان رابطاً خاماً واحداً لكل الصفوف —
 * مع بذور example.invalid ذلك رابط ميّت يفتح تبويب خطأ. الحقل
 * الحقيقي الآن يُحسم عبر materialHref (lib/materialHref.ts):
 * مسار ملفات الأبحاث الداخلي → عارض /document داخل التطبيق (يرسل
 * PdfViewer رمز Bearer)، https حقيقي → تبويب خارجي جديد، وكل ما لا
 * يمكن فتحه بصدق → «غير متوفر بعد» بلا أي رابط. */
function MaterialAction({ material }: { material: StudentMaterial }) {
  const target = materialHref({ url: material.url, name: material.name });
  if (target.kind === 'viewer') {
    return (
      <Link to={target.to} className="btn ghost sm">
        <Icon icon={BookOpen} size={16} /> فتح
      </Link>
    );
  }
  if (target.kind === 'external') {
    return (
      <a href={target.href} target="_blank" rel="noreferrer noopener" className="btn ghost sm">
        <Icon icon={Download} size={16} /> تحميل
      </a>
    );
  }
  /* المحجوزات (RFC 2606) والروابط غير الآمنة — الحالة الصادقة:
     نص بلا مرساة؛ مرساة ميّتة أسوأ من لا مرساة. R305 DS: الحالة
     تصنيفٌ، فتصعد على الرقاقة المحايدة المشتركة. */
  return (
    <span className="r305s-chip" role="note">
      <span className="r305s-chip-dot" aria-hidden />
      غير متوفر بعد
    </span>
  );
}

export function DownloadsPage() {
  const words = useTenantWords();
  const q = useStudentMaterials();
  /* R342-08: the header pair's navigate hook (r157 6A7 pins ZERO
   * anchors on this page — the pair navigates by button, never <a>). */
  const navigate = useNavigate();

  /* R359 — the materials register columns: the file + its course, the
   * type + size in mono, the short date, and the honest link state
   * (فتح / تحميل / غير متوفر بعد) in the actions cell. The actions
   * column rides noLabel (aria-hidden th — the axe empty-table-header
   * cure; its visible text stays for sighted readers). */
  const columns: DataSheetColumn<StudentMaterial>[] = [
    {
      key: 'name',
      label: 'الملفّ',
      render: (f) => (
        <span className="sg-cell-stack">
          <span className="sg-cell-title" title={f.name}>{f.name}</span>
        </span>
      ),
    },
    {
      key: 'course',
      label: words.provider ? 'الدورة' : 'المقرّر',
      render: (f) => f.course.name,
    },
    {
      key: 'type',
      label: 'النوع',
      mono: true,
      render: (f) => <bdi>{f.type}</bdi>,
    },
    {
      key: 'size',
      label: 'الحجم',
      numeric: true,
      render: (f) => (f.sizeBytes > 0 ? formatSize(f.sizeBytes) : '—'),
    },
    {
      key: 'date',
      label: 'التاريخ',
      mono: true,
      render: (f) => formatShortDate(f.createdAt),
    },
    {
      key: 'actions',
      label: 'إجراءات',
      /* r171c lineage: the actions header carries real visible text
         that reaches the accessible tree (never a bare aria-label on
         an empty cell); the mobile card keeps the same label. */
      render: (f) => <MaterialAction material={f} />,
    },
  ];

  /* R359 — the band's honest numerals: the files count, the distinct
   * courses they belong to, and the summed size (formatted string,
   * rendered verbatim). */
  const files = q.data ?? [];
  const courseCount = new Set(files.map((f) => f.course.code)).size;
  const totalBytes = files.reduce((n, f) => n + (f.sizeBytes > 0 ? f.sizeBytes : 0), 0);

  return (
    <div className="r319s-page">
    <PageFrame width="default">
      <PatternPageHeader
        eyebrow={words.students}
        title="مركز التحميلات"
        description={words.provider ? 'ملفّات دوراتك كلّها هنا، وحالة كل رابط معلَنة.' : 'ملفّات مقرّراتك كلّها هنا، وحالة كل رابط معلَنة.'}
        /* R342-08 — the header CTA pair (the D11/D8 measured seat;
           the phone band hides the topbar «اسأل AI» ≤920, D6):
           «مقرّراتي الدراسية» is where the files originate,
           «المكتبة الإلكترونية» is the reading shelf — the honest
           siblings of the files family.
           r157 6A7 pins ZERO anchors on this page (the honest
           link-target law) — the pair navigates via useNavigate
           buttons, never <a>. */
        actions={(
          <>
            <button type="button" className="btn accent sm" onClick={() => navigate('/student/courses')}>
              <Icon icon={BookOpen} size={16} />
              {words.provider ? 'دوراتي' : 'مقرّراتي الدراسية'}
            </button>
            <button type="button" className="btn ghost sm" onClick={() => navigate('/student/library')}>
              <Icon icon={Library} size={16} />
              المكتبة الإلكترونية
            </button>
          </>
        )}
      />

      {q.isPending ? (
        /* R359 — the pending mirror: the framed sheet + the DataSheet's
           own skeleton body (the table IS the body). */
        <SheetSection title="ملفّات حديثة" pad="none">
          <DataSheet caption="ملفّات حديثة" columns={columns} rows={[]} loading />
        </SheetSection>
      ) : q.isError ? (
        <SheetSection title="ملفّات حديثة">
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </SheetSection>
      ) : files.length === 0 ? (
        /* R359: the empty shelf is the sheet's reserved-but-empty
           region — the hairline placeholder frame (same honest copy). */
        <SheetSection title="ملفّات حديثة">
          <SheetEmpty
            code="NO-FILES"
            title="لا توجد ملفّات بعد"
            desc={words.provider ? 'ستظهر هنا فور رفع موادّ في أيٍّ من دوراتك المسجَّلة.' : 'ستظهر هنا فور رفع موادّ في أيٍّ من مقرّراتك المسجَّلة.'}
          />
        </SheetSection>
      ) : (
        <>
          {/* R359 — the KPI band: real counts from the loaded shelf. */}
          <KpiBand
            items={[
              {
                label: 'ملفّات متاحة',
                value: files.length,
              },
              {
                label: words.provider ? 'دورات مصدر هذه الملفّات' : 'مقرّرات مصدر هذه الملفّات',
                value: courseCount,
              },
              {
                label: 'الحجم الإجمالي',
                value: totalBytes > 0 ? formatSize(totalBytes) : '—',
              },
            ]}
          />

          {/* R359 — the materials sheet: the honest resolved count rides
              the head rule's aside slot (countAr for assistive tech);
              pad=none (the table IS the body). */}
          <SheetSection
            title="ملفّات حديثة"
            aside={(
              <BarCount
                n={files.length}
                srLabel={countAr(files.length, ['ملفّ واحد', 'ملفّان', 'ملفّات', 'ملفاً'])}
              />
            )}
            pad="none"
          >
            <DataSheet caption="ملفّات حديثة" columns={columns} rows={files} />
          </SheetSection>
        </>
      )}
    </PageFrame>
    </div>
  );
}

/* ─── University Info ──────────────────────────────────── */

/* r183-B3 (A6 P2): the slug of the reference showcase institution —
 * the same contract as the backend's SHOWCASE_INSTITUTION_SLUG
 * (http/routes/colleges.routes.ts) and the seed row (prisma/seed.ts,
 * slug `ulara-demo` — r188 fictional demo tenant). Only this institution renders the curated
 * ZU showcase facts; every other institution gets its own identity
 * and only the facts the platform actually holds for it. */
const SHOWCASE_INSTITUTION_SLUG = 'ulara-demo';

export function UniversityInfoPage() {
  const words = useTenantWords();
  const institution = useAuthStore((s) => s.currentInstitution);
  const facs = useFaculties(useCurrentInstitutionSlug()); // r180: caller-institution scoping
  const faculties = facs.data ?? [];
  /* Phase Ω: the campus split (داخل الحرم / فروع خارجية keyed on the
   * retired invented-campus city) is gone with the invented campuses —
   * the workspace is one virtual space and every faculty rides it
   * equally. The real count is the page's only structural KPI. */
  const facCountNum = faculties.length;
  const isShowcase = !institution || institution.slug === SHOWCASE_INSTITUTION_SLUG;

  const facCount = facs.isPending
    ? '…'
    : facs.isError || faculties.length === 0 ? '—' : formatNum(faculties.length);

  if (!isShowcase) {
    /* ── The institution's OWN page (r183-B3): name/slug facts + the
     * faculties scoped to it. The ZU-specific facts (founding year,
     * campus split, demo profile, strategic plan,
     * contact block) are showcase-curated content and are dropped —
     * never re-attributed to another institution. */
    const inst: InstitutionSummary = institution;
    return (
      <PageFrame width="default">
        <PatternPageHeader
          eyebrow="خدمات المؤسّسة"
          title={inst.name}
          description="مؤسّستك على منصّة أُلارا. تعرض هذه الصفحة الكليّات المسجَّلة في مؤسستك، وهي التي تبنيها من بياناتها."
          /* R342-08 — the header CTA pair rides the masthead (the
             D11/D8 measured seat; the phone band hides the topbar
             «اسأل AI» ≤920, D6): the university-services family's
             honest siblings. The [01] numeral sits on the identity
             section's §B2 bar (the r183 pin owns the h1's exact
             text). */
          actions={(
            <>
              <Link to="/student/map" className="btn primary sm">
                <Icon icon={MapPin} size={16} />
                دليل كليات المؤسّسة
              </Link>
              <Link to="/student/payment" className="btn ghost sm">
                <Icon icon={Wallet} size={16} />
                الشؤون الماليّة
              </Link>
            </>
          )}
        />

        {/* R359 — the KPI band: the institution's one real structural
            count (from its own /faculties payload). Honest-empty while
            pending; the error string verbatim on failure. */}
        <KpiBand
          items={[
            {
              label: 'عدد الكليّات (من بياناتك)',
              value: facCount,
              empty: facs.isPending,
            },
          ]}
        />

      {/* R305 DS: the identity card is the page's ONE deep band — the
          authority surface. Facts ride the band-safe .r305u-fact anatomy
          (the deep FactRow variant) inside the .r305u-facts grid.
          R342-08: the section opener is the §B2 bar — [01] + the h2
          (same heading semantics the r305s-kicker carried, on the
          D7a family grammar). */}
        <SheetSection title="بطاقة تعريف">
          <div className="r305u-facts">
            <FactRow deep label="الاسم الرسميّ" value={inst.name} />
            {inst.nameEn ? (
              <FactRow deep label="الاسم بالإنجليزيّة" value={inst.nameEn} mono />
            ) : null}
            <FactRow deep label="المعرّف على المنصّة" value={inst.slug} mono />
          </div>
        </SheetSection>

        {facs.isError ? (
          /* One honest error surface for the shared query (the
           * showcase branch's own convention). */
          <SheetSection title="كلّيّات المؤسّسة">
            <ErrorState
              message="تعذَّر تحميل قائمة الكليّات"
              error={facs.error}
              onRetry={() => facs.refetch()}
            />
          </SheetSection>
        ) : (
          <SheetSection
            title="كلّيّات المؤسّسة"
            aside={!facs.isPending && faculties.length > 0 ? (
              <span className="sg-label">{countAr(faculties.length, ['كلّيّة واحدة', 'كلّيّتان', 'كليّات', 'كلّيّة'])}</span>
            ) : undefined}
          >
            {facs.isPending ? (
              <div className="flex-col gap-2" aria-busy="true">
                {[0, 1, 2, 3].map((i2) => (
                  <div className="campus-skel-row" key={i2} aria-hidden>
                    <Skeleton width={130} height={13} />
                    <span style={{ flex: 1 }} />
                    <Skeleton width={54} height={13} />
                  </div>
                ))}
              </div>
            ) : faculties.length === 0 ? (
              <EmptyState illustration="empty-list" title="لا توجد كلّيّات بعد" description="لم تُسجَّل كلّيّات في هذه المؤسّسة بعد." />
            ) : (
              <div className="grid-auto-260" style={{ gap: 'var(--sp-2)' }}>
                {faculties.map((f) => (
                  <Link
                    key={f.id}
                    to={`/colleges/${f.id}`}
                    className="faculty-chip-row"
                  >
                    <span className="faculty-chip-emoji" aria-hidden>
                      <EmojiIcon emoji={f.iconEmoji ?? '🏛️'} size={16} />
                    </span>
                    <span className="text-sm" style={{ flex: 1, minWidth: 0 }}>{f.name}</span>
                    {/* R359: the city rides the flat hairline flag —
                        never a tinted Badge fill. */}
                    <span className="sg-flag"><bdi>{f.city}</bdi></span>
                  </Link>
                ))}
              </div>
            )}
          </SheetSection>
        )}
      </PageFrame>
    );
  }

  return (
    <PageFrame width="default">
      {/* Phase Ω: the demonstration tenant — the platform's explicitly
          labeled neutral WORKSPACE (not a university). Every fact below is
          synthetic demo data; the page labels the workspace as بيانات
          تجريبية throughout. */}
      <PatternPageHeader
        eyebrow="خدمات المؤسّسة"
        title="مساحة عمل أُلارا"
        description="مساحة عرض تجريبية · بيانات اصطناعية لا تحاكي أي جامعة." /* r351 A2 (Q3): the ONE disclosure; the eight per-row repeats below shrank to their data word. */
        /* R342-08 — the [01] numeral + eyebrow seat this page on the
           family grammar (map/live's header precedent), and the CTA
           pair rides the masthead (the D11/D8 measured seat; the
           phone band hides the topbar «اسأل AI» ≤920, D6): the
           workspace-services family's honest siblings. */
        actions={(
          <>
            <Link to="/student/map" className="btn primary sm">
              <Icon icon={MapPin} size={16} />
              دليل كليات المؤسّسة
            </Link>
            <Link to="/student/payment" className="btn ghost sm">
              <Icon icon={Wallet} size={16} />
              الشؤون الماليّة
            </Link>
          </>
        )}
      />

      {/* R304 (6-d): حائط بطاقات KPI السابق صار سطر أرقام واحد (StatLine) —
          نفس الصدق: العدّ الحقيقي من الكليّات المحمّلة، وسطر التجريبيّة
          يعلن طابع البيانات. */}
      <KpiBand
        items={[
          {
            label: 'عدد الكليّات',
            value: facCount,
            empty: facs.isPending,
          },
        ]}
      />

      {/* R305 DS: the identity card is the page's ONE deep band — the
          authority surface. Facts ride the band-safe .r305u-fact anatomy
          (the deep FactRow variant) inside the .r305u-facts grid.
          R342-08: the section opener is the §B2 bar — [01] + the h2
          (same heading semantics the r305s-kicker carried, on the
          D7a family grammar).
          r365 audit: [01] leads the DOM — the bracket indices must
          follow reading order (the r351 A2 honesty law), so IDENTITY
          sits before VISION & MISSION's [02]. */}
      <SheetSection title="بطاقة تعريف">
        <div className="r305u-facts">
          <FactRow deep label="الاسم الرسميّ" value="مساحة عمل أُلارا" />
          <FactRow deep label="بريد العرض" value="demo.ulara.ly" mono />
        </div>
      </SheetSection>

      {/* Vision + Mission (the demo tenant's synthetic strategy —
          mirrors static-source.ts strategicPlan.*) */}
      <SheetSection title="الرؤية والرسالة">
        <div className="sg-split">
          <div>
            <span className="sg-label">الرؤية</span>
            <p style={{ fontSize: 'var(--fs-md)', color: 'var(--text)', lineHeight: 'var(--lh-loose)', margin: 0, marginBlockStart: 'var(--sp-2)' }}>
              تعليم عالي منظَّم رقميًا — ببيانات اصطناعية آمنة.
            </p>
          </div>
          <div>
            <span className="sg-label">الرسالة</span>
            <p style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)', lineHeight: 'var(--lh-loose)', margin: 0, marginBlockStart: 'var(--sp-2)' }}>
              {words.provider ? 'سير العمل كاملًا: المتدرّب، المدرّب، والجودة.' : 'سير العمل الأكاديمي كاملًا: الطالب، الأستاذ، والجودة.'}
            </p>
          </div>
        </div>
      </SheetSection>

      {facs.isError ? (
        /* One honest error surface for the shared query — no masked
           “لا توجد بيانات” empty states (audit 0-d P1). */
        <SheetSection title="كليّات مساحة العمل">
          <ErrorState
            message="تعذَّر تحميل قائمة الكليّات"
            error={facs.error}
            onRetry={() => facs.refetch()}
          />
        </SheetSection>
      ) : (
        <>
          <SheetSection
            title="كليّات مساحة العمل"
            aside={!facs.isPending && facCountNum > 0 ? (
              <span className="sg-label">{countAr(facCountNum, ['كلّيّة واحدة', 'كلّيّتان', 'كليّات', 'كلّيّة'])}</span>
            ) : undefined}
          >
            {facs.isPending ? (
              <div className="flex-col gap-2" aria-busy="true">
                {[0, 1, 2, 3].map((i2) => (
                  <div className="campus-skel-row" key={i2} aria-hidden>
                    <Skeleton width={110} height={13} />
                    <span style={{ flex: 1 }} />
                    <Skeleton width={40} height={13} />
                  </div>
                ))}
              </div>
            ) : facCountNum === 0 ? (
              <EmptyState illustration="empty-list" title="لا توجد بيانات" description="لم تُسجَّل كليّات في هذه المؤسّسة بعد. تُبنى الكليّات من بيانات كل مؤسسة بعد انضمامها." />
            ) : (
              <div className="grid-auto-200" style={{ gap: 'var(--sp-2)' }}>
                {faculties.map((f) => (
                  <Link
                    key={f.id}
                    to={`/colleges/${f.id}`}
                    className="faculty-chip-row"
                  >
                    <span className="faculty-chip-emoji" aria-hidden>
                      <EmojiIcon emoji={f.iconEmoji ?? '🏛️'} size={16} />
                    </span>
                    <span className="text-sm" style={{ flex: 1 }}>{f.name}</span>
                  </Link>
                ))}
              </div>
            )}
          </SheetSection>
        </>
      )}

      {/* R359 — the honest ownership statement, framed: [04] PROFILE.
          The memberships registry and the accreditation claim are
          retired (Phase Ω identity purity) — the platform claims NO
          institutional memberships and NO accreditation; both are each
          institution's own affair. The honest line mirrors the demo
          workspace's fact sheet (backend zu-sync static-source.ts —
          one source, never hand-retyped: the r155b lesson). */}
      <SheetSection title="بطاقة تعريف المؤسّسة">
        <div className="r305u-rows">
          <div className="r305u-row">
            <span className="text-sm r305u-row-main">لا عضويّات</span>
            {/* R359: the classification rides the flat hairline flag. */}
            <span className="sg-flag">عيّنة</span>
          </div>
        </div>
        {/* 5-A6 P2-7 — the honest ownership note (student.css .uni-accredit
            as a class): accreditation and memberships belong to each
            institution; أُلارا claims none. */}
        <div className="uni-accredit">
          الاعتماد شأن مؤسستك — لا اعتماد معروض هنا
        </div>
      </SheetSection>

      {/* Strategic plan — r350-B2: the eight synthetic bullets trimmed to
          three representative rows (the demo workspace shows the grammar,
          not an essay; the full set lives in the seed corpus). */}
      <SheetSection caption="STRATEGY 2024–2028" title="الخطّة الاستراتيجيّة">
        <div className="grid-2 r305u-rows">
          {[
            'تقديم برامج تعليميّة وفق معايير الجودة المحليّة والدوليّة',
            'الارتقاء بمستوى البحث العلميّ',
            'تعزيز دور الجامعة في خدمة المجتمع',
          ].map((g) => (
            <div key={g} className="r305u-row">
              <Icon icon={CheckCircle2} size={16} style={{ color: 'var(--success)', flexShrink: 0 }} />
              <span className="text-sm r305u-row-main">{g}</span>
            </div>
          ))}
        </div>
      </SheetSection>

      <SheetSection title="الشهادات والبرامج الأكاديميّة">
        <div className="grid-3" style={{ gap: 'var(--sp-3)', marginBlockEnd: 'var(--sp-4)' }}>
          {[
            { ar: 'الإجازة الجامعيّة', en: 'Bachelor / Licence' },
            { ar: 'الدراسات العليا', en: "Master's" },
            { ar: 'الدراسات الدقيقة', en: 'PhD / Doctorate' },
          ].map((d) => (
            /* Leading icon chip replaces the old 3px borderRight stripe
               (orchestrator ruling #4 — no colored start-edge stripes). */
            <div key={d.en} className="degree-card">
              <span className="degree-card-icon" aria-hidden>
                <Icon icon={GraduationCap} size={16} />
              </span>
              <div>
                <div className="text-sm" style={{ fontWeight: 600 }}>{d.ar}</div>
                <div className="text-xxs text-subtle font-mono"><bdi>{d.en}</bdi></div>
              </div>
            </div>
          ))}
        </div>
      </SheetSection>

      <SheetSection title="معلومات التواصل">
        <div className="grid-2">
          <FactRow label="العنوان" value="بلا عنوان حقيقي" />
          <FactRow label="الهاتف" value="+218 23 762659" mono />
          <FactRow label="هاتف بديل" value="+218 23 762882" mono />
          <FactRow label="البريد العامّ" value="info@demo.ulara.ly" mono />
          <FactRow label="بريد العرض" value="ico@demo.ulara.ly" mono />
          <FactRow label="نطاق العرض" value="demo.ulara.ly" mono />
        </div>
      </SheetSection>
    </PageFrame>
  );
}

function FactRow({ label, value, mono, deep }: { label: string; value: string; mono?: boolean; deep?: boolean }) {
  /* R305 DS deep variant: on the identity band the frozen .fact-tile
     well (light surface-2) would fight the inverted ground — the deep
     anatomy is label-over-value with a hairline base instead. */
  if (deep) {
    return (
      <div className="r305u-fact">
        <span className="r305u-fact-label">{label}</span>
        {mono ? (
          <bdi dir="ltr" className="font-mono r305u-fact-value">{value}</bdi>
        ) : (
          <span className="r305u-fact-value">{value}</span>
        )}
      </div>
    );
  }
  return (
    <div className="fact-tile">
      <span className="text-xxs text-subtle">{label}</span>
      {mono ? (
        /* bidi-isolated LTR run — phone numbers / emails / domains keep
           their order inside Arabic copy (audit 0-d P2, unified pattern) */
        <bdi dir="ltr" className="font-mono text-sm" style={{ color: 'var(--text)' }}>{value}</bdi>
      ) : (
        <span className="text-sm" style={{ color: 'var(--text)' }}>{value}</span>
      )}
    </div>
  );
}

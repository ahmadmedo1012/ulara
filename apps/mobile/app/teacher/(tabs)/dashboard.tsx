/**
 * (tabs)/dashboard — لوحة الأستاذ. Web parity: TeacherDashboardPage.tsx
 * recomposed mobile-first (R334 Phase D):
 *
 *   · stats hierarchy — ONE hero card (CountUp طلابي + the accent
 *     RingProgress للحضور) over quiet StatLines; no 2×2 card grid;
 *   · today's classes as a horizontal strip (phase-badged slots);
 *   · grading queue with the count in its section header («N بانتظار
 *     التصحيح») and one row per pending group;
 *   · quick actions (تصحيح/حضور/بث/بحوث) on PressableScale;
 *   · wire extras parsed structurally (src/features/teacher/wire.ts —
 *     no more `as unknown as Wire*` double casts).
 *  R334 review-panel fixes: staggered entrance, haptics.selection on
 *  the segment filter + quick actions + today slots, an Arabic
 *  accessibilityLabel on the attendance RingProgress, and kit
 *  EmptyState rooms for the true-empty sections.
 */
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import type { MySession } from "@/api/sessions";
import { isCancelled, sessionTimes, sessionsOn, useMySessions, withoutReplaced } from "@/features/sessions/dated";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import ClipboardCheck from "lucide-react-native/icons/clipboard-check";
import FileText from "lucide-react-native/icons/file-text";
import LineChart from "lucide-react-native/icons/chart-line";
import Microscope from "lucide-react-native/icons/microscope";
import Radio from "lucide-react-native/icons/radio";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import { useIsTrainingProvider } from "@/features/institutional/queries";
import { LargeTitleScreen } from "@/components/shell/LargeTitleScreen";
import { teacherApi } from "@/api/teacher";
import { useNow } from "@/hooks/useNow";
import { civilDow, civilOf } from "@/features/student/components";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { humanizeError } from "@/lib/errors";
import { fromNow, latn, pct, tripoliWallTime } from "@/lib/format";
import { usePalette } from "@/design/theme";
import { sp, terminalNativeRadius } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { SectionBar } from "@/components/ui/screen";
import { Badge, Card, Hairline } from "@/components/ui/surfaces";
import { LedgerRow, RowList, StatLine } from "@/components/ui/data";
import { EmptyState, ErrorState, OfflineState, SkeletonList } from "@/components/ui/states";
import { Segmented } from "@/components/ui/fields";
import { CountUp, PressableScale, RingProgress, useStaggerEntrance } from "@/motion";
import { haptics } from "@/haptics";
import { arCount, useTeacherOfferings } from "@/features/teacher/components";
import { parseFeed, parsePendingGroups, parseTrend } from "@/features/teacher/wire";

const NO_OFFERINGS: Awaited<ReturnType<typeof teacherApi.offerings>> = [];

type FeedFilter = "all" | "submissions" | "research" | "attendance";

const FEED_ACTION: Record<string, { label: string; to: string }> = {
  submissions: { label: "تقييم التسليم", to: "/teacher/assignments" },
  research: { label: "مراجعة البحث", to: "/teacher/research-review" },
  attendance: { label: "تسجيل الحضور", to: "/teacher/attendance" },
};

const QUICK_ACTIONS: { key: string; label: string; to: string; icon: React.ComponentType<{ size?: number; color?: string }> }[] = [
  { key: "grades", label: "التصحيح", to: "/teacher/grades", icon: ClipboardCheck },
  { key: "attendance", label: "الحضور", to: "/teacher/attendance", icon: CalendarDays },
  { key: "live", label: "بث مباشر", to: "/teacher/live", icon: Radio },
  { key: "research", label: "البحوث", to: "/teacher/research-review", icon: Microscope },
];

type TodaySlot = {
  offeringId: string;
  key: string;
  courseName: string;
  courseCode: string;
  startTime: string;
  endTime: string;
  room: string | null;
  cancelled?: boolean;
};

/** Today's queue: dated sessions, and the weekly slots they do not replace. */
function todaySlots(offerings: Awaited<ReturnType<typeof teacherApi.offerings>>, sessions: MySession[], now: Date): TodaySlot[] {
  const today = tripoliWallTime(now).date;
  const dow = civilDow(civilOf(now));
  const rows: TodaySlot[] = [];
  for (const o of offerings) {
    for (const slot of o.schedule ?? []) {
      if (slot.dayOfWeek !== dow) continue;
      rows.push({
        offeringId: o.id,
        key: `${o.id}:${slot.id}`,
        courseName: o.course.name,
        courseCode: o.course.code,
        startTime: slot.startTime,
        endTime: slot.endTime,
        room: slot.room ?? null,
      });
    }
  }
  const dated = sessionsOn(sessions, today).map((s) => {
    const { startTime, endTime } = sessionTimes(s);
    return {
      offeringId: s.offeringId,
      key: `session:${s.id}`,
      courseName: s.courseName,
      courseCode: s.courseCode,
      startTime,
      endTime,
      room: s.room ?? s.facilityName,
      cancelled: isCancelled(s),
    };
  });
  return [...withoutReplaced(rows, sessions, today), ...dated].sort((a, b) => a.startTime.localeCompare(b.startTime));
}

function slotPhase(start: string, end: string, currentMinute: number): "done" | "ongoing" | "upcoming" {
  const mins = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  // An end at or before the start is past midnight.
  const until = mins(end) > mins(start) ? mins(end) : 24 * 60;
  if (currentMinute >= until) return "done";
  if (currentMinute >= mins(start)) return "ongoing";
  return "upcoming";
}

let classClock: Intl.DateTimeFormat | undefined;
function minutesInTripoli(now: Date): number {
  try {
    classClock ??= new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Tripoli", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    });
    const parts = classClock.formatToParts(now);
    return Number(parts.find((part) => part.type === "hour")?.value) * 60 +
      Number(parts.find((part) => part.type === "minute")?.value);
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}

export default function TeacherDashboard() {
  const provider = useIsTrainingProvider();
  const p = usePalette();
  const scope = useInstitutionScope();
  const now = useNow();
  const [filter, setFilter] = useState<FeedFilter>("all");
  /* Large text: four tiles in a row break labels mid-word and the hero's
     side-by-side ring squeezes its own label. Restack instead of shrinking. */
  const { fontScale } = useWindowDimensions();
  const twoPerRow = fontScale >= 1.3;
  const heroStacked = fontScale >= 1.5;
  /* Entrance stagger — base 40, step 60 → 7th block lands at 400ms (cap). */
  const entering = useStaggerEntrance({ base: 40 });

  const dash = useQuery({
    queryKey: ["teacher", "dashboard", scope],
    queryFn: () => teacherApi.dashboard(),
  });
  const offs = useTeacherOfferings();
  const dated = useMySessions("TRAINER");

  const d = dash.data;
  const kpi = d?.kpi;

  const trend = useMemo(() => parseTrend(d?.trend), [d]);
  const trendDrawable =
    trend.filter((t) => t.grade !== null).length >= 2 || trend.filter((t) => t.attendance !== null).length >= 2;

  const feed = useMemo(() => parseFeed(d?.feed), [d]);
  const visible = filter === "all" ? feed : feed.filter((f) => f.kind === filter);

  const pendingGroups = useMemo(() => parsePendingGroups(d?.pendingGrading), [d]);
  const pendingTotal = useMemo(
    () => (pendingGroups ? pendingGroups.reduce((sum, g) => sum + g.count, 0) : (typeof d?.pendingGrading === "number" ? d.pendingGrading : 0)),
    [pendingGroups, d],
  );

  const offerings = offs.data ?? NO_OFFERINGS;
  const slots = useMemo(() => todaySlots(offerings, dated.data ?? [], new Date(now)), [now, offerings, dated.data]);
  const currentMinute = minutesInTripoli(new Date(now));

  if (dash.isPending && dash.isPaused) {
    return (
      <LargeTitleScreen title={provider ? "لوحة المدرّب" : "لوحة الأستاذ"} alertsPath="/teacher/alerts">
        <OfflineState />
      </LargeTitleScreen>
    );
  }

  if (dash.isLoading) {
    return (
      <LargeTitleScreen title={provider ? "لوحة المدرّب" : "لوحة الأستاذ"} alertsPath="/teacher/alerts">
        <SkeletonList rows={6} />
      </LargeTitleScreen>
    );
  }
  if (!d) {
    return (
      <LargeTitleScreen title={provider ? "لوحة المدرّب" : "لوحة الأستاذ"} alertsPath="/teacher/alerts">
        <ErrorState message={humanizeError(dash.error)} onRetry={() => dash.refetch()} />
      </LargeTitleScreen>
    );
  }

  const emptySemester =
    kpi && (kpi.studentCount ?? 0) === 0 && kpi.avgGradePct == null && kpi.attendancePct == null;

  return (
    /* r351 N2 — the collapsing large title (the explainer kicker is cut:
     * the screen's own sections explain the day). */
    <LargeTitleScreen title={provider ? "لوحة المدرّب" : "لوحة الأستاذ"} kicker="التدريس" alertsPath="/teacher/alerts">

      {/* إحصاءات الفصل — hierarchy: one hero card, no card grid.
          The attendance RingProgress carries the screen's ONE accent. */}
      {emptySemester ? (
        <Animated.View entering={entering(0)}>
          <Card>
            <EmptyState
              icon={<ClipboardCheck size={22} color={p.textMuted} />}
              title="لا بيانات فصلية بعد"
              message={provider ? "لا متدرّبين مسجّلين لديك حاليًا — عند تسجيل المتدرّبين في دفعاتك ستظهر هنا معدلات الدرجات ونسب الحضور أسبوعًا بعد أسبوع." : "لا طلاب مسجّلين لديك حاليًا — عند تسجيل الطلاب في شُعَبك ستظهر هنا معدلات الدرجات ونسب الحضور أسبوعًا بعد أسبوع."}
            />
          </Card>
        </Animated.View>
      ) : (
        <Animated.View entering={entering(0)}>
          <Card>
          <View testID="teacher-hero" style={{ flexDirection: heroStacked ? "column" : "row", alignItems: heroStacked ? "stretch" : "center", gap: sp[16] }}>
            <View style={heroStacked ? null : { flex: 1 }}>
              <T variant="sm" color="muted">
                {provider ? "المتدرّبون الحاليون" : "طلابي هذا الفصل"}
              </T>
              <CountUp value={kpi?.studentCount ?? 0} />
            </View>
            <RingProgress
              labelInset
              style={heroStacked ? { alignSelf: "center" } : undefined}
              size={84}
              thickness={8}
              progress={kpi?.attendancePct != null ? Math.min(1, Math.max(0, kpi.attendancePct / 100)) : 0}
              /* r424-b: the living arc parity — the student's rings ride a
                 two-stop gradient (r420); the teacher's attendance ring was
                 the last flat seat. Deep→light amber keeps the screen's
                 ONE accent (above) while the stroke gains the same life. */
              color={p.accentStrong}
              gradientTo={p.accent}
              trackColor={p.border}
              accessibilityLabel={
                kpi?.attendancePct != null
                  ? `نسبة الحضور ${pct(kpi.attendancePct)}`
                  : "لا بيانات حضور بعد"
              }
            >
              <T variant="sm" weight="bold">
                {kpi?.attendancePct != null ? pct(kpi.attendancePct) : "—"}
              </T>
              <T variant="xs" color="muted">
                الحضور
              </T>
            </RingProgress>
          </View>
          <View style={{ paddingTop: sp[4] }}>
            <StatLine
              label="متوسط الدرجات"
              value={kpi?.avgGradePct != null ? pct(kpi.avgGradePct) : "—"}
            />
            <StatLine label="بحوث بانتظار المراجعة" value={kpi?.needsReview ?? 0} />
          </View>
        </Card>
      </Animated.View>
      )}

      {/* إجراءات سريعة — one tap into the heavy workflows. */}
      <Animated.View testID="teacher-quick-actions" entering={entering(1)} style={{ flexDirection: "row", flexWrap: twoPerRow ? "wrap" : "nowrap", gap: sp[8] }}>
        {QUICK_ACTIONS.map((a) => {
          const Icon = a.icon;
          return (
            <PressableScale
              key={a.key}
              accessibilityRole="button"
              accessibilityLabel={a.label}
              onPress={() => {
                haptics.selection();
                router.push(a.to as never);
              }}
              style={{
                flexGrow: 1,
                flexShrink: 1,
                flexBasis: twoPerRow ? "40%" : 0,
                minHeight: 72,
                alignItems: "center",
                justifyContent: "center",
                gap: sp[6],
                backgroundColor: p.surface,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: p.border,
                borderRadius: terminalNativeRadius.control,
              }}
            >
              <Icon size={20} color={p.textSecondary} />
              <T variant="sm" weight="medium">
                {a.label}
              </T>
            </PressableScale>
          );
        })}
      </Animated.View>

      {/* طابور التصحيح — count in the header, one row per group. */}
      <Animated.View entering={entering(2)} style={{ gap: sp[8] }}>
        <SectionBar
        index={1}
        title="طابور التصحيح"
        action={
          pendingTotal > 0 ? (
            <Badge
              label={arCount(pendingTotal, [
                "تسليم واحد بانتظار التصحيح",
                "تسليمان بانتظار التصحيح",
                "تسليمات بانتظار التصحيح",
                "تسليماً بانتظار التصحيح",
              ])}
              tone="yellow"
            />
          ) : undefined
        }
      />
      {pendingGroups !== null && pendingGroups.length > 0 ? (
        <RowList>
          {pendingGroups.map((g, i) => (
            <LedgerRow
              key={g.assignmentId !== "" ? g.assignmentId : String(i)}
              last={i === pendingGroups.length - 1}
              onPress={() => router.push("/teacher/assignments" as never)}
              accessibilityLabel={`طابور التصحيح — ${g.title}`}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                <T variant="h4" weight="bold" color="accentInk">
                  {latn(g.count)}
                </T>
                <View style={{ flex: 1 }}>
                  <T variant="body" weight="medium" numberOfLines={2}>
                    {g.title}
                  </T>
                  <T variant="xs" color="muted" numberOfLines={1}>
                    {g.courseName}
                    {g.oldestSubmittedAt ? ` · أقدم تسليم ${fromNow(g.oldestSubmittedAt)}` : ""}
                  </T>
                </View>
                <Badge label="بانتظارك" tone="yellow" />
              </View>
            </LedgerRow>
          ))}
        </RowList>
      ) : pendingGroups === null && pendingTotal > 0 ? (
        /* count-only wire: pending work exists but the payload carries no
           group detail — render the honest count, never a fake list. */
        <Card>
          <T variant="body" color="muted">
            {arCount(pendingTotal, [
              "تسليم واحد بانتظار درجتك",
              "تسليمان بانتظار درجتك",
              "تسليمات بانتظار درجتك",
              "تسليماً بانتظار درجتك",
            ])}
          </T>
        </Card>
      ) : (
        <EmptyState
          room="exam-hall"
          title="كل التسليمات مُقيَّمة"
          message=""
          actionLabel="فتح التكاليف"
          onAction={() => router.push("/teacher/assignments" as never)}
        />
      )}
      </Animated.View>

      {/* طابور اليوم — horizontal strip of today's slots. */}
      <Animated.View entering={entering(3)} style={{ gap: sp[8] }}>
        <SectionBar index={2} title="طابور اليوم" />
        {dated.isError && !dated.data ? (
          <ErrorState message="تعذّر تحميل المواعيد المحددة." onRetry={() => void dated.refetch()} compact />
        ) : null}
        {offs.isLoading || (dated.isLoading && slots.length === 0) ? (
          <SkeletonList rows={2} rowHeight={48} />
        ) : offs.isError ? (
          <ErrorState message={humanizeError(offs.error)} onRetry={() => offs.refetch()} compact />
        ) : slots.length === 0 ? (
          <EmptyState
            room="lecture-hall"
            title="لا محاضرات اليوم"
            actionLabel="الجدول الأسبوعيّ"
            onAction={() => router.push("/teacher/schedule" as never)}
          />
        ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: sp[8], paddingBottom: sp[4] }}
        >
          {slots.map((s) => {
            const phase = slotPhase(s.startTime, s.endTime, currentMinute);
            return (
              <PressableScale
                key={s.key}
                accessibilityRole="button"
                accessibilityLabel={`محاضرة ${s.courseName} ${s.startTime} — ${s.endTime}${s.cancelled ? "، ملغاة" : ""}`}
                onPress={() => {
                  haptics.selection();
                  router.push("/teacher/schedule" as never);
                }}
                style={{
                  width: 200,
                  gap: sp[6],
                  padding: sp[12],
                  backgroundColor: p.surface,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: phase === "ongoing" && !s.cancelled ? p.rule : p.border,
                  borderRadius: terminalNativeRadius.control,
                  opacity: phase === "done" || s.cancelled ? 0.55 : 1,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <T variant="sm" weight="bold" style={s.cancelled ? { textDecorationLine: "line-through" } : undefined}>
                    {s.startTime} — {s.endTime}
                  </T>
                  <Badge
                    label={s.cancelled ? "ملغاة" : phase === "ongoing" ? "جارٍ الآن" : phase === "done" ? "انتهت" : "قادمة"}
                    tone={s.cancelled ? "rose" : phase === "ongoing" ? "rose" : phase === "done" ? "grey" : "sky"}
                  />
                </View>
                <T variant="body" weight="medium" numberOfLines={2}>
                  {s.courseName}
                </T>
                <T variant="xs" color="muted" numberOfLines={1}>
                  {s.room ? `${s.room} · ` : ""}
                  {s.courseCode}
                </T>
              </PressableScale>
            );
          })}
        </ScrollView>
      )}
      </Animated.View>

      {/* Trend — SVG-free View bars, honestly floored at ≥2 points. */}
      <Animated.View entering={entering(4)} style={{ gap: sp[8] }}>
        <SectionBar index={3} title="اتجاه الأداء والحضور" />
        <Card>
        {!trendDrawable ? (
          <EmptyState
            icon={<LineChart size={22} color={p.textMuted} />}
            title="لا بيانات كافية بعد"
          />
        ) : (
          <View style={{ gap: sp[10], paddingTop: sp[8] }}>
            {trend.map((t) => (
              <View key={t.week} style={{ gap: sp[4] }}>
                <T variant="xs" color="muted">
                  {t.week}
                </T>
                <TrendBar label="متوسط الأداء" value={t.grade} color={p.accentStrong} />
                <TrendBar label="الحضور" value={t.attendance} color={p.gold} />
              </View>
            ))}
          </View>
        )}
        </Card>
      </Animated.View>

      {/* Feed — filter + rows. */}
      <Animated.View entering={entering(5)} style={{ gap: sp[8] }}>
        <SectionBar
        index={4}
        title="تيار المتابعة"
        action={
          <Badge
            label={
              visible.length === 0
                ? "لا عناصر تحتاج متابعة"
                : arCount(visible.length, ["عنصر يحتاج متابعة", "عنصران يحتاجان متابعة", "عناصر تحتاج متابعة", "عنصراً يحتاج متابعة"])
            }
            tone={visible.length === 0 ? "mint" : "yellow"}
          />
        }
      />
      <Segmented
        options={[
          { id: "all", label: "الكل" },
          { id: "submissions", label: "تسليمات" },
          { id: "research", label: "بحوث" },
          { id: "attendance", label: "حضور" },
        ]}
        selectedId={filter}
        onSelect={(id) => {
          haptics.selection();
          setFilter(id as FeedFilter);
        }}
      />
      {visible.length === 0 ? (
        <EmptyState
          room="building"
          title="لا متطلبات الآن — أحسنت!"
          message=""
        />
      ) : (
        <RowList>
          {visible.map((f, i) => {
            const action = FEED_ACTION[f.kind];
            const Icon = f.kind === "research" ? Microscope : f.kind === "attendance" ? TriangleAlert : FileText;
            const author = f.author ?? "النظام";
            return (
              <LedgerRow
                key={String(i)}
                last={i === visible.length - 1}
                onPress={action ? () => router.push(action.to as never) : undefined}
                accessibilityLabel={f.title ?? f.text ?? "عنصر متابعة"}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                  <Icon size={18} color={p.textMuted} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: sp[6] }}>
                      <View style={{ flex: 1 }}>
                        <T variant="body" weight="medium" numberOfLines={2}>
                          {f.title ?? f.text ?? "—"}
                        </T>
                      </View>
                      {f.late ? <Badge label="متأخر" tone="yellow" /> : null}
                    </View>
                    <T variant="xs" color="muted" numberOfLines={1}>
                      {author} · {fromNow(f.when)}
                    </T>
                  </View>
                  {action ? <Badge label={action.label} tone="sky" /> : null}
                </View>
              </LedgerRow>
            );
          })}
        </RowList>
      )}
      </Animated.View>

      {/* مقرّراتي — one tap into each offering's roster. */}
      <Animated.View entering={entering(6)} style={{ gap: sp[8] }}>
        <SectionBar index={5} title={provider ? "دوراتي" : "مقرّراتي"} />
        {offerings.length === 0 ? (
          offs.isError ? (
            <ErrorState message={humanizeError(offs.error)} onRetry={() => offs.refetch()} />
          ) : (
            <EmptyState
              room="library"
              title={provider ? "لم تُسند إليك دورات بعد" : "لم تُسند إليك مقرّرات بعد"}
              message=""
            />
          )
        ) : (
        <RowList>
          {offerings.map((o, i) => (
            <LedgerRow
              key={o.id}
              last={i === offerings.length - 1}
              onPress={() => router.push(`/teacher/students/${o.id}` as never)}
              accessibilityLabel={(provider ? `متدرّبو ${o.course.name}` : `طلاب ${o.course.name}`)}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                <ClipboardCheck size={18} color={p.textMuted} />
                <View style={{ flex: 1 }}>
                  <T variant="body" weight="medium" numberOfLines={2}>
                    {o.course.name}
                  </T>
                  <T variant="xs" color="muted">
                    {o.course.code} · {o.term}
                    {o.studentsCount !== undefined ? ` · ${arCount(o.studentsCount, (provider ? ["متدرّب واحد", "متدرّبان", "متدرّبين", "متدرّباً"] : ["طالب واحد", "طالبان", "طلاب", "طالباً"]))}` : ""}
                  </T>
                </View>
              </View>
            </LedgerRow>
          ))}
        </RowList>
      )}
      <Hairline />
      </Animated.View>
    </LargeTitleScreen>
  );
}

/** One horizontal View bar (SVG-free trend line, latn value labels). */
function TrendBar({ label, value, color }: { label: string; value: number | null; color: string }) {
  const p = usePalette();
  const { fontScale } = useWindowDimensions();
  const bar = (
    <View style={{ flex: 1, height: 8, backgroundColor: p.border, overflow: "hidden" }}>
      <View
        style={{
          height: 8,
          width: value === null ? 0 : `${Math.min(100, Math.max(0, value))}%`,
          backgroundColor: color,
        }}
      />
    </View>
  );
  const valueText = (
    <T variant="xs" color="muted">
      {value === null ? "—" : pct(value)}
    </T>
  );
  /* r383 big text: the label's fixed 92dp column forces «متوسط الأداء»
     into a 3-line sliver at 200% and starves the bar. Stack: full-width
     label, then the bar + value line. Below 1.5 the row is byte-identical. */
  if (fontScale >= 1.5) {
    return (
      <View style={{ gap: 2 }}>
        <T variant="xs" color="muted">
          {label}
        </T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
          {bar}
          {valueText}
        </View>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
      <View style={{ width: 92 }}>
        <T variant="xs" color="muted">
          {label}
        </T>
      </View>
      {bar}
      {valueText}
    </View>
  );
}

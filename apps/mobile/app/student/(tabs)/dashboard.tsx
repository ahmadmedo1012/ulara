/**
 * /student/(tabs)/dashboard — لوحة الطالب، R334 R2 mobile-recomposed
 * (R341 M7 web-language parity: the hero keeps the screen's single
 * orange moment at hairline weight, the [nn] section bars carry
 * their honest counts as quiet mono meta — the web BarCount seat):
 * ONE hero «الخطوة التالية» card (the screen's single orange moment —
 * next lecture / assignment / exam / class with one clear action), a
 * numeral-hierarchy stats band (CountUp + RingProgress from @/motion),
 * quick actions (PressableScale), a horizontal today-schedule chip
 * strip, the gaps ledger (shared borders — no repeated accent chips),
 * then ONE merged near-agenda ledger. Entrance staggered via
 * useStaggerEntrance; skeletons mirror the real geometry; failures run
 * through humanizeError. Fires the idempotent POST
 * /me/onboarding/complete once per app run (web parity, errors ignored).
 */
import { useEffect, useRef } from "react";
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated from "react-native-reanimated";
import { router } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import CalendarClock from "lucide-react-native/icons/calendar-clock";
import ClipboardCheck from "lucide-react-native/icons/clipboard-check";
import ClipboardList from "lucide-react-native/icons/clipboard-list";
import Library from "lucide-react-native/icons/library";
import { useIsTrainingProvider } from "@/features/institutional/queries";
import { studentApi } from "@/api/student";
import { useSession } from "@/auth/session";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { usePalette } from "@/design/theme";
import { radius, sp } from "@/design/tokens";
import { SectionBar } from "@/components/ui/screen";
import { BidiText, T } from "@/components/ui/text";
import { LedgerRow, RowList } from "@/components/ui/data";
import { Badge, Card } from "@/components/ui/surfaces";
import { Button } from "@/components/ui/pressables";
import { EmptyState, ErrorState, OfflineState } from "@/components/ui/states";
import { CountUp, PressableScale, RingProgress, Skeleton, SkeletonText, useStaggerEntrance } from "@/motion";
import { haptics } from "@/haptics";
import { dateTime, dueLabel, greeting, latn, pct, useNumerals } from "@/lib/format";
import { humanizeError } from "@/lib/errors";
import { LargeTitleScreen } from "@/components/shell/LargeTitleScreen";
import { useNow } from "@/hooks/useNow";
import { isCancelled } from "@/features/sessions/dated";
import { SectionNote, countAr } from "@/features/student/more";
import { GapList, classWhenLabel, nextStep } from "@/features/student/components";

/** Module-scoped: the idempotent onboarding POST fires once per app run. */
let onboardingFired = false;

/** Quick actions — the four doors students open most (PressableScale tiles). */
const QUICK_ACTIONS: { icon: typeof CalendarClock; label: string; href: string; a11y: string }[] = [
  { icon: CalendarClock, label: "الجدول", href: "/student/schedule", a11y: "افتح الجدول الأسبوعي" },
  { icon: ClipboardList, label: "التكاليف", href: "/student/assignments", a11y: "افتح التكاليف" },
  { icon: ClipboardCheck, label: "الاختبارات", href: "/student/online-exams", a11y: "افتح الاختبارات الإلكترونية" },
  { icon: Library, label: "المكتبة", href: "/student/library", a11y: "افتح المكتبة" },
];

export default function StudentDashboard() {
  const provider = useIsTrainingProvider();
  const now = useNow();
  const scope = useInstitutionScope();
  const user = useSession((s) => s.user);
  const p = usePalette();
  const { fontScale } = useWindowDimensions();
  /* r383 — quick-tile reflow: at ≥1.25× the single Arabic labels outgrow a
     4-up tile (~74dp) and the row becomes a 2×2 grid so every whole word keeps
     its own line (no mid-word break, no hyphenation, no shrinking). */
  const largeTiles = fontScale >= 1.25;
  /* r383 big text: at ≥150% other seats (heading, stat trio stacking) adapt
     layout rather than shrinking. */
  const bigText = fontScale >= 1.5;
  const { formatNumber: fmt, numerals } = useNumerals();

  const dash = useQuery({
    queryKey: ["me", "dashboard", scope],
    queryFn: () => studentApi.dashboard(),
  });
  const resume = useQuery({
    queryKey: ["me", "resume", scope],
    queryFn: () => studentApi.resume(),
  });
  const gaps = useQuery({
    queryKey: ["me", "gaps", scope],
    queryFn: () => studentApi.gaps(),
  });

  const onboarding = useMutation({
    mutationFn: () => studentApi.onboardingComplete(),
  });
  const firedRef = useRef(false);
  useEffect(() => {
    if (firedRef.current || onboardingFired || !user) return;
    if (user.onboardingCompletedAt) return;
    onboardingFired = true;
    firedRef.current = true;
    onboarding.mutate(undefined, { onError: () => undefined });
  }, [user, onboarding]);

  // A paused first fetch is neither an empty response nor a fetch error.
  const dashboardWaitingForNetwork = dash.isPending && dash.isPaused;
  const gapsWaitingForNetwork = gaps.isPending && gaps.isPaused;
  const offlineDetail = dashboardWaitingForNetwork && gapsWaitingForNetwork
    ? "لا توجد بيانات محفوظة لأرقامك وأجندتك والفجوات ذات الأولوية."
    : dashboardWaitingForNetwork
      ? "لا توجد بيانات محفوظة لأرقامك وأجندتك."
      : gapsWaitingForNetwork
        ? "لا توجد بيانات محفوظة للفجوات ذات الأولوية."
        : null;

  const offlineTitle = "أنت غير متصل بالإنترنت";
  const offlineMessage = offlineDetail ? `${offlineDetail} ستُحمّل عند عودة الاتصال.` : null;

  const d = dash.data;
  const kpi = d?.kpi;
  // An incomplete agenda is unavailable, not empty.
  const agendaData = d?.agenda;
  const agenda = agendaData &&
    Array.isArray(agendaData.classes) && Array.isArray(agendaData.assignments) &&
    Array.isArray(agendaData.exams) && Array.isArray(agendaData.live)
    ? agendaData
    : undefined;

  /* The hero's single next step — resume lecture → soonest assignment →
     next exam window → today's first class (pure derivation, unit-pinned). */
  const step = dash.isLoading || resume.isLoading ? null : nextStep(d, resume.data ?? null, now);

  /* Today (then tomorrow) classes — the horizontal chip strip. The
     unsliced count is the honest meta; the strip shows the first 8. */
  const todayTomorrow = (agenda?.classes ?? [])
    .filter((c) => c.when === "today" || c.when === "tomorrow");
  // Called-off classes stay in the strip, labelled, but are not classes to count.
  const heldCount = todayTomorrow.filter((c) => !isCancelled(c)).length;
  const stripClasses = todayTomorrow.slice(0, 8);
  /* The near-agenda's honest actable total (what the [04] meta prints). */
  const agendaTotal = agenda
    ? agenda.assignments.length + agenda.exams.length + agenda.live.length
    : 0;

  const refreshing =
    (dash.isFetching && !dash.isLoading) || resume.isFetching || gaps.isFetching;
  const onRefresh = () => {
    void dash.refetch();
    void resume.refetch();
    void gaps.refetch();
  };

  /* Entrance stagger — base 40, step 60 → 7th block lands at 400ms (cap). */
  // RN-web's entering wrappers can paint out of flow after the first query
  // resolves. Keep this screen in normal flow on web; native keeps its stagger.
  const stagger = useStaggerEntrance({ base: 40 });
  const entering = Platform.OS === "web" ? () => undefined : stagger;

  return (
    /* r351 N2 — the collapsing large title: the greeting (+ first name) is
     * the screen's ONE heading, the institution rides as the mono kicker
     * (the «موقعك الحالي:» explainer is cut), and the bar seat crossfades
     * to the stable «الرئيسية» when the greeting scrolls away. */
    <LargeTitleScreen
      title={`${greeting()}${user ? `، ${user.firstName}` : ""}`}
      kicker={user?.currentInstitution?.name}
      barTitle="الرئيسية"
      alertsPath="/student/alerts"
      refreshing={refreshing}
      onRefresh={onRefresh}
      /* r396: the tablet cap is the shell's now (LargeTitleScreen applies
         `contentColumn`), so this screen no longer carries its own number. */
    >

        {offlineMessage ? (
          <View
            accessible
            accessibilityRole="alert"
            accessibilityLabel={`${offlineTitle}. ${offlineMessage}`}
            accessibilityLiveRegion="polite"
          >
            {/* This visual copy has no actions. Keep dashboard controls ungrouped. */}
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
              <OfflineState title={offlineTitle} message={offlineMessage} />
            </View>
          </View>
        ) : null}

        {/* «الخطوة التالية» — the ONE orange-accented element */}
        <Animated.View entering={entering(1)}>
          {dash.isLoading || resume.isLoading ? (
            <Card style={{ gap: sp[10] }}>
              <Skeleton width={96} height={14} />
              <SkeletonText lines={2} />
              <Skeleton width="45%" height={36} />
            </Card>
          ) : step ? (
            <Card
              accessibilityLabel={step.a11y}
              onPress={() => router.push(step.href as never)}
              style={{ gap: sp[10], borderWidth: StyleSheet.hairlineWidth, borderColor: p.accent }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                <T variant="sm" weight="bold" color="accentInk">
                  الخطوة التالية
                </T>
                <Badge
                  label={
                    step.kind === "lecture"
                      ? "محاضرة"
                      : step.kind === "assignment"
                        ? "تكليف"
                        : step.kind === "exam"
                          ? "اختبار"
                          : "حصة"
                  }
                  tone="grey"
                />
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: sp[12] }}>
                <View style={{ flex: 1, gap: 2 }}>
                  {/* r383 big text: two lines before truncation — the grown
                      ring (88 at 200%) leaves less width, and one ellipsized
                      line of a lecture title is not readable content. */}
                  <T variant="bodyLg" weight="bold" numberOfLines={bigText ? 2 : 1}>
                    {step.title}
                  </T>
                  {/* BidiText — agenda sublines mix times/rooms/Latin
                      course vocabulary; boundary Latin runs must stay put
                      (review-2 P0-1 · T-50). */}
                  <BidiText variant="sm" color="secondary" numberOfLines={bigText ? 2 : 1}>
                    {step.subline}
                  </BidiText>
                </View>
                {step.kind === "lecture" && (step.progressPct ?? 0) > 0 ? (
                  /* r383 — r382 residual upgrade: the percent rides UNDER the
                     ring as a caption, never inside it. Inside a 44 ring the
                     label can only fit a 200% font by autosize-shrinking
                     (measured micro in r382 — “the solution is never
                     shrinking”). The caption keeps the full token size at every
                     scale (xs 11sp → 22sp rendered at 2x), carries no
                     adjustsFontSizeToFit, and stays a real screen-reader-
                     readable Text. */
                  <View style={{ alignItems: "center", gap: sp[4] }}>
                    <RingProgress
                      size={44}
                      thickness={4}
                      color={p.primary}
                      gradientTo={p.royal}
                      progress={(step.progressPct ?? 0) / 100}
                      accessibilityLabel={`تقدّم المحاضرة ${pct(step.progressPct)}`}
                    />
                    <T variant="xs" weight="bold" numberOfLines={1} align="center" testID="hero-ring-caption">
                      {fmt(pct(step.progressPct))}
                    </T>
                  </View>
                ) : null}
              </View>
              <Button
                label={step.actionLabel}
                kind="accent"
                small
                onPress={() => router.push(step.href as never)}
              />
            </Card>
          ) : null}
        </Animated.View>

        {/* Stats band — numeral hierarchy: ring + CountUp trio */}
        <Animated.View entering={entering(2)}>
          <SectionBar index={1} title={provider ? "أرقامك" : "أرقامك هذا الفصل"} />
          {dash.isLoading ? (
            <Card style={bigText ? { alignItems: "center", gap: sp[12] } : { flexDirection: "row", alignItems: "center", gap: sp[12] }}>
              <Skeleton width={64} height={64} radius={32} />
              <View style={{ flex: 1, gap: sp[8] }}>
                <SkeletonText lines={3} />
              </View>
            </Card>
          ) : dash.isError ? (
            <ErrorState
              message={humanizeError(dash.error)}
              onRetry={() => dash.refetch()}
              onReport={() => router.push("/report" as never)}
              compact
            />
          ) : !d || !kpi ? null : (
            /* r383 big text: the attendance ring grows to 128dp at 200%,
               which would squeeze the CountUp trio to ~40dp cells — stack
               instead: ring centered on its own line, trio row full width
               below (the trio's own flexBasis 30% + flexWrap unchanged).
               r383 — percent rides UNDER the ring as a caption (never
               inside: 200% can only fit by shrinking). */
            <Card style={bigText ? { alignItems: "center", gap: sp[12] } : { flexDirection: "row", alignItems: "center", gap: sp[12] }}>
              <View style={{ alignItems: "center", gap: sp[4] }}>
                <RingProgress
                  size={64}
                  thickness={5}
                  color={p.primary}
                  gradientTo={p.royal}
                  progress={(kpi.attendancePct ?? 0) / 100}
                  accessibilityLabel={
                    kpi.attendancePct === null
                      ? "لا بيانات حضور بعد"
                      : `نسبة الحضور ${pct(kpi.attendancePct)}`
                  }
                />
                <T variant="sm" weight="bold" numberOfLines={1} align="center" testID="stats-ring-caption">
                  {kpi.attendancePct === null ? "—" : fmt(pct(kpi.attendancePct))}
                </T>
              </View>
              <View
                style={{
                  flex: 1,
                  flexDirection: "row",
                  flexWrap: "wrap",
                  rowGap: sp[8],
                  gap: sp[8],
                }}
              >
                {(
                  [
                    { label: provider ? "دورات" : "مقررات", value: kpi.courseCount, a11y: `${fmt(kpi.courseCount)} ${provider ? "دورات" : "مقررات"}` },
                    {
                      label: "تكليفات معلّقة",
                      value: kpi.pendingAssignmentsCount,
                      a11y: `${fmt(kpi.pendingAssignmentsCount)} تكليفات معلّقة`,
                    },
                    { label: "نقاط الخبرة", value: kpi.totalXp, a11y: `${fmt(kpi.totalXp)} نقطة خبرة` },
                  ] as const
                ).map((s) => (
                  <View key={s.label} style={{ flexGrow: 1, flexShrink: 1, flexBasis: "30%", gap: 2, alignItems: "center" }}>
                    <CountUp
                      value={s.value}
                      numerals={numerals}
                      accessibilityLabel={s.a11y}
                      style={{ fontSize: 20, fontWeight: "700" }}
                    />
                    <T variant="xs" color="muted" align="center" numberOfLines={2}>
                      {s.label}
                    </T>
                  </View>
                ))}
              </View>
            </Card>
          )}
          {kpi && kpi.rank != null && kpi.cohortSize != null && kpi.cohortSize > 1 ? (
            <T variant="sm" color="muted">
              {`المركز ${fmt(kpi.rank)} من ${fmt(kpi.cohortSize)} ${provider ? "بين المتدرّبين" : "على دفعتك"}`}
            </T>
          ) : null}
        </Animated.View>

        {/* Quick actions — PressableScale tiles. At normal text size: 4-up row
            (unchanged). At large font scale (≥1.25×) the single Arabic words
            outgrow a 4-up tile (~74dp) and RN would snap-break them mid-word —
            no hyphenation shim exists (and none is added). The row reflows to
            a 2×2 grid instead: each tile ~47% basis ⇒ >150dp per tile at
            360dp widths, so every whole word keeps its own line. Plain 1×
            phones never see the second row. */}
        <Animated.View
          entering={entering(3)}
          style={{
            flexDirection: "row",
            flexWrap: largeTiles ? "wrap" : "nowrap",
            gap: sp[8],
          }}
        >
          {QUICK_ACTIONS.map((a) => (
            <PressableScale
              key={a.href}
              accessibilityRole="button"
              accessibilityLabel={a.a11y}
              onPress={() => {
                haptics.selection();
                router.push(a.href as never);
              }}
              style={{
                ...(largeTiles ? { flexBasis: "47%" as const, flexGrow: 1 } : { flex: 1 }),
                minHeight: 84,
                alignItems: "center",
                justifyContent: "center",
                gap: sp[8],
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: p.border,
                backgroundColor: p.surface,
                borderRadius: radius.lg, // world card shape — the tiles match the cards
                borderCurve: "continuous",
                paddingHorizontal: sp[4],
                paddingVertical: sp[10],
              }}
            >
              {/* stage2-product: the icon sits in the amber-soft well —
                  a bare ink glyph floated on the tile with no seat;
                  accentInk is the AA text-safe rung of the same hue. */}
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radius.md,
                  backgroundColor: p.accentSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <a.icon size={20} color={p.accentInk} />
              </View>
              <T variant="sm" weight="bold" numberOfLines={2} align="center">
                {a.label}
              </T>
            </PressableScale>
          ))}
        </Animated.View>

        {/* حصص اليوم/غدًا — the horizontal chip strip */}
        {dash.isLoading ? (
          <Animated.View entering={entering(4)} style={{ gap: sp[8] }}>
            <SectionBar index={2} title="حصص اليوم وغدًا" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: sp[8] }}>
              <Skeleton width={180} height={64} />
              <Skeleton width={180} height={64} />
              <Skeleton width={140} height={64} />
            </ScrollView>
          </Animated.View>
        ) : stripClasses.length > 0 ? (
          <Animated.View entering={entering(4)} style={{ gap: sp[8] }}>
            <SectionBar
              index={2}
              title="حصص اليوم وغدًا"
              action={<BarCount n={heldCount} a11y={countAr(heldCount, ["حصة واحدة", "حصتان", "حصص", "حصة"])} />}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: sp[8] }}
              accessibilityLabel="شريط حصص اليوم وغدًا"
            >
              {stripClasses.map((c) => (
                <PressableScale
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityLabel={`حصة ${c.courseName} ${classWhenLabel(c.when)} ${c.startTime}${isCancelled(c) ? "، ملغاة" : ""}`}
                  onPress={() => {
                    haptics.selection();
                    router.push(`/student/courses/${c.offeringId}` as never);
                  }}
                  style={{
                    minWidth: 150,
                    maxWidth: 220,
                    minHeight: 64,
                    justifyContent: "center",
                    gap: 2,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: p.border,
                    backgroundColor: p.surface,
                    /* stage2-product: the world card radius — the chips
                       were the only squared cards on the screen. */
                    borderRadius: radius.lg,
                    borderCurve: "continuous",
                    padding: sp[10],
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: sp[6] }}>
                    {/* One-accent discipline: the hero owns the screen's orange —
                        «اليوم» stays bold ink, not a second accent moment. */}
                    <T variant="xs" weight={c.when === "today" ? "bold" : undefined} color={c.when === "today" ? "text" : "muted"}>
                      {classWhenLabel(c.when)}
                    </T>
                    <T variant="xs" color="muted" style={isCancelled(c) ? { textDecorationLine: "line-through" } : undefined}>
                      {`${c.startTime}–${c.endTime}`}
                    </T>
                    {isCancelled(c) ? <Badge label="ملغاة" tone="rose" /> : null}
                  </View>
                  <T variant="sm" weight="bold" numberOfLines={1}>
                    {c.courseName}
                  </T>
                  {c.room ? (
                    <T variant="xs" color="muted" numberOfLines={1}>
                      {`قاعة ${c.room}`}
                    </T>
                  ) : null}
                </PressableScale>
              ))}
            </ScrollView>
          </Animated.View>
        ) : null}

        {/* «الفجوات ذات الأولوية» — one shared-border ledger */}
        <Animated.View entering={entering(5)} style={{ gap: sp[8] }}>
          <SectionBar
            index={3}
            title="الفجوات ذات الأولوية"
            action={
              <Button
                label="المصفوفة الكاملة"
                kind="ghost"
                small
                onPress={() => router.push("/student/matrix" as never)}
              />
            }
          />
          {gapsWaitingForNetwork ? null : gaps.isLoading ? (
            <Card style={{ gap: sp[10] }}>
              <SkeletonText lines={2} />
              <Skeleton width="60%" height={4} />
              <SkeletonText lines={2} />
              <Skeleton width="40%" height={4} />
            </Card>
          ) : gaps.isError ? (
            <ErrorState
              message={humanizeError(gaps.error)}
              onRetry={() => gaps.refetch()}
              onReport={() => router.push("/report" as never)}
              compact
            />
          ) : (
            <GapList gaps={Array.isArray(gaps.data) ? gaps.data : []} max={3} fallbackToMatrix />
          )}
        </Animated.View>

        {/* أجندتك القريبة — ONE merged ledger (تكليفات + اختبارات + مباشر) */}
        <Animated.View entering={entering(6)} style={{ gap: sp[8] }}>
          <SectionBar
            index={4}
            title="أجندتك القريبة"
            action={
              !dash.isLoading && !dash.isError && agenda && agendaTotal > 0 ? (
                <BarCount
                  n={agendaTotal}
                  a11y={countAr(agendaTotal, ["التزام قريب واحد", "التزامان قريبان", "التزامات قريبة", "التزاماً قريباً"])}
                />
              ) : undefined
            }
          />
          {dashboardWaitingForNetwork ? null : dash.isLoading ? (
            <Card style={{ gap: sp[8] }}>
              <SkeletonText lines={2} />
              <SkeletonText lines={2} />
              <SkeletonText lines={2} />
            </Card>
          ) : dash.isError || !agenda ? (
            <ErrorState
              message={dash.isError ? humanizeError(dash.error) : "تعذّر عرض الأجندة كاملة. حاول مرة أخرى."}
              onRetry={() => dash.refetch()}
              onReport={() => router.push("/report" as never)}
              compact
            />
          ) : agenda.assignments.length === 0 && agenda.exams.length === 0 && agenda.live.length === 0 ? (
            <SectionNote>لا تكليفات ولا اختبارات في النافذة القريبة — استرح أو راجع محاضراتك.</SectionNote>
          ) : (
            <RowList>
              {agenda.assignments.slice(0, 3).map((a, i, arr) => {
                const due = dueLabel(a.dueAt);
                return (
                  <LedgerRow
                    key={a.id}
                    last={
                      i === arr.length - 1 &&
                      agenda.exams.length === 0 &&
                      agenda.live.length === 0
                    }
                    accessibilityLabel={`تكليف: ${a.title}`}
                    onPress={() => router.push("/student/assignments" as never)}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                      <T variant="body" weight="bold" style={{ flex: 1 }} numberOfLines={2}>
                        {a.courseCode ? `${a.title} (${a.courseCode})` : a.title}
                      </T>
                      <Badge label={due.text} tone={due.overdue ? "rose" : "yellow"} />
                    </View>
                    <T variant="sm" color="muted">
                      {`تسليم ${due.text}`}
                    </T>
                  </LedgerRow>
                );
              })}
              {agenda.exams.slice(0, 3).map((e, i, arr) => {
                const opensFuture = e.openAt ? new Date(e.openAt).getTime() > now : false;
                const phase = opensFuture
                  ? `يفتح باب الاختبار ${dateTime(e.openAt)}`
                  : e.closeAt
                    ? `آخر موعد للتسليم ${dateTime(e.closeAt)}`
                    : "نافذة الاختبار مفتوحة";
                return (
                  <LedgerRow
                    key={e.id}
                    last={i === arr.length - 1 && agenda.live.length === 0}
                    accessibilityLabel={`اختبار: ${e.title}`}
                    onPress={() => router.push("/student/online-exams" as never)}
                  >
                    <T variant="body" weight="bold" numberOfLines={2}>
                      {e.title}
                    </T>
                    <T variant="sm" color="muted">
                      {phase}
                    </T>
                  </LedgerRow>
                );
              })}
              {agenda.live.slice(0, 2).map((l, i, arr) => (
                <LedgerRow
                  key={l.id}
                  last={i === arr.length - 1}
                  accessibilityLabel={`بث مباشر: ${l.title}`}
                  onPress={() => router.push("/student/live" as never)}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                    <T variant="body" weight="bold" style={{ flex: 1 }} numberOfLines={2}>
                      {l.title}
                    </T>
                    <Badge label="LIVE" tone="yellow" mono />
                  </View>
                  <T variant="sm" color="muted">
                    {dateTime(l.scheduledAt)}
                  </T>
                </LedgerRow>
              ))}
            </RowList>
          )}
        </Animated.View>

        {d && kpi && kpi.courseCount === 0 && agenda && agenda.classes.length === 0 ? (
          <EmptyState
            room="lecture-hall"
            title={provider ? "لوحتك تنتظر أول دورة" : "لوحتك تنتظر أول مقرر"}
            message={provider ? "لم تُسجَّل في دورات بعد — بمجرد اعتماد تسجيلك من الجهة المنظِّمة سترى جدولك وواجباتك هنا." : "لم تُسجَّل في مقررات بعد — بمجرد اعتماد تسجيلك من شؤون الطلاب سترى جدولك وواجباتك هنا."}
          />
        ) : null}

        {d && agenda && agenda.classes.some((c) => !isCancelled(c)) ? (
          <T variant="xs" color="faint">
            {countAr(agenda.classes.filter((c) => !isCancelled(c)).length, ["حصة واحدة في الأجندة", "حصتان في الأجندة", "حصص في الأجندة", "حصة في الأجندة"])}
          </T>
        ) : null}
    </LargeTitleScreen>
  );
}

/** R341 M7 — the section bar's quiet mono meta (web BarCount grammar):
 *  the honest row count as padded Latin digits in the faint mono voice —
 *  data riding the [nn] bar, never a second accent moment. */
function BarCount({ n, a11y }: { n: number; a11y: string }) {
  return (
    <T variant="monoSm" color="faint" accessibilityLabel={a11y}>
      {latn(n).padStart(2, "0")}
    </T>
  );
}

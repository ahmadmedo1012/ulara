import { View } from "react-native";
import Animated from "react-native-reanimated";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import Eye from "lucide-react-native/icons/eye";
import Landmark from "lucide-react-native/icons/landmark";
import { LargeTitleScreen } from "@/components/shell/LargeTitleScreen";
import { SectionBar } from "@/components/ui";
import { T } from "@/components/ui/text";
import { Badge } from "@/components/ui/surfaces";
import { RowList, LedgerRow, StatLine } from "@/components/ui/data";
import { Skeleton, SkeletonList, EmptyState, ErrorState } from "@/components/ui/states";
import { qualityApi } from "@/api/quality";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { useStaggerEntrance } from "@/motion";
import { haptics } from "@/haptics";
import { humanizeError } from "@/lib/errors";
import { num } from "@/lib/format";
import {
  HonestLedger,
  MetricHero,
  MetricTile,
  PAPER_STATUS_LABEL,
  PAPER_STATUS_TONE,
  countAr,
  numOf,
} from "@/features/governance/components";

const ATTENDANCE_KEY_LABEL: Record<string, string> = {
  PRESENT: "سجلّات حضور",
  LATE: "سجلّات تأخر",
  ABSENT: "سجلّات غياب",
  EXCUSED: "سجلّات استئذان",
};

/** (tabs) Quality dashboard — «لوحة الجودة» (web QualityDashboardPage parity, honest rendering).
 *  Hierarchy: ONE hero (active students) + attendance ring + supporting tiles.
 *  R334 review-panel fixes: typed wire payload (no Record<string,unknown>
 *  casts), staggered entrance, per-row a11y labels, and kit EmptyState
 *  rooms for the true-empty attendance/papers sections. */
export default function QualityDashboard() {
  const p = usePalette();
  const scope = useInstitutionScope();
  /* Entrance stagger — base 40, step 60 → 6th block lands at 340ms (cap 400). */
  const entering = useStaggerEntrance({ base: 40, step: 60 });
  const overview = useQuery({
    queryKey: ["quality", "overview", scope],
    queryFn: () => qualityApi.overview(),
  });

  /* A4-08 (002-app-world-class): PTR on the role home — the pull refetches
     the quality overview; the spinner tracks isFetching (not first load). */
  const refreshing = overview.isFetching && !overview.isLoading;
  const onRefresh = () => void overview.refetch();

  /* Typed wire (src/api/quality.ts QualityOverview) — every rendered value
     still coerces through numOf and every key routes through the Arabic
     label maps below; nothing raw reaches the UI. */
  const data = overview.data;
  const users = data?.users ?? {};
  const attendance = data?.attendance ?? {};
  const papers = data?.papers ?? {};
  const knownKeys = ["users", "attendance", "papers", "courses", "offerings", "lectures"];
  const rest = data
    ? Object.fromEntries(Object.entries(data).filter(([k]) => !knownKeys.includes(k)))
    : {};

  // attendance ring: presence share of all recorded roll-call entries
  const att = {
    present: numOf(attendance.PRESENT) ?? 0,
    late: numOf(attendance.LATE) ?? 0,
    absent: numOf(attendance.ABSENT) ?? 0,
    excused: numOf(attendance.EXCUSED) ?? 0,
  };
  const attTotal = att.present + att.late + att.absent + att.excused;
  const presentRate = attTotal > 0 ? (att.present + att.late) / attTotal : null;
  const hasAnyData =
    Object.keys(users).length + Object.keys(attendance).length + Object.keys(papers).length > 0;

  return (
    /* r351 N2 — the collapsing large title: the «قراءة فقط» honesty rides
     * as the mono kicker (was a Badge beside the heading); the explainer
     * subtitle is cut. */
    <LargeTitleScreen
      title="لوحة الجودة"
      titleTestID="home-quality"
      kicker="قراءة فقط"
      alertsPath="/quality/alerts"
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      <View style={{ gap: sp[16] }}>

        {overview.isLoading ? (
          <Animated.View entering={entering(1)} style={{ gap: sp[8] }}>
            <Skeleton h={132} />
            <View style={{ flexDirection: "row", gap: sp[8] }}>
              <Skeleton h={72} />
              <Skeleton h={72} />
            </View>
            <SkeletonList rows={2} rowHeight={48} />
          </Animated.View>
        ) : overview.isError ? (
          <Animated.View entering={entering(1)}>
            <ErrorState
              message={humanizeError(overview.error)}
              onRetry={() => overview.refetch()}
            />
          </Animated.View>
        ) : !data ? null : !hasAnyData ? (
          <Animated.View entering={entering(1)}>
            <EmptyState
              title="لا توجد مؤشرات بعد"
              message="ستظهر مؤشرات الجودة هنا فور توفّر بيانات أكاديمية في المؤسّسة."
              actionLabel="تحديث"
              onAction={() => overview.refetch()}
            />
          </Animated.View>
        ) : (
          <>
            <Animated.View entering={entering(1)} style={{ gap: sp[8] }}>
              <MetricHero
                label="الطلاب النشطون"
                value={numOf(users.STUDENT)}
                hint="وفق آخر قراءة من قطاع الجودة"
                progress={presentRate}
              />
              <View style={{ flexDirection: "row", gap: sp[8] }}>
                <MetricTile label="هيئة التدريس" value={numOf(users.TEACHER)} />
                <MetricTile label="المقرّرات" value={numOf(data.courses)} />
              </View>
              <View style={{ flexDirection: "row", gap: sp[8] }}>
                <MetricTile label="الشُّعب" value={numOf(data.offerings)} />
                <MetricTile label="المحاضرات" value={numOf(data.lectures)} />
              </View>
            </Animated.View>

            {/* r353 — the Institutional Operating Workspace door (web
                QUALITY_NAV parity: Landmark — the compliance oversight
                seat for the QUALITY role). The 13 statutory sections
                live under /institution; quality reads them member-level
                with internal-QA writes gated per capability. */}
            <Animated.View entering={entering(2)}>
              <LedgerRow
                onPress={() => {
                  haptics.selection();
                  router.push("/institution" as never);
                }}
                accessibilityLabel="مساحة العمل المؤسسية"
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: sp[10] }}>
                  <Landmark size={18} color={p.textMuted} />
                  <View style={{ flex: 1 }}>
                    <T variant="body" weight="bold">مساحة العمل المؤسسية</T>
                    <T variant="xs" color="muted">التقييم الذاتي والاعتماد والتراخيص والتفتيش</T>
                  </View>
                </View>
              </LedgerRow>
            </Animated.View>

            <Animated.View entering={entering(2)}>
              <SectionBar index={2} title="سجلّات الحضور" />
              {Object.keys(attendance).length === 0 ? (
                <EmptyState
                  room="lecture-hall"
                  title="لا سجلّات حضور بعد"
                  message="ستظهر سجلّات الحضور هنا فور رصد أول حصة في أي شعبة."
                />
              ) : (
                <RowList>
                  <LedgerRow last>
                    {Object.entries(attendance).map(([key, value]) => (
                      <StatLine
                        key={key}
                        label={ATTENDANCE_KEY_LABEL[key] ?? "سجلّات أخرى"}
                        value={num(numOf(value))}
                        hint={key in ATTENDANCE_KEY_LABEL ? undefined : "فئة حضور غير مصنَّفة"}
                      />
                    ))}
                    {presentRate !== null ? (
                      <StatLine
                        label="نسبة الحضور الفعلية"
                        value={`${num(Math.round(presentRate * 100))}%`}
                        hint={countAr(attTotal, ["سجل واحد", "سجلان", "سجلات", "سجلاً"])}
                        tone="accent"
                      />
                    ) : null}
                  </LedgerRow>
                </RowList>
              )}
            </Animated.View>

            <Animated.View entering={entering(3)}>
              <SectionBar index={3} title="البحوث" />
              {Object.keys(papers).length === 0 ? (
                <EmptyState
                  room="library"
                  title="لا بحوث بعد"
                  message="ستظهر البحوث هنا فور رفع أول بحث إلى المنصّة."
                />
              ) : (
                <RowList>
                  <LedgerRow last>
                    {Object.entries(papers).map(([key, value]) => (
                      <View
                        key={key}
                        style={{ paddingVertical: sp[6] }}
                        accessibilityLabel={`${
                          PAPER_STATUS_LABEL[key] ?? "حالة أخرى"
                        }: ${num(numOf(value))}`}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                          <Badge
                            label={PAPER_STATUS_LABEL[key] ?? "حالة أخرى"}
                            tone={PAPER_STATUS_TONE[key] ?? "grey"}
                          />
                          <T variant="bodyLg" weight="bold">
                            {num(numOf(value))}
                          </T>
                        </View>
                      </View>
                    ))}
                  </LedgerRow>
                </RowList>
              )}
            </Animated.View>

            {Object.keys(rest).length > 0 ? (
              <Animated.View entering={entering(4)}>
                <SectionBar index={4} title="بيانات إضافية" />
                <RowList>
                  <LedgerRow last>
                    <HonestLedger value={rest} />
                  </LedgerRow>
                </RowList>
              </Animated.View>
            ) : null}

            <Animated.View
              entering={entering(5)}
              style={{ flexDirection: "row", alignItems: "center", gap: sp[6] }}
            >
              <Eye size={12} color={p.textFaint} />
              <T variant="xs" color="faint">
                قطاع ضمان الجودة — وصول قراءة فقط · قراءة لحظية للمؤشرات.
              </T>
            </Animated.View>
          </>
        )}
      </View>
    </LargeTitleScreen>
  );
}

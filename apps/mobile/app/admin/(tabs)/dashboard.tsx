import { View } from "react-native";
import Animated from "react-native-reanimated";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import BookOpen from "lucide-react-native/icons/book-open";
import FileText from "lucide-react-native/icons/file-text";
import Inbox from "lucide-react-native/icons/inbox";
import Landmark from "lucide-react-native/icons/landmark";
import FileCheck from "lucide-react-native/icons/file-check";
import ClipboardList from "lucide-react-native/icons/clipboard-list";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import { LargeTitleScreen } from "@/components/shell/LargeTitleScreen";
import { SectionBar } from "@/components/ui";
import { T } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { LedgerRow, makeRow, usePagedList } from "@/components/ui/data";
import { SimulatedBadge } from "@/components/ui/surfaces";
import { Skeleton, ErrorState, EmptyState } from "@/components/ui/states";
import { useStaggerEntrance } from "@/motion";
import { haptics } from "@/haptics";
import { adminApi } from "@/api/admin";
import { useSession, ROLE_LABELS } from "@/auth/session";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { useInstitutionKind } from "@/features/institutional/queries";
import { usePalette } from "@/design/theme";
import { humanizeError } from "@/lib/errors";
import { latn, fromNow } from "@/lib/format";
import {
  MetricHero,
  MetricTile,
  PaperStatusChip,
  countAr,
  type PaperRow,
} from "@/features/governance/components";

/** (tabs) Admin dashboard — «لوحة إدارة المؤسسة» (web AdminDashboardPage parity;
 *  r352 §D7: the ADMIN access category, not the المسجل العام job title).
 *  Metric hierarchy: ONE hero (students) + supporting tiles — not a flat grid.
 *  R334 review-panel fixes: staggered entrance, haptics.selection on the
 *  menu rows, and stats failures render ErrorState (never EmptyState).
 *  R341 iOS nested-scroll fix: the «سجلّ البحوث» peek is a STATIC bounded
 *  render (see PAPERS_PEEK) — no fixed-height DataList nested in the
 *  screen ScrollView (the inner list trapped the gesture on iOS). */

/** Bounded peek rendered STATICALLY under the «سجلّ البحوث» bar (r341).
 *  The old shape mounted a fixed-height DataList inside `<Screen scroll>`
 *  with `nestedScrollEnabled` — a gesture chain that only exists on
 *  Android; on iOS the inner list TRAPPED the scroll inside its 400px box
 *  (the owner's "awkward scrolling on iPhone" report). Five rows + the
 *  honest «… وK أخرى» count (meta.total) + the reports-tab affordance
 *  replace the nested virtualization; the outer ScrollView owns the
 *  gesture end-to-end. */
const PAPERS_PEEK = 5;

export default function AdminDashboard() {
  const p = usePalette();
  /* Entrance stagger — base 40, step 60 → 5th block lands at 280ms (cap 400). */
  const entering = useStaggerEntrance({ base: 40 });
  const scope = useInstitutionScope();
  const user = useSession((s) => s.user);
  const stats = useQuery({
    queryKey: ["admin", "stats", scope],
    queryFn: () => adminApi.stats(),
  });
  const papers = usePagedList<PaperRow>({
    queryKey: ["admin", "papers", 10, scope],
    fetchPage: (page) =>
      adminApi.papers(page, 10).then((res) => ({ data: res.data as PaperRow[], meta: res.meta })),
    limit: 10,
  });

  const s = stats.data;
  // A provider has trainees, trainers and runs; no faculties and no research register.
  const kind = useInstitutionKind();
  const provider = kind === "provider";
  const university = kind === "university";

  return (
    /* r351 N2 — the collapsing large title (the explainer subtitle is cut;
     * its two honest words ride as the mono kicker). */
    <LargeTitleScreen
      title={`لوحة ${ROLE_LABELS[user?.role ?? "ADMIN"] ?? "إدارة المؤسسة"}`}
      kicker="إحصاءات حيّة"
      alertsPath="/admin/alerts"
    >
      <View style={{ gap: 16 }}>
        {stats.isLoading || kind === undefined ? (
          /* skeleton with real geometry: hero slab + 2×2 tiles */
          <Animated.View entering={entering(1)} style={{ gap: 8 }}>
            <Skeleton h={132} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Skeleton h={72} />
              <Skeleton h={72} />
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Skeleton h={72} />
              <Skeleton h={72} />
            </View>
          </Animated.View>
        ) : stats.isError ? (
          /* Honesty: a failed stats fetch is an ERROR, not an empty —
             ErrorState + retry (review T5: never masquerade as EmptyState). */
          <Animated.View entering={entering(1)}>
            <ErrorState
              message={humanizeError(stats.error)}
              onRetry={() => stats.refetch()}
            />
          </Animated.View>
        ) : s ? (
          <Animated.View entering={entering(1)} style={{ gap: 8 }}>
            <MetricHero label={provider ? "المتدرّبون" : "الطلاب المسجَّلون"} value={s.totalStudents ?? null} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <MetricTile label={provider ? "المدرّبون" : "الأساتذة"} value={s.totalTeachers ?? null} />
              <MetricTile label={provider ? "الدورات" : "المقرّرات"} value={s.totalCourses ?? null} />
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <MetricTile label={provider ? "الدفعات" : "الشُّعب"} value={s.totalOfferings ?? null} />
              {provider ? null : (<MetricTile label="الكلّيات والأقسام" value={s.totalFaculties == null && s.totalDepartments == null ? null : (s.totalFaculties ?? 0) + (s.totalDepartments ?? 0)} />)}
            </View>
          </Animated.View>
        ) : null}

        {!university ? null : (
        <Animated.View entering={entering(2)}>
          <SectionBar
            index={1}
            title="سجلّ البحوث"
            action={<SimulatedBadge note="نسبة الاقتباس" />}
          />
          {papers.isLoading ? (
            /* skeleton with the peek-list's geometry (2 rows of 64) */
            <View style={{ gap: 8, paddingTop: 8 }}>
              <Skeleton h={64} />
              <Skeleton h={64} />
            </View>
          ) : papers.isError ? (
            <ErrorState
              message={humanizeError(papers.query.error)}
              onRetry={() => papers.refetch()}
            />
          ) : papers.items.length === 0 ? (
            <EmptyState title="لا توجد بحوث بعد" message="ستظهر البحوث هنا فور رفع أول بحث إلى المنصة." />
          ) : (
            /* r341: static peek (first 5, SAME row component) — no inner
               FlashList, no nested scroller. NOTE: mobile has NO full
               papers-log surface (the reports tab carries the trend, and
               its own footer says the full log is web-only), so the rest
               is an honest COUNT, not a "view all" link. */
            <View style={{ paddingBottom: 8 }}>
              {papers.items.slice(0, PAPERS_PEEK).map((paper) => (
                <PaperRowView key={paper.id} item={paper} />
              ))}
              {papers.total > PAPERS_PEEK ? (
                <T variant="xs" color="faint" style={{ paddingTop: 8 }}>
                  {`… و${countAr(papers.total - PAPERS_PEEK, [
                    "بحث آخر",
                    "بحثان آخران",
                    "بحوث أخرى",
                    "بحثاً آخر",
                  ])}`}
                </T>
              ) : null}
            </View>
          )}
          {papers.items.length > PAPERS_PEEK ? (
            <View style={{ alignItems: "flex-start", paddingTop: 8 }}>
              <Button label="تقرير البحوث الكامل" kind="ghost" small onPress={() => router.push("/admin/reports" as never)} />
            </View>
          ) : null}
        </Animated.View>
        )}

        <Animated.View entering={entering(3)}>
          <SectionBar index={university ? 2 : 1} title="صفحات إدارة المؤسسة" />
          <View style={{ gap: 8 }}>
            {/* r342 t13 — the «المزامنة مع البيانات الرسمية» quick-action row
                (GET /admin/sync console) left with the zu-sync retirement:
                the backend routes are gone, so the row was removed with its
                screen (app/admin/sync.tsx, deleted). */}
            {(
              [
                /* r353 — the Institutional Operating Workspace door (web
                   ADMIN_NAV parity: the first item after the dashboard).
                   The 13 statutory sections live under /institution. */
                [Landmark, "مساحة العمل المؤسسية", "الهيكل والكوادر والمجالس والبرامج والجودة", "/institution"],
                ...(provider
                  ? ([
                      [BookOpen, "الدورات والدفعات", "الدورات ودفعاتها وجلساتها وشهاداتها", "/admin/courses"],
                      [ClipboardList, "الدفعات والحضور", "كل الدفعات ونسب حضورها", "/admin/run-report"],
                      [FileCheck, "التراخيص", "تراخيص الجهة وتحقّق ULARA منها", "/institution/licenses"],
                    ] as const)
                  : university
                    ? ([[BookOpen, "إدارة المقرّرات", "المقرّرات والشُّعب مع البحث والإضافة", "/admin/courses"]] as const)
                    : []),
                [ShieldCheck, "التحوّل الرقميّ", "مؤشّرات تبنّي المنصّة الرقميّة", "/admin/digital"],
                [Inbox, "دعوات التسجيل", provider ? "أكواد الانضمام للمتدرّبين والمدرّبين" : university ? "أكواد الانضمام للطلاب والأساتذة" : "أكواد الانضمام", "/admin/invites"],
                [FileText, "صندوق التغذية الراجعة", "تقارير المستخدمين وسياقها الكامل", "/admin/feedback"],
              ] as const
            ).map(([Icon, title, sub, href], i, arr) => (
              <LedgerRow
                key={href}
                onPress={() => {
                  haptics.selection();
                  router.push(href as never);
                }}
                accessibilityLabel={title}
                last={i === arr.length - 1}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Icon size={18} color={p.textMuted} />
                  <View style={{ flex: 1 }}>
                    <T variant="body" weight="bold">
                      {title}
                    </T>
                    <T variant="xs" color="muted">
                      {sub}
                    </T>
                  </View>
                </View>
              </LedgerRow>
            ))}
          </View>
        </Animated.View>

      </View>
    </LargeTitleScreen>
  );
}

/* ─── papers row (module scope, memo-stable for DataList) ─── */

const PaperRowView = makeRow<PaperRow>(({ item }) => (
  <LedgerRow accessibilityLabel={`بحث ${item.title}`}>
    <T variant="body" weight="bold" numberOfLines={1}>
      {item.title}
    </T>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
      <PaperStatusChip status={item.status} />
      <T variant="xs" color="muted">
        {item.student ? `${item.student.firstName ?? ""} ${item.student.lastName ?? ""}`.trim() : "—"}
      </T>
      <T variant="xs" color="faint">
        · {fromNow(item.uploadedAt)}
      </T>
    </View>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <T variant="xs" color="muted">
        الاقتباس (محاكاة):
      </T>
      <T variant="bodyLg" weight="bold">
        {item.plagiarismPct != null ? `${latn(Math.round(item.plagiarismPct))}%` : "—"}
      </T>
    </View>
  </LedgerRow>
));

import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import Building2 from "lucide-react-native/icons/building-complex";
import { collegesApi } from "@/api/catalog";
import { ApiError } from "@/api/client";
import { useSession } from "@/auth/session";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { latn } from "@/lib/format";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { Screen } from "@/components/ui/screen";
import { T } from "@/components/ui/text";
import { Card } from "@/components/ui/surfaces";
import { StatLine, RowList, LedgerRow } from "@/components/ui/data";
import { EmptyState, ErrorState, SkeletonList } from "@/components/ui/states";
import { StackHeader } from "@/components/shell/AppTopBar";
import { apiMessage } from "@/features/common/components";

/** Known stat keys → Arabic labels (honest: unmapped keys render raw). */
const STAT_LABELS: Record<string, string> = {
  studentCount: "إجمالي الطلاب",
  teacherCount: "هيئة التدريس",
  departmentCount: "عدد الأقسام",
  courseCount: "عدد المقرّرات",
  programsCount: "عدد البرامج",
  facultyCount: "عدد الكلّيّات",
  memberCount: "الأعضاء",
  labCount: "المعامل",
};

/**
 * /colleges/[id] — one college's honest profile: name, city, stats
 * (StatLines from the stats object), faculties, programs. Present fields
 * render; absent ones never fake a row. Web twin: CollegeDetailPage
 * (guest public-zeros ruling applied: a guest never sees a wall of zeros —
 * zero stats drop and one honest founding line appears instead).
 */
export default function CollegeDetail() {
  const p = usePalette();
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === "string" && params.id.trim() === params.id && params.id ? params.id : null;
  const scope = useInstitutionScope();
  const user = useSession((s) => s.user);
  const isGuest = !user;

  const q = useQuery({
    queryKey: ["colleges", "detail", id, scope],
    enabled: id !== null,
    queryFn: async () => {
      if (id === null) throw new Error("Missing college ID");
      const data = await collegesApi.detail(encodeURIComponent(id));
      if (!data || data.id !== id || typeof data.name !== "string" || !data.name.trim()
        || (data.city != null && typeof data.city !== "string") || !isDepartments(data.departments)) {
        throw new Error("Invalid college detail response");
      }
      return { ...data, departments: data.departments, city: data.city?.trim() || null, nameEn: data.nameEn };
    },
    staleTime: 60_000,
  });

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/colleges");
  };
  const notFound = q.error instanceof ApiError && q.error.status === 404;
  if (!id || q.isPending || q.isError) {
    return (
      <Screen scroll>
        <StackHeader title="كلّيّة" kicker="مساحة عمل أُلارا التجريبية" onBack={goBack} />
        {!id || notFound ? (
          <EmptyState
            title={id ? "الكلّيّة غير متاحة" : "رابط الكلّيّة غير مكتمل"}
            message={id ? "لم نجد الكلّيّة المطلوبة في الدليل." : "اختر كلّيّة من الدليل لعرض بياناتها."}
            actionLabel="عرض دليل الكلّيّات"
            onAction={() => router.replace("/colleges")}
          />
        ) : q.isError ? (
          <ErrorState message={apiMessage(q.error, "تعذّر تحميل بيانات الكلّيّة.")} onRetry={() => q.refetch()} />
        ) : q.fetchStatus === "paused" ? (
          <EmptyState title="أنت غير متصل بالإنترنت" message="تُحمَّل بيانات الكلّيّة عند عودة الاتصال." />
        ) : (
          <SkeletonList rows={5} />
        )}
      </Screen>
    );
  }

  const c = q.data;
  const stats = c.stats && typeof c.stats === "object" && !Array.isArray(c.stats) ? c.stats : {};
  const statEntries = Object.entries(stats).filter(
    ([, v]) => typeof v === "number" && Number.isFinite(v) && (isGuest ? v > 0 : true),
  );
  const departments = c.departments;
  const programs = normalizePrograms(c.programs);

  return (
    <Screen scroll>
      <StackHeader title={c.name} kicker={c.city ?? "مساحة عمل أُلارا التجريبية"} onBack={goBack} />

      {/* Identity band — the honest eyebrow (web parity). */}
      <View style={{ gap: sp[4], paddingBottom: sp[8] }}>
        <T variant="h3" weight="bold">
          {c.name}
        </T>
        {typeof c.nameEn === "string" && c.nameEn ? (
          <T variant="sm" color="muted">
            {c.nameEn}
          </T>
        ) : null}
        <T variant="xs" color="faint">
          {`مساحة عمل أُلارا التجريبية${c.city ? ` · ${c.city}` : ""} · بيانات تجريبية`}
        </T>
      </View>

      {statEntries.length > 0 ? (
        <Card style={{ paddingVertical: sp[4] }}>
          {statEntries.map(([k, v]) => (
            <StatLine
              key={k}
              label={STAT_LABELS[k] ?? k}
              value={v as number}
            />
          ))}
        </Card>
      ) : (
        isGuest ? (
          <T variant="sm" color="muted">
            كلّيّة حديثة التأسيس — تُحدَّث بياناتها مع بدء التسجيل.
          </T>
        ) : null
      )}

      <T variant="h4" weight="bold">الأقسام</T>
      {departments.length > 0 ? (
        <RowList>
          {departments.map((department, i) => (
            <LedgerRow
              key={department.id}
              last={i === departments.length - 1}
              accessibilityLabel={department.name}
            >
              <T variant="body" weight="medium">{department.name}</T>
            </LedgerRow>
          ))}
        </RowList>
      ) : (
        <T variant="sm" color="muted">لا توجد أقسام مدرجة لهذه الكلّيّة.</T>
      )}

      {/* Programs */}
      {programs.length > 0 ? (
        <>
          <T variant="h4" weight="bold">
            البرامج
          </T>
          <RowList>
            {programs.map((prog, i) => (
              <LedgerRow
                key={`${prog.name}-${i}`}
                last={i === programs.length - 1}
                accessibilityLabel={prog.name}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: sp[10] }}>
                  <Building2 size={18} color={p.textMuted} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="body" weight="medium">
                      {prog.name}
                    </T>
                    {prog.sub ? (
                      <T variant="sm" color="muted">
                        {prog.sub}
                      </T>
                    ) : null}
                  </View>
                </View>
              </LedgerRow>
            ))}
          </RowList>
        </>
      ) : null}

    </Screen>
  );
}

type Department = { id: string; name: string };

function isDepartments(raw: unknown): raw is Department[] {
  return Array.isArray(raw) && raw.every((row: Department | null) =>
    row !== null && typeof row?.id === "string" && !!row.id.trim() &&
    typeof row.name === "string" && !!row.name.trim(),
  );
}

/** Honest normalization of the programs array (unknown[] → presentable rows). */
function normalizePrograms(raw: unknown[] | null | undefined): { name: string; sub: string | null }[] {
  if (!Array.isArray(raw)) return [];
  const rows: { name: string; sub: string | null }[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const o = item as Record<string, unknown>;
    const name = typeof o.name === "string" && o.name
      ? o.name
      : typeof o.title === "string" && o.title
        ? o.title
        : null;
    if (!name) continue;
    const subParts: string[] = [];
    for (const key of ["degree", "level", "city", "credits"]) {
      const v = o[key];
      if (typeof v === "string" && v) subParts.push(v);
      else if (typeof v === "number" && key === "credits") subParts.push(`${latn(v)} ساعة`);
    }
    rows.push({ name, sub: subParts.length > 0 ? subParts.join(" · ") : null });
  }
  return rows;
}

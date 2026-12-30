/** /admin/run-report — a training provider's runs across its courses, with attendance. */
import { View } from "react-native";
import { router } from "expo-router";
import { adminApi, type RunReportRow } from "@/api/admin";
import { StackHeader } from "@/components/shell/AppTopBar";
import { Screen } from "@/components/ui/screen";
import { DataList, LedgerRow, makeRow, usePagedList } from "@/components/ui/data";
import { T } from "@/components/ui/text";
import { RUN_STATUS_LABEL } from "@/features/governance/run-editor";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { fullDate, latn } from "@/lib/format";
import { sp } from "@/design/tokens";

const Row = makeRow<RunReportRow>(({ item }) => {
  const a = item.attendance;
  const dates = [item.startsAt, item.endsAt].filter(Boolean).map((d) => fullDate(d)).join(" – ");
  return (
    <LedgerRow
      accessibilityLabel={`دفعة ${item.term} من ${item.course.name}`}
      onPress={() => router.push({ pathname: "/admin/runs", params: { courseId: item.course.id, name: item.course.name } })}
    >
      <T variant="body" weight="bold">{`${item.course.name} · ${item.term}`}</T>
      <T variant="xs" color="muted">
        {[item.runStatus ? RUN_STATUS_LABEL[item.runStatus] : null, dates, item.teacher].filter(Boolean).join(" · ")}
      </T>
      <T variant="xs" color="muted">
        {`المتدرّبون ${latn(item.enrolled)} من ${latn(item.capacity)} · الجلسات ${latn(item.sessions)} · رُصد منها ${latn(item.rollsTaken)}`}
      </T>
      <T variant="sm">
        {a.ratePct === null
          ? "لا توجد نسبة حضور بعد"
          : `حضور الجلسات المجدولة ${latn(a.ratePct)}% · غياب ${latn(a.absent)} · تأخّر ${latn(a.late)} · بلا رصد ${latn(a.unmarked)}`}
      </T>
    </LedgerRow>
  );
});

export default function RunReport() {
  const scope = useInstitutionScope();
  const runs = usePagedList<RunReportRow>({
    queryKey: ["admin", "run-report", scope],
    fetchPage: (page) => adminApi.runReport(page),
    limit: 20,
  });
  return (
    <Screen scroll={false} padded={false}>
      <StackHeader title="الدفعات والحضور" kicker="كل الدورات" />
      <View style={{ paddingHorizontal: sp[16], paddingTop: sp[8] }}>
        <T variant="xs" color="faint">
          النسبة للجلسات المجدولة التي رُصد حضورها: التأخّر نصف حضور، وغير المرصود غياب، والغياب بعذر مستبعد منها، بخلاف نسبة الشهادة التي تحسبه غيابًا.
        </T>
      </View>
      <View style={{ flex: 1, paddingTop: sp[8] }}>
        <DataList
          data={runs.items}
          renderItem={({ item }) => <Row item={item} />}
          keyExtractor={(r) => r.id}
          isLoading={runs.isLoading}
          isError={runs.isError}
          emptyTitle="لا دفعات بعد"
          emptyMessage="افتح دفعة من صفحة الدورات لتظهر هنا."
          onRetry={() => runs.refetch()}
          refetch={runs.refetch}
          isRefetching={runs.isRefetching}
          onEndReached={runs.onEndReached}
          isFetchingNextPage={runs.isFetchingNextPage}
          hasNextPage={runs.hasNextPage}
          loadMoreError={runs.loadMoreError}
          onRetryLoadMore={runs.retryLoadMore}
          contentPadding={{ horizontal: 16, bottom: 24 }}
        />
      </View>
    </Screen>
  );
}

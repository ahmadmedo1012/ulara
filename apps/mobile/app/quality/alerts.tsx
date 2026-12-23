
import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { humanizeError } from "@/lib/errors";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { StackHeader } from "@/components/shell/AppTopBar";
import { T } from "@/components/ui/text";
import { Badge } from "@/components/ui/surfaces";
import { RowList, LedgerRow, StatLine, usePagedList } from "@/components/ui/data";
import { Button } from "@/components/ui/pressables";
import { Segmented } from "@/components/ui/fields";
import { SkeletonList, EmptyState, ErrorState } from "@/components/ui/states";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { contentColumn } from "@/design/layout";
import { qualityApi, type QualityAlertRow } from "@/api/quality";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { fromNow, latn } from "@/lib/format";
import { NotificationsScreen } from "@/features/notifications/NotificationsScreen";
import {
  SeverityChip,
  alertCategoryLabel,
  numOf,
  type QualityAlertsPayload,
} from "@/features/governance/components";

const BOARD_LIMIT = 20;

/**
 * Pushed: /quality/alerts — the quality bell target: BOTH boards in one
 * screen (Segmented «عملياتي/البريد»): the operational alert board
 * (qualityApi.alerts) and the personal inbox (NotificationsScreen,
 * `embedded` — this shell owns the header, back and insets).
 *
 * The Segmented stays MOUNTED across both branches (the retired shape
 * unmounted it with the board — «البريد» could never show as selected and
 * there was no in-screen way back).
 */
export default function QualityAlerts() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"board" | "inbox">("board");

  return (
    <View style={{ flex: 1, backgroundColor: p.bg, paddingTop: insets.top }}>
      <StackHeader title="تنبيهات الجودة" kicker="قطاع ضمان الجودة"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/quality/dashboard");
        }}
      />
      <View style={{ paddingHorizontal: sp[20], paddingVertical: sp[12] }}>
        <Segmented
          options={[
            { id: "board", label: "عملياتي" },
            { id: "inbox", label: "البريد" },
          ]}
          selectedId={tab}
          onSelect={(id) => setTab(id as "board" | "inbox")}
        />
      </View>
      <View style={{ flex: 1, paddingBottom: insets.bottom }}>
        {tab === "inbox" ? <NotificationsScreen embedded /> : <BoardBranch />}
      </View>
    </View>
  );
}

function BoardBranch() {
  const scope = useInstitutionScope();
  // Counts over ALL alerts come from the default answer (shared cache key with
  // the quality tabs); the rows walk the cursor so nothing past 20 is hidden.
  const summary = useQuery({
    queryKey: ["quality", "alerts", scope],
    queryFn: async () => (await qualityApi.alerts()) as QualityAlertsPayload | QualityAlertsPayload["alerts"],
    staleTime: 60_000,
  });
  const list = usePagedList<QualityAlertRow>({
    queryKey: ["quality", "alerts", "board", BOARD_LIMIT, scope],
    fetchPage: () => qualityApi.alertsPage("", BOARD_LIMIT),
    fetchCursor: (cursor) => qualityApi.alertsPage(cursor, BOARD_LIMIT),
    limit: BOARD_LIMIT,
  });

  const p = usePalette();
  // Pull-to-refresh: the board AND its counts move together (one gesture).
  const refreshing = (list.isRefetching || summary.isRefetching) && !list.isLoading;
  const onRefresh = () => {
    list.refetch();
    void summary.refetch();
  };

  const payload: QualityAlertsPayload = Array.isArray(summary.data)
    ? { alerts: summary.data, counts: null }
    : ((summary.data as QualityAlertsPayload) ?? {});
  const rows = list.items;
  const critical = numOf(payload.counts?.critical) ?? rows.filter((a) => a.severity === "critical").length;
  const warning = numOf(payload.counts?.warning) ?? rows.filter((a) => a.severity === "warning").length;
  const info = numOf(payload.counts?.info) ?? rows.filter((a) => a.severity === "info").length;
  const allTotal = Math.max(list.total, numOf(payload.counts?.total) ?? 0);

  return (
    <ScrollView
      testID="alerts-board"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={p.accentStrong} colors={[p.accentStrong]} progressBackgroundColor={p.surface} />
      }
      contentContainerStyle={[
        {
          paddingHorizontal: sp[20],
          paddingTop: sp[16],
          paddingBottom: sp[24],
          gap: sp[16],
        },
        // r396 — the shared tablet reading column.
        contentColumn,
      ]}
    >
      {list.isLoading ? (
        <SkeletonList rows={4} />
      ) : list.isError && rows.length === 0 ? (
        <ErrorState message={humanizeError(list.query.error)} onRetry={list.refetch} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="لا توجد تنبيهات حالياً"
          message="كلّ المؤشّرات ضمن النطاق الطبيعيّ."
        />
      ) : (
        <>
          {list.query.isRefetchError && !refreshing ? (
            <ErrorState
              compact
              message={`تُعرض آخر التنبيهات المتاحة. ${humanizeError(list.query.error)}`}
              onRetry={onRefresh}
            />
          ) : null}
          <RowList>
            <LedgerRow last>
              <StatLine label="تنبيهات حرجة" value={latn(critical)} hint="تستوجب قرارًا" />
              <StatLine label="تحذيرات" value={latn(warning)} hint="تحتاج متابعة" />
              <StatLine label="معلومات" value={latn(info)} hint="للمتابعة فقط" />
            </LedgerRow>
          </RowList>

          <RowList>
            {rows.map((a, i) => (
              <LedgerRow key={a.id} last={i === rows.length - 1}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <SeverityChip severity={a.severity} />
                  <Badge label={alertCategoryLabel(a.category)} tone="grey" />
                  <T variant="xs" color="faint">
                    {fromNow(a.occurredAt)}
                  </T>
                </View>
                <T variant="body" weight="bold">
                  {a.title ?? "—"}
                </T>
                {a.description ? (
                  <T variant="sm" color="muted">
                    {a.description}
                  </T>
                ) : null}
              </LedgerRow>
            ))}
          </RowList>
          {list.loadMoreError ? (
            <ErrorState compact message={list.loadMoreError} onRetry={list.retryLoadMore} />
          ) : list.hasNextPage ? (
            <Button
              label={list.isFetchingNextPage ? "جارٍ التحميل…" : `تحميل المزيد (${latn(rows.length)} من ${latn(allTotal)})`}
              kind="ghost"
              loading={list.isFetchingNextPage}
              onPress={list.onEndReached}
            />
          ) : rows.length >= BOARD_LIMIT && allTotal > rows.length ? (
            <T variant="xs" color="faint">
              تُعرض أول {latn(rows.length)} تنبيهًا — حدّ الخادم لهذا اللوح.
            </T>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}


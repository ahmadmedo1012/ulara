/**
 * A provider course's dated runs, their sessions and each session's roll call,
 * with scheduling and cancelling (web CourseRunsModal + RunSessions). Run
 * editing and certificates are still web-only.
 */
import { useCallback, useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { adminApi, type CourseRun } from "@/api/admin";
import { teacherApi, type RunSession } from "@/api/teacher";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { humanizeError } from "@/lib/errors";
import { latn } from "@/lib/format";
import { sp } from "@/design/tokens";
import { Screen } from "@/components/ui";
import { StackHeader } from "@/components/shell/AppTopBar";
import { T } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { RowList, LedgerRow } from "@/components/ui/data";
import { SkeletonList, EmptyState, ErrorState } from "@/components/ui/states";
import { RunSessionList, SessionRoll } from "@/features/teacher/run-sessions";
import { SessionForm } from "@/features/governance/session-form";
import { ConfirmSheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";

const STATUS: Record<NonNullable<CourseRun["runStatus"]>, string> = {
  DRAFT: "مسودة",
  OPEN: "مفتوحة",
  CLOSED: "التسجيل مغلق",
  CANCELLED: "ملغاة",
};

export default function CourseRuns() {
  const { courseId, name } = useLocalSearchParams<{ courseId: string; name?: string }>();
  const scope = useInstitutionScope();
  const [run, setRun] = useState<CourseRun | null>(null);
  const [rolling, setRolling] = useState<RunSession | null>(null);
  const closeRoll = useCallback(() => setRolling(null), []);
  // Back from a run's sessions returns to the runs, not out of the screen.
  // The roll call registers its own listener later, so it is asked first.
  useEffect(() => {
    if (!run) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setRun(null);
      return true;
    });
    return () => sub.remove();
  }, [run]);
  const runs = useQuery({
    queryKey: ["admin", "courses", "runs", courseId, scope],
    queryFn: () => adminApi.courseRuns(courseId),
    enabled: !!courseId,
  });
  const sessions = useQuery({
    queryKey: ["teacher", "offering", run?.id, "run-sessions", scope],
    queryFn: () => teacherApi.runSessions(run!.id),
    enabled: run !== null,
  });
  const scheduled = (sessions.data ?? []).filter((s) => !s.cancelledAt);
  const [cancelling, setCancelling] = useState<RunSession | null>(null);
  const cancel = useMutation({
    mutationFn: (s: RunSession) => adminApi.cancelSession(run!.id, s.id),
    onSuccess: () => {
      toast.success("أُلغيت الجلسة.", "تمّ الإلغاء");
      void sessions.refetch();
    },
    // e.g. a session that already has a roll call cannot be cancelled.
    onError: (e) => toast.error(humanizeError(e), "تعذّر إلغاء الجلسة"),
    onSettled: () => setCancelling(null),
  });

  if (run && rolling) return <SessionRoll offeringId={run.id} session={rolling} onDone={closeRoll} />;

  return (
    <Screen scroll>
      <StackHeader title={run ? `جلسات دفعة ${run.term}` : "الدفعات"} kicker={name} onBack={run ? () => setRun(null) : undefined} />
      <View style={{ gap: sp[12], paddingTop: sp[16] }}>
        {run ? (
          <>
            <Button label="رجوع إلى الدفعات" kind="ghost" small onPress={() => setRun(null)} />
            {sessions.isLoading ? (
              <SkeletonList rows={3} />
            ) : sessions.isError ? (
              <ErrorState message={humanizeError(sessions.error)} onRetry={() => sessions.refetch()} />
            ) : scheduled.length === 0 ? (
              <EmptyState title="لا توجد جلسات" message="أضف أول جلسة من النموذج أدناه." />
            ) : (
              <RunSessionList sessions={scheduled} onRoll={setRolling} onCancel={setCancelling} />
            )}
            <SessionForm key={run.id} offeringId={run.id} onAdded={() => void sessions.refetch()} />
          </>
        ) : runs.isLoading ? (
          <SkeletonList rows={3} />
        ) : runs.isError ? (
          <ErrorState message={humanizeError(runs.error)} onRetry={() => runs.refetch()} />
        ) : (runs.data ?? []).length === 0 ? (
          <EmptyState title="لا توجد دفعات" message="تُنشأ الدفعة من «شعبة جديدة» في المقرّر." />
        ) : (
          <RowList>
            {(runs.data ?? []).map((r, i, all) => (
              <LedgerRow key={r.id} last={i === all.length - 1}>
                <T variant="body" weight="bold">{r.term}</T>
                <T variant="xs" color="muted">
                  {[r.runStatus ? STATUS[r.runStatus] : null, r.teacher, `${latn(r.enrolled)} من ${latn(r.capacity)}`]
                    .filter(Boolean)
                    .join(" · ")}
                </T>
                <Button label="الجلسات" kind="ghost" small accessibilityLabel={`جلسات دفعة ${r.term}`} onPress={() => setRun(r)} />
              </LedgerRow>
            ))}
          </RowList>
        )}
      </View>
      {cancelling ? (
        <ConfirmSheet
          open
          onClose={() => setCancelling(null)}
          title="إلغاء الجلسة"
          message="تُلغى هذه الجلسة من جدول الدفعة."
          confirmLabel="تأكيد الإلغاء"
          cancelLabel="رجوع"
          destructive
          loading={cancel.isPending}
          onConfirm={() => cancel.mutate(cancelling)}
        />
      ) : null}
    </Screen>
  );
}

import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { onlineManager, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { applicationsApi, type ApplicationStatus, type MyApplication, type OpenRun } from "@/api/applications";
import { certificatesApi } from "@/api/certificates";
import { AttendanceCertificates } from "@/features/certificates/attendance-certificates";
import { PushFrame } from "@/features/student/components";
import { SectionNote } from "@/features/student/more";
import { APPLICATIONS_KEY, useMyApplications, useOpenRuns } from "@/features/student/useOpenRuns";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { T } from "@/components/ui/text";
import { LedgerRow, RowList } from "@/components/ui/data";
import { Button } from "@/components/ui/pressables";
import { ConfirmSheet } from "@/components/ui/sheet";
import { EmptyState, ErrorState, SkeletonList } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { sp } from "@/design/tokens";
import { fullDate, latn } from "@/lib/format";
import { humanizeError, NETWORK_AR } from "@/lib/errors";

const STATUS_LABEL: Record<ApplicationStatus, string> = {
  PENDING: "ينتظر قرار الجهة المنظِّمة",
  WAITLISTED: "في قائمة الانتظار",
  APPROVED: "مقبول",
  REJECTED: "لم يُقبل",
  CANCELLED: "ألغيته",
};
const MODE_LABEL = { IN_PERSON: "حضوري", ONLINE: "عن بُعد", HYBRID: "مدمج" } as const;
const OFFLINE = "لا يمكن إرسال هذا دون اتصال بالإنترنت. اتصل ثم أعد المحاولة.";

const waiting = (status: ApplicationStatus) => status === "PENDING" || status === "WAITLISTED";

/** Dates, mode and price on one line. The price is information only: nothing is paid here. */
function details(run: OpenRun): string {
  return [
    run.term,
    run.startsAt ? `تبدأ ${fullDate(run.startsAt)}` : null,
    run.deliveryMode ? MODE_LABEL[run.deliveryMode] : null,
    run.priceMillimes ? `${latn(run.priceMillimes / 1000)} د.ل، تُدفع خارج المنصّة` : null,
    run.registrationClosesAt ? `آخر موعد للطلب ${fullDate(run.registrationClosesAt)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** A deliberate press must never become a deferred submission. */
function send<T>(request: () => Promise<T>): Promise<T> {
  if (!onlineManager.isOnline()) return Promise.reject(new Error(OFFLINE));
  return request();
}

/**
 * /student/open-runs — runs taking applications, the learner's own requests and
 * certificates (web OpenRunsPage). Run notices link here.
 */
export default function OpenRunsScreen() {
  const scope = useInstitutionScope();
  const qc = useQueryClient();
  const runs = useOpenRuns();
  const mine = useMyApplications();
  const certificates = useQuery({
    queryKey: ["me", "attendance-certificates", scope],
    queryFn: () => certificatesApi.mine(),
  });
  // Refetch after a refusal too: it usually means the screen is stale.
  const refetchApplications = () => qc.invalidateQueries({ queryKey: APPLICATIONS_KEY });
  const apply = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: (run: OpenRun) => send(() => applicationsApi.apply(run.id)),
    // The server decides the queue: a seat may have gone or freed since this list loaded.
    onSuccess: ({ status }, run) =>
      toast.success(
        status === "WAITLISTED" ? "أنت الآن في قائمة الانتظار." : "أُرسل طلبك وينتظر القرار.",
        run.course.name,
      ),
    onError: (error, run) => toast.error(humanizeError(error), run.course.name),
    onSettled: refetchApplications,
  });
  const cancel = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: (row: MyApplication) => send(() => applicationsApi.cancel(row.id)),
    onError: (error, row) => toast.error(humanizeError(error), row.offering.course.name),
    onSettled: refetchApplications,
  });
  const [leaving, setLeaving] = useState<MyApplication | null>(null);
  const withdraw = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: (row: MyApplication) => send(() => applicationsApi.withdraw(row.id)),
    onSuccess: (_data, row) => {
      toast.success("انسحبت من الدورة وتركت مقعدك.", row.offering.course.name);
      // The enrolment is gone: courses, schedule and dashboard are stale too.
      void qc.invalidateQueries();
    },
    onError: (error, row) => {
      toast.error(humanizeError(error), row.offering.course.name);
      void refetchApplications();
    },
    onSettled: () => setLeaving(null),
  });
  const busy = apply.isPending || cancel.isPending || withdraw.isPending;
  const rows = Array.isArray(runs.data) ? runs.data : [];
  const requests = Array.isArray(mine.data) ? mine.data : [];

  return (
    <>
      <PushFrame
        title="دورات مفتوحة للتسجيل"
        refreshing={runs.isRefetching || mine.isRefetching}
        onRefresh={() => {
          void runs.refetch();
          void mine.refetch();
          void certificates.refetch();
        }}
      >
        <SectionNote>تطلب مقعدًا، وتقرّر الجهة المنظِّمة. إذا اكتمل العدد تدخل قائمة الانتظار.</SectionNote>

        {mine.isError && !mine.data ? (
          <ErrorState compact message={`تعذّر تحميل طلباتك. ${humanizeError(mine.error)}`} onRetry={() => void mine.refetch()} />
        ) : null}

        {requests.length > 0 ? (
          <View style={{ gap: sp[8] }}>
            <T variant="h4" weight="bold">طلباتي</T>
            <RowList>
              {requests.map((row, i) => {
                const runCancelled = row.offering?.runStatus === "CANCELLED";
                return (
                  <LedgerRow key={row.id} last={i === requests.length - 1}>
                    <T variant="body" weight="bold">{row.offering?.course?.name ?? "دورة"}</T>
                    <T variant="sm" color="muted">
                      {[
                        row.offering?.term,
                        runCancelled
                          ? "أُلغيت الدورة"
                          : `${STATUS_LABEL[row.status] ?? "حالة غير معروفة"}${row.position != null ? `، رقم ${latn(row.position)}` : ""}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </T>
                    {waiting(row.status) && !runCancelled ? (
                      <View style={{ alignSelf: "flex-start" }}>
                        <Button
                          label="إلغاء الطلب"
                          accessibilityLabel={`إلغاء طلب ${row.offering?.course?.name ?? ""}`}
                          kind="ghost"
                          small
                          disabled={busy}
                          loading={cancel.isPending && cancel.variables?.id === row.id}
                          onPress={() => cancel.mutate(row)}
                        />
                      </View>
                    ) : null}
                    {row.canWithdraw && !runCancelled ? (
                      <View style={{ alignSelf: "flex-start" }}>
                        <Button
                          label="التخلّي عن مقعدي"
                          accessibilityLabel={`التخلّي عن مقعدي في ${row.offering?.course?.name ?? ""}`}
                          kind="ghost"
                          small
                          disabled={busy}
                          onPress={() => setLeaving(row)}
                        />
                      </View>
                    ) : null}
                  </LedgerRow>
                );
              })}
            </RowList>
          </View>
        ) : null}

        <View style={{ gap: sp[8] }}>
          <T variant="h4" weight="bold">متاحة الآن</T>
          {runs.isPending && runs.fetchStatus === "paused" ? (
            <ErrorState compact message={NETWORK_AR} onRetry={() => void runs.refetch()} />
          ) : runs.isPending ? (
            <SkeletonList rows={3} rowHeight={72} />
          ) : runs.isError ? (
            <ErrorState compact message={humanizeError(runs.error)} onRetry={() => void runs.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState title="لا توجد دورات مفتوحة الآن" message="عندما تفتح مؤسستك التسجيل في دورة تظهر هنا." />
          ) : (
            <RowList>
              {rows.map((run, i) => {
                const name = run.course?.name ?? "دورة";
                const status = run.application?.status;
                return (
                  <LedgerRow key={run.id} last={i === rows.length - 1}>
                    <T variant="body" weight="bold">{name}</T>
                    <T variant="sm" color="muted">{details(run)}</T>
                    {run.full && !run.enrolled ? <T variant="sm">اكتمل العدد</T> : null}
                    {run.enrolled ? (
                      <View style={{ alignSelf: "flex-start" }}>
                        <Button
                          label="أنت مسجّل، افتح الدورة"
                          accessibilityLabel={`افتح دورة ${name}`}
                          kind="ghost"
                          small
                          onPress={() => router.push({ pathname: "/student/courses/[offeringId]", params: { offeringId: run.id } })}
                        />
                      </View>
                    ) : status && (waiting(status) || status === "REJECTED") ? (
                      <T variant="sm" color="muted">{STATUS_LABEL[status]}</T>
                    ) : (
                      <View style={{ alignSelf: "flex-start" }}>
                        <Button
                          label={run.full ? "انضمّ إلى قائمة الانتظار" : "اطلب التسجيل"}
                          accessibilityLabel={`${run.full ? "الانضمام إلى قائمة انتظار" : "طلب التسجيل في"} ${name}`}
                          small
                          disabled={busy}
                          loading={apply.isPending && apply.variables?.id === run.id}
                          onPress={() => apply.mutate(run)}
                        />
                      </View>
                    )}
                  </LedgerRow>
                );
              })}
            </RowList>
          )}
        </View>

        <AttendanceCertificates query={certificates} />
      </PushFrame>
      <ConfirmSheet
        open={leaving !== null}
        onClose={() => setLeaving(null)}
        title="التخلّي عن مقعدك؟"
        message={`ستنسحب من «${leaving?.offering.course.name ?? ""}» ويصبح مقعدك متاحًا، وتقرّر الجهة المنظِّمة من يأخذه. للعودة تحتاج إلى طلب جديد، وقد لا تجد مقعدًا.`}
        confirmLabel="انسحاب"
        cancelLabel="أبقِ مقعدي"
        destructive
        loading={withdraw.isPending}
        onConfirm={() => {
          if (leaving && !withdraw.isPending) withdraw.mutate(leaving);
        }}
      />
    </>
  );
}

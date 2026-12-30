/** Who finished one run, and their certificates of attendance (web RunCompletion). */
import { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type CourseRun, type RunCompletion as Completion } from "@/api/admin";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { humanizeError } from "@/lib/errors";
import { latn } from "@/lib/format";
import { sp } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { Field, normalizeDigits } from "@/components/ui/fields";
import { SkeletonList, ErrorState } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";

const LICENCE: Record<Completion["licence"], string> = {
  VERIFIED: "ترخيص الجهة: تحقّقت منه ULARA.",
  DECLARED: "ترخيص الجهة: مسجّل ولم تتحقّق منه ULARA بعد، فلا تُصدر الشهادات قبل ذلك.",
  NONE: "ترخيص الجهة: لا يوجد ترخيص ساري مسجّل. سجّلوه لتتحقّق منه ULARA قبل إصدار الشهادات.",
};

const grouped = (code: string) => code.match(/.{1,4}/g)?.join("-") ?? code;

export function RunCompletion({ run }: { run: CourseRun }) {
  const scope = useInstitutionScope();
  const completion = useQuery({
    queryKey: ["admin", "courses", "completion", run.id, scope],
    queryFn: () => adminApi.runCompletion(run.id),
    staleTime: 0,
  });
  if (completion.isLoading) return <SkeletonList rows={3} />;
  if (completion.isError || !completion.data) {
    return <ErrorState message={humanizeError(completion.error)} onRetry={() => completion.refetch()} />;
  }
  return <Roster offeringId={run.id} data={completion.data} />;
}

function Roster({ offeringId, data }: { offeringId: string; data: Completion }) {
  const qc = useQueryClient();
  // Refetch after a refusal too: it usually means the list on screen is stale.
  const after = {
    onError: (e: unknown) => toast.error(humanizeError(e), "لم يُنفَّذ الطلب"),
    onSettled: () => qc.invalidateQueries({ queryKey: ["admin", "courses", "completion", offeringId] }),
  };
  const rule = useMutation({
    mutationFn: (pct: number) => adminApi.setCompletionRule(offeringId, pct),
    ...after,
    onSuccess: () => toast.success("حُفظ الشرط.", "تمّ الحفظ"),
  });
  const issue = useMutation({
    mutationFn: (ids: string[]) => adminApi.issueCertificates(offeringId, ids),
    ...after,
    onSuccess: () => toast.success("صدرت الشهادات.", "تمّ الإصدار"),
  });
  const [revoking, setRevoking] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const revoke = useMutation({
    // The reason travels with the request: one queued offline must not pick up later typing.
    mutationFn: (v: { id: string; reason: string }) => adminApi.revokeCertificate(offeringId, v.id, v.reason),
    ...after,
    onSuccess: () => setRevoking(null),
  });
  const [pct, setPct] = useState(data.minAttendancePct?.toString() ?? "");
  const value = Number(pct);
  const validPct = Number.isInteger(value) && value >= 1 && value <= 100;
  const locked = data.students.some((s) => s.certificate);
  const due = data.students.filter((s) => s.eligible && !s.certificate).map((s) => s.studentId);

  return (
    <View style={{ gap: sp[12] }}>
      <T variant="sm" color="muted">{LICENCE[data.licence]}</T>
      <Field
        label="نسبة الحضور المطلوبة (%)"
        value={pct}
        onChangeText={(v) => setPct(normalizeDigits(v))}
        editable={!locked}
        keyboardType="number-pad"
        hint={locked ? "ثابتة ما دامت للدفعة شهادات سارية." : "المتأخّر يُحسب نصف حضور، والغياب بعذر لا يُحسب حضورًا."}
        accessibilityLabel="نسبة الحضور المطلوبة"
      />
      {locked ? null : (
        <Button
          label="حفظ الشرط"
          kind="ghost"
          small
          loading={rule.isPending}
          disabled={!validPct || value === data.minAttendancePct || rule.isPending}
          onPress={() => rule.mutate(value)}
        />
      )}
      {data.blocker ? <T variant="sm" color="muted">لا يمكن الإصدار بعد: {data.blocker}.</T> : null}
      {data.students.length === 0 ? <T variant="sm" color="muted">لا يوجد متدرّبون مسجّلون في هذه الدفعة.</T> : null}
      {data.students.map((s) => (
        <View key={s.studentId} style={{ gap: sp[4] }}>
          <T variant="body" weight="medium">{s.name}</T>
          <T variant="xs" color="muted">
            {[`الحضور ${latn(s.attendancePct)}%`, !s.certificate && !data.blocker ? (s.eligible ? "يستوفي الشرط" : "لا يستوفي الشرط") : null]
              .filter(Boolean)
              .join(" · ")}
          </T>
          {s.certificate ? (
            <>
              <T variant="xs" selectable>{`الشهادة \u2066${grouped(s.certificate.code)}\u2069`}</T>
              {revoking === s.certificate.id ? (
                <>
                  <Field label="سبب الإلغاء" value={reason} onChangeText={setReason} maxLength={500} hint="يُحفظ في السجلّ ولا يظهر للعموم" accessibilityLabel="سبب الإلغاء" />
                  <Button
                    label="تأكيد إلغاء الشهادة"
                    kind="danger"
                    small
                    loading={revoke.isPending}
                    disabled={reason.trim().length < 3 || revoke.isPending}
                    onPress={() => revoke.mutate({ id: s.certificate!.id, reason: reason.trim() })}
                  />
                  <Button label="تراجع" kind="ghost" small onPress={() => setRevoking(null)} />
                </>
              ) : (
                <Button
                  label="إلغاء الشهادة"
                  kind="ghost"
                  small
                  accessibilityLabel={`إلغاء شهادة ${s.name}`}
                  onPress={() => { setRevoking(s.certificate!.id); setReason(""); }}
                />
              )}
            </>
          ) : null}
        </View>
      ))}
      {data.licence === "VERIFIED" && due.length > 0 ? (
        <Button
          label={`إصدار الشهادات للمستوفين (${latn(due.length)})`}
          kind="accent"
          loading={issue.isPending}
          disabled={issue.isPending}
          onPress={() => issue.mutate(due)}
        />
      ) : null}
    </View>
  );
}

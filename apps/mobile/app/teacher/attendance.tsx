/**
 * attendance — الحضور والغياب. Web parity: AttendancePage (session card:
 * offering + date + topic; the 4-state roll call; live summary counts;
 * the save button posts one record per student).
 */
import { useIsTrainingProvider } from "@/features/institutional/queries";
import { humanizeError } from "@/lib/errors";
import { useCallback, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { StackHeader } from "@/components/shell/AppTopBar";
import { teacherApi, type RunSession } from "@/api/teacher";
import { ATT_OPTIONS, RunSessionList, SessionRoll, StatusToggle, type AttStatus } from "@/features/teacher/run-sessions";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { latn } from "@/lib/format";
import { usePalette, useStatusTones } from "@/design/theme";
import { sp } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Screen, SectionBar } from "@/components/ui/screen";
import { Card } from "@/components/ui/surfaces";
import { DataList } from "@/components/ui/data";
import { Button } from "@/components/ui/pressables";
import { Field, normalizeDigits } from "@/components/ui/fields";
import { EmptyState, ErrorState, SkeletonList } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { OfferingPicker, toRosterEntry, useTeacherOfferings } from "@/features/teacher/components";

/** 'YYYY-MM-DD' of the client-local day (the roll-call default). */
function localDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function SummaryBar({ label, ratio, tone }: { label: string; ratio: number; tone: "mint" | "yellow" | "rose" | "sky" }) {
  const tones = useStatusTones();
  const p = usePalette();
  return (
    <View style={{ gap: sp[4] }}>
      <T variant="sm" color="secondary">
        {label}
      </T>
      <View style={{ height: 6, backgroundColor: p.border, overflow: "hidden" }}>
        <View
          style={{
            height: 6,
            width: `${Math.min(1, Math.max(0, ratio)) * 100}%`,
            backgroundColor: tones[tone].ink,
          }}
        />
      </View>
    </View>
  );
}

function isDayKey(v: string): boolean {
  const t = new Date(`${v}T00:00:00.000Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === v;
}

export default function Attendance() {
  const provider = useIsTrainingProvider();
  const scope = useInstitutionScope();
  const qc = useQueryClient();
  const offs = useTeacherOfferings();
  const offerings = offs.data ?? [];
  const [offeringId, setOfferingId] = useState<string>("");
  const effectiveId = offeringId || offerings[0]?.id || "";

  const [date, setDate] = useState<string>(() => localDayKey(new Date()));
  const [dateError, setDateError] = useState<string | null>(null);
  // null = not edited: the field shows the saved session's topic.
  const [topicEdit, setTopic] = useState<string | null>(null);
  const [statusByStudent, setStatusByStudent] = useState<Record<string, AttStatus>>({});

  // A save replaces that date's marks, so the sheet reads them first and
  // starts from them. A restored offline cache does not count as a read.
  const sessions = useQuery({
    queryKey: ["teacher", "offering", effectiveId, "attendance", scope],
    queryFn: () => teacherApi.attendanceSessions(effectiveId),
    enabled: effectiveId !== "",
    staleTime: 0,
  });
  const sheetUnread = !sessions.isFetchedAfterMount || sessions.isError;
  // Dated sessions exist only for provider runs; term courses get an empty list.
  const runQ = useQuery({
    queryKey: ["teacher", "offering", effectiveId, "run-sessions", scope],
    queryFn: () => teacherApi.runSessions(effectiveId),
    enabled: effectiveId !== "",
  });
  // Until they are read, today may be a session day: no date sheet yet.
  const runUnread = !runQ.isFetchedAfterMount || runQ.isError;
  const runSessions = (Array.isArray(runQ.data) ? runQ.data : []).filter((s) => !s.cancelledAt);
  const scheduledDay = runSessions.some((s) => s.startsAt.slice(0, 10) === date); // UTC day, as the server reads it
  const [rolling, setRolling] = useState<RunSession | null>(null);
  const closeRoll = useCallback(() => setRolling(null), []);
  const subQ = useQuery({
    queryKey: ["teacher", "substitute-sessions", scope],
    queryFn: () => teacherApi.substituteSessions(),
  });
  const substitute = Array.isArray(subQ.data) ? subQ.data : [];
  const substituteBlock = subQ.isError ? (
    <ErrorState message={humanizeError(subQ.error)} onRetry={() => subQ.refetch()} />
  ) : substitute.length > 0 ? (
    <>
      <T variant="h4" weight="bold">جلسات أُسندت إليك بديلاً</T>
      <RunSessionList sessions={substitute} onRoll={setRolling} />
    </>
  ) : null;
  const saved = sessions.data?.find((s) => s.date.slice(0, 10) === date);
  const savedByStudent = useMemo(() => new Map(saved?.records.map((r) => [r.studentId, r])), [saved]);
  const topic = topicEdit ?? saved?.topic ?? "";
  const statusOf = useCallback(
    (id: string): AttStatus => statusByStudent[id] ?? savedByStudent.get(id)?.status ?? "PRESENT",
    [statusByStudent, savedByStudent],
  );

  const roster = useQuery({
    queryKey: ["teacher", "offering", effectiveId, "students", scope],
    queryFn: () => teacherApi.students(effectiveId),
    enabled: effectiveId !== "",
  });

  const rows = useMemo(() => (roster.data ?? []).map(toRosterEntry), [roster.data]);
  const counts = useMemo(() => {
    let present = 0,
      late = 0,
      absent = 0,
      excused = 0;
    for (const r of rows) {
      const st = statusOf(r.id);
      if (st === "PRESENT") present++;
      else if (st === "LATE") late++;
      else if (st === "ABSENT") absent++;
      else excused++;
    }
    return { present, late, absent, excused, total: rows.length };
  }, [rows, statusOf]);

  // The sheet travels with the request: an offline write runs later, when the
  // course or date on screen may have changed.
  const save = useMutation({
    mutationFn: (v: { offeringId: string; sheet: Parameters<typeof teacherApi.attendance>[1] }) =>
      teacherApi.attendance(v.offeringId, v.sheet),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher"] });
      toast.success("تمّ حفظ سجلّ الحضور لهذا التاريخ.", "تمّ الحفظ");
    },
    onError: (e) => toast.error(humanizeError(e), "تعذَّر الحفظ"),
  });

  if (rolling) return <SessionRoll offeringId={rolling.offeringId ?? effectiveId} session={rolling} onDone={closeRoll} />;

  /* Offerings gate — the honest tri-state screen (no roster to draw). */
  if (offs.isLoading || offs.isError || offerings.length === 0) {
    return (
      <Screen scroll>
        <StackHeader title="الحضور والغياب" kicker="سجِّل الحضور لكلّ محاضرة" />
        <SectionBar index={1} title="الجلسة" />
        {offs.isLoading ? (
          <SkeletonList rows={3} />
        ) : offs.isError ? (
          <ErrorState message={humanizeError(offs.error)} onRetry={() => offs.refetch()} />
        ) : (
          substituteBlock ?? <EmptyState title={provider ? "لا توجد دورات" : "لا توجد مقرّرات"} message={provider ? "ستظهر الدورات هنا حين تُسنَد إليك." : "ستظهر المقرّرات هنا حين تُسنَد إليك."} />
        )}
      </Screen>
    );
  }

  return (
    <Screen scroll={false} padded={false}>
      <StackHeader title="الحضور والغياب" kicker="سجِّل الحضور لكلّ محاضرة" />
      {/* The roll call rides DataList (FlashList v2) — the retired
          ScrollView+map mounted the WHOLE roster at once (~4 pressables
          per student; a 200-student class = ~800 live pressables). */}
      <DataList
        data={runUnread || scheduledDay ? [] : rows}
        extraData={statusOf}
        // The course and date pickers must stay when a roster is empty or closed.
        keepHeaderInFallback
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: sp[16], paddingVertical: sp[12], gap: sp[8] }}>
            <T variant="body" weight="medium" numberOfLines={1}>
              {item.name}
            </T>
            <T variant="xs" color="muted">
              {item.universityId}
            </T>
            <View style={{ flexDirection: "row", gap: sp[6] }}>
              {ATT_OPTIONS.map((opt) => (
                <StatusToggle
                  key={opt.v}
                  status={opt.v}
                  value={statusOf(item.id)}
                  onPick={(st) => setStatusByStudent((m) => ({ ...m, [item.id]: st }))}
                  name={item.name}
                />
              ))}
            </View>
          </View>
        )}
        keyExtractor={(r) => r.id}
        isLoading={roster.isLoading || (!runQ.isFetchedAfterMount && !runQ.isError)}
        isError={roster.isError}
        errorMessage={humanizeError(roster.error)}
        onRetry={() => roster.refetch()}
        emptyTitle={runQ.isError ? "تعذَّر التحقّق من الجلسات" : scheduledDay ? "الحضور من الجلسة" : (provider ? "لا يوجد متدرّبون" : "لا يوجد طلاب")}
        emptyMessage={runQ.isError ? "يظهر سجلّ الحضور بعد قراءة جلسات الدفعة. أعد المحاولة أعلاه." : scheduledDay ? "لهذا اليوم جلسة مجدولة. خذ الحضور من الجلسة أعلاه." : provider ? "لا توجد تسجيلات نشطة في هذه الدورة بعد." : "لا توجد تسجيلات نشطة في هذا المقرّر بعد."}
        ItemSeparatorComponent={RollSeparator}
        ListHeaderComponent={
          /* Session + live summary + save stay ABOVE the roster: on a long
             roster the retired below-the-list summary/save was a full
             scroll away mid-roll-call. */
          <View style={{ gap: sp[16], paddingBottom: sp[16] }}>
            <SectionBar index={1} title="الجلسة" />
            <OfferingPicker
              offerings={offerings}
              value={effectiveId}
              onChange={(id) => {
                // Marks belong to one (offering, date) session.
                setOfferingId(id);
                setStatusByStudent({});
                setTopic(null);
              }}
            />
            <Field
              label="تاريخ الجلسة"
              value={date}
              onChangeText={(v) => {
                setDate(normalizeDigits(v));
                setDateError(null);
                setStatusByStudent({});
                setTopic(null);
              }}
              hint="بصيغة YYYY-MM-DD — اليوم إن تركته فارغًا"
              error={dateError}
              accessibilityLabel="تاريخ الجلسة"
            />
            {substituteBlock}

            {runQ.isError ? (
              <ErrorState message={humanizeError(runQ.error)} onRetry={() => runQ.refetch()} />
            ) : runSessions.length > 0 ? (
              <>
                <T variant="h4" weight="bold">جلسات الدفعة</T>
                <RunSessionList sessions={runSessions} onRoll={setRolling} />
              </>
            ) : null}

            {runUnread || scheduledDay ? null : (
              <>
                <Field
                  label="الموضوع (اختياريّ)"
                  value={topic}
                  onChangeText={setTopic}
                  placeholder="مثال: مقدّمة في UML"
                  accessibilityLabel="الموضوع"
                />

                <Card>
                  <T variant="h4" weight="bold">إحصائيّات الجلسة</T>
                  <View style={{ gap: sp[10], paddingTop: sp[8] }}>
                    <SummaryBar
                      label={`الحضور (${latn(counts.present)})`}
                      ratio={counts.total > 0 ? counts.present / counts.total : 0}
                      tone="mint"
                    />
                    <SummaryBar
                      label={`التأخّر (${latn(counts.late)})`}
                      ratio={counts.total > 0 ? counts.late / counts.total : 0}
                      tone="yellow"
                    />
                    <SummaryBar
                      label={`الغياب (${latn(counts.absent)})`}
                      ratio={counts.total > 0 ? counts.absent / counts.total : 0}
                      tone="rose"
                    />
                    <SummaryBar
                      label={`بعذر (${latn(counts.excused)})`}
                      ratio={counts.total > 0 ? counts.excused / counts.total : 0}
                      tone="sky"
                    />
                  </View>
                </Card>

                {sessions.isError ? (
                  <ErrorState message={humanizeError(sessions.error)} onRetry={() => sessions.refetch()} />
                ) : saved ? (
                  <T variant="sm" color="secondary">
                    لهذا التاريخ سجلّ محفوظ، والعلامات المعروضة منه. الحفظ يحدّثه.
                  </T>
                ) : null}

                <Button
                  label={saved ? "تحديث السجلّ" : "حفظ السجلّ"}
                  kind="accent"
                  loading={save.isPending}
                  disabled={effectiveId === "" || rows.length === 0 || sheetUnread}
                  onPress={() => {
                    if (!date) {
                      setDateError("حدّد تاريخ الجلسة قبل الحفظ.");
                      return;
                    }
                    // The saved-session lookup matches the text exactly, while Date
                    // also accepts "2026-12" or "2026-02-30" and writes another day.
                    if (!isDayKey(date)) {
                      setDateError("اكتب التاريخ بصيغة YYYY-MM-DD.");
                      return;
                    }
                    save.mutate({
                      offeringId: effectiveId,
                      sheet: {
                        date: new Date(`${date}T12:00:00`).toISOString(),
                        // "" clears a saved topic; omitting it keeps the saved one.
                        topic: topic.trim() || (saved?.topic ? "" : undefined),
                        records: rows.map((r) => ({
                          studentId: r.id,
                          status: statusOf(r.id),
                          notes: savedByStudent.get(r.id)?.notes ?? undefined,
                        })),
                      },
                    });
                  }}
                />
              </>
            )}
          </View>
        }
        contentPadding={{ horizontal: 20, top: 16, bottom: 24 }}
      />
    </Screen>
  );
}

/** Hairline between roll-call rows (the RowList frame's shared dividers). */
function RollSeparator() {
  const p = usePalette();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: p.rule }} />;
}

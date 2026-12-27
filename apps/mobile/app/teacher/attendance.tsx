/**
 * attendance — الحضور والغياب. Web parity: AttendancePage (session card:
 * offering + date + topic; the 4-state roll call; live summary counts;
 * the save button posts one record per student).
 */
import { humanizeError } from "@/lib/errors";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { StackHeader } from "@/components/shell/AppTopBar";
import { teacherApi } from "@/api/teacher";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { latn } from "@/lib/format";
import { usePalette, useStatusTones } from "@/design/theme";
import { sp, toneForAttendanceStatus, touchFloor } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Screen, SectionBar } from "@/components/ui/screen";
import { Card } from "@/components/ui/surfaces";
import { DataList } from "@/components/ui/data";
import { Button } from "@/components/ui/pressables";
import { Field } from "@/components/ui/fields";
import { EmptyState, ErrorState, SkeletonList } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { OfferingPicker, toRosterEntry, useTeacherOfferings } from "@/features/teacher/components";
import { pressFeedback } from "@/motion";

type AttStatus = "PRESENT" | "LATE" | "ABSENT" | "EXCUSED";

const ATT_OPTIONS: { v: AttStatus; label: string }[] = [
  { v: "PRESENT", label: "حاضر" },
  { v: "LATE", label: "متأخر" },
  { v: "ABSENT", label: "غائب" },
  { v: "EXCUSED", label: "بعذر" },
];

/** 'YYYY-MM-DD' of the client-local day (the roll-call default). */
function localDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function StatusToggle({
  status,
  value,
  onPick,
  name,
}: {
  status: AttStatus;
  value: AttStatus;
  onPick: (s: AttStatus) => void;
  name: string;
}) {
  const tones = useStatusTones();
  const p = usePalette();
  const on = value === status;
  const t = tones[toneForAttendanceStatus(status)];
  const label = ATT_OPTIONS.find((o) => o.v === status)?.label ?? "";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`حضور ${name}: ${label}`}
      accessibilityState={{ selected: on }}
      onPress={() => onPick(status)}
      style={({ pressed }) => [{
        minHeight: touchFloor,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: sp[8],
        backgroundColor: on ? t.bg : "transparent",
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: on ? t.ink : p.border,
        flex: 1,
      }, pressed && { opacity: pressFeedback.linkOpacity }]}
    >
      <T variant="sm" weight={on ? "bold" : "medium"} style={on ? { color: t.ink } : undefined}>
        {label}
      </T>
    </Pressable>
  );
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

  const save = useMutation({
    mutationFn: async () => {
      if (!date) throw new Error("حدّد تاريخ الجلسة قبل الحفظ.");
      return teacherApi.attendance(effectiveId, {
        date: new Date(`${date}T12:00:00`).toISOString(),
        // "" clears a saved topic; omitting it keeps the saved one.
        topic: topic.trim() || (saved?.topic ? "" : undefined),
        records: rows.map((r) => ({
          studentId: r.id,
          status: statusOf(r.id),
          notes: savedByStudent.get(r.id)?.notes ?? undefined,
        })),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher"] });
      toast.success("تمّ حفظ سجلّ الحضور لهذا التاريخ.", "تمّ الحفظ");
    },
    onError: (e) => toast.error(humanizeError(e), "تعذَّر الحفظ"),
  });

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
          <EmptyState title="لا توجد مقرّرات" message="ستظهر المقرّرات هنا حين تُسنَد إليك." />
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
        data={rows}
        extraData={statusOf}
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
        isLoading={roster.isLoading}
        isError={roster.isError}
        errorMessage={humanizeError(roster.error)}
        onRetry={() => roster.refetch()}
        emptyTitle="لا يوجد طلاب"
        emptyMessage="لا توجد تسجيلات نشطة في هذا المقرّر بعد."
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
              label="المقرّر"
            />
            <Field
              label="تاريخ الجلسة"
              value={date}
              onChangeText={(v) => {
                setDate(v);
                setDateError(null);
                setStatusByStudent({});
                setTopic(null);
              }}
              hint="بصيغة YYYY-MM-DD — اليوم إن تركته فارغًا"
              error={dateError}
              accessibilityLabel="تاريخ الجلسة"
            />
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
                save.mutate();
              }}
            />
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

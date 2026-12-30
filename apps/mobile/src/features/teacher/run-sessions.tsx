/**
 * A provider run's dated sessions for its trainer (web TrainerSessions +
 * SessionRoll parity). Attendance for these days is taken on the session: the
 * completion rule reads it, and the server refuses a date sheet for them.
 */
import { useCallback, useEffect, useState } from "react";
import { BackHandler, Linking, Pressable, StyleSheet, View } from "react-native";
import { useNavigation } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { teacherApi, type RollStatus, type RunSession } from "@/api/teacher";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { humanizeError } from "@/lib/errors";
import { latn, shortDate, timeOf, weekdayOf } from "@/lib/format";
import { usePalette, useStatusTones } from "@/design/theme";
import { sp, toneForAttendanceStatus, touchFloor } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Screen } from "@/components/ui/screen";
import { StackHeader } from "@/components/shell/AppTopBar";
import { DataList } from "@/components/ui/data";
import { Button } from "@/components/ui/pressables";
import { toast } from "@/components/ui/toast";
import { ConfirmSheet } from "@/components/ui/sheet";
import { pressFeedback } from "@/motion";

export type AttStatus = RollStatus;

export const ATT_OPTIONS: { v: AttStatus; label: string }[] = [
  { v: "PRESENT", label: "حاضر" },
  { v: "LATE", label: "متأخر" },
  { v: "ABSENT", label: "غائب" },
  { v: "EXCUSED", label: "بعذر" },
];

export function StatusToggle({
  status,
  value,
  onPick,
  name,
}: {
  status: AttStatus;
  value: AttStatus | null;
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

/** The server takes a roll call from half an hour before the session. */
const EARLY_MS = 30 * 60 * 1000;

const sessionName = (s: RunSession) =>
  [s.courseName, `${weekdayOf(s.startsAt)} ${shortDate(s.startsAt)} ${timeOf(s.startsAt)}`].filter(Boolean).join(" · ");

/** Today and what is coming (soonest first), then past sessions, newest first. */
function todayFirst<S extends { startsAt: string }>(sessions: S[], now: number): S[] {
  const today = new Date(now).toISOString().slice(0, 10); // UTC day, as the server reads it
  const past = (s: S) => s.startsAt.slice(0, 10) < today;
  return [...sessions].sort((a, b) =>
    Number(past(a)) - Number(past(b)) || (past(a) ? -1 : 1) * a.startsAt.localeCompare(b.startsAt));
}

export function RunSessionList({ sessions, onRoll, onCancel }: {
  sessions: RunSession[];
  onRoll: (s: RunSession) => void;
  /** Staff only: the server refuses a trainer. */
  onCancel?: (s: RunSession) => void;
}) {
  // Ticks, so a session opens its roll call while the list is on screen.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <View style={{ gap: sp[12] }}>
      {todayFirst(sessions, now).map((s) => (
        <View key={s.id} style={{ gap: sp[4] }}>
          <T variant="body" weight="medium">{sessionName(s)}</T>
          <T variant="xs" color="muted">
            {[`حتى ${timeOf(s.endsAt)}`, s.facility?.nameAr ?? s.room, s.topic].filter(Boolean).join(" · ")}
          </T>
          {s.link ? (
            <Button label="رابط اللقاء" kind="ghost" small onPress={() => void Linking.openURL(s.link!)} />
          ) : null}
          {Date.parse(s.startsAt) - EARLY_MS <= now ? (
            <Button label="الحضور" small accessibilityLabel={`حضور جلسة ${sessionName(s)}`} onPress={() => onRoll(s)} />
          ) : (
            <T variant="xs" color="faint">لم تبدأ بعد</T>
          )}
          {onCancel ? (
            <Button label="إلغاء الجلسة" kind="ghost" small accessibilityLabel={`إلغاء جلسة ${sessionName(s)}`} onPress={() => onCancel(s)} />
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** Roll call of one session. Nobody is marked until the trainer says so. */
export function SessionRoll({ offeringId, session, onDone }: { offeringId: string; session: RunSession; onDone: () => void }) {
  const scope = useInstitutionScope();
  const qc = useQueryClient();
  const [picked, setPicked] = useState<Record<string, AttStatus>>({});
  const roll = useQuery({
    queryKey: ["teacher", "offering", offeringId, "session-roll", session.id, scope],
    queryFn: () => teacherApi.sessionRoll(offeringId, session.id),
    staleTime: 0,
  });
  const rows = roll.data ?? [];
  const records = rows.flatMap((r) => {
    const status = picked[r.studentId] ?? r.status;
    return status ? [{ studentId: r.studentId, status }] : [];
  });
  const unmarked = rows.length - records.length;
  const save = useMutation({
    mutationFn: (v: { offeringId: string; sessionId: string; records: typeof records }) =>
      teacherApi.saveSessionRoll(v.offeringId, v.sessionId, v.records),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["teacher"] });
      toast.success("حُفظ الحضور.", "تمّ الحفظ");
      onDone();
    },
    onError: (e) => toast.error(humanizeError(e), "تعذَّر الحفظ"),
  });

  // Every way back asks first while there are marks the server does not have.
  const dirty = rows.some((r) => picked[r.studentId] !== undefined && picked[r.studentId] !== r.status);
  const [asking, setAsking] = useState(false);
  const leave = useCallback(() => (dirty ? setAsking(true) : onDone()), [dirty, onDone]);

  // iOS swipe-back would drop the marks without passing through leave().
  const navigation = useNavigation();
  useEffect(() => {
    if (!dirty) return;
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [dirty, navigation]);

  // Android Back returns to the sessions, not out of the attendance screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => sub.remove();
  }, [leave]);

  return (
    <Screen scroll={false} padded={false}>
      <StackHeader title="حضور الجلسة" kicker={sessionName(session)} onBack={leave} />
      <DataList
        data={rows}
        extraData={picked}
        keepHeaderInFallback
        keyExtractor={(r) => r.studentId}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: sp[16], paddingVertical: sp[12], gap: sp[8] }}>
            <T variant="body" weight="medium" numberOfLines={1}>{item.name}</T>
            <View style={{ flexDirection: "row", gap: sp[6] }}>
              {ATT_OPTIONS.map((opt) => (
                <StatusToggle
                  key={opt.v}
                  status={opt.v}
                  value={picked[item.studentId] ?? item.status}
                  onPick={(st) => setPicked((m) => ({ ...m, [item.studentId]: st }))}
                  name={item.name}
                />
              ))}
            </View>
          </View>
        )}
        isLoading={roll.isLoading}
        isError={roll.isError}
        errorMessage={humanizeError(roll.error)}
        onRetry={() => roll.refetch()}
        emptyTitle="لا يوجد متدرّبون"
        emptyMessage="لا توجد تسجيلات نشطة في هذه الدفعة."
        ListHeaderComponent={
          <View style={{ gap: sp[12], padding: sp[16] }}>
            <Button label="رجوع إلى الجلسات" kind="ghost" small onPress={leave} />
            {rows.length > 0 ? (
              <>
                <Button
                  label="الباقون حاضرون"
                  kind="ghost"
                  small
                  onPress={() => setPicked(Object.fromEntries(rows.map((r) => [r.studentId, picked[r.studentId] ?? r.status ?? "PRESENT"])))}
                />
                {unmarked > 0 ? (
                  <T variant="sm" color="muted">بلا تسجيل: {latn(unmarked)}. يُحسب غيابًا إن حُفظت الجلسة.</T>
                ) : null}
                <Button
                  label="حفظ الحضور"
                  kind="accent"
                  loading={save.isPending}
                  disabled={records.length === 0}
                  onPress={() => save.mutate({ offeringId, sessionId: session.id, records })}
                />
              </>
            ) : null}
          </View>
        }
      />
      {asking ? (
        <ConfirmSheet
          open
          onClose={() => setAsking(false)}
          title="علامات غير محفوظة"
          message="الخروج الآن يُسقط العلامات التي لم تُحفظ."
          confirmLabel="خروج دون حفظ"
          cancelLabel="متابعة التسجيل"
          destructive
          onConfirm={onDone}
        />
      ) : null}
    </Screen>
  );
}

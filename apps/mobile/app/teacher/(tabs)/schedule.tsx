/**
 * (tabs)/schedule — جدول المحاضرات. Web parity: TeacherSchedulePage
 * (dayName sections + «اليوم» marker + slot rows with time/room/code).
 */
import { useIsTrainingProvider } from "@/features/institutional/queries";
import { humanizeError } from "@/lib/errors";
import { useMemo, useState } from "react";
import { DatedSessionRow } from "@/features/sessions/dated-session-row";
import { shownByDefault, upcoming, useMySessions, withoutReplaced } from "@/features/sessions/dated";
import { Button } from "@/components/ui/pressables";
import { View } from "react-native";
import { AppTopBar } from "@/components/shell/AppTopBar";
import { dayName, latn, tripoliWallTime } from "@/lib/format";
import { sp } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Screen, PageHeader, SectionBar } from "@/components/ui/screen";
import { Badge } from "@/components/ui/surfaces";
import { LedgerRow, RowList } from "@/components/ui/data";
import { EmptyState, ErrorState, OfflineState, SkeletonList } from "@/components/ui/states";
import { useNow } from "@/hooks/useNow";
import { civilDow, civilOf } from "@/features/student/components";
import { arCount, useTeacherOfferings } from "@/features/teacher/components";

type Slot = {
  offeringId: string;
  startTime: string;
  endTime: string;
  courseName: string;
  courseCode: string;
  room: string | null;
  enrolled?: number;
};

export default function TeacherSchedule() {
  const provider = useIsTrainingProvider();
  const offs = useTeacherOfferings();

  const dated = useMySessions("TRAINER");
  const [showAll, setShowAll] = useState(false);
  const now = useNow();
  const today = tripoliWallTime(new Date(now)).date;
  const todayDow = civilDow(civilOf(new Date(now)));
  const coming = upcoming(dated.data ?? [], now);
  const limit = showAll ? coming.length : shownByDefault(coming, today);

  const weekly = useMemo(() => {
    const byDay = new Map<number, Slot[]>();
    for (const o of offs.data ?? []) {
      const count = o.studentsCount ?? undefined;
      for (const slot of o.schedule ?? []) {
        const bucket = byDay.get(slot.dayOfWeek) ?? [];
        bucket.push({
          offeringId: o.id,
          startTime: slot.startTime,
          endTime: slot.endTime,
          courseName: o.course.name,
          courseCode: o.course.code,
          room: slot.room ?? null,
          enrolled: count,
        });
        byDay.set(slot.dayOfWeek, bucket);
      }
    }
    for (const list of byDay.values()) list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    return [...byDay.entries()]
      .map(([dow, items]) => ({ dow, items }))
      .filter((d) => d.items.length > 0)
      .sort((a, b) => a.dow - b.dow);
  }, [offs.data]);
  // Only today is a particular date: a dated session replaces today's weekly slot.
  const days = weekly
    .map((d) => (d.dow === todayDow ? { ...d, items: withoutReplaced(d.items, dated.data ?? [], today) } : d))
    .filter((d) => d.items.length > 0);

  return (
    <Screen scroll>
      <AppTopBar alertsPath="/teacher/alerts" />
      <PageHeader title="جدول المحاضرات" kicker="جدولك الأسبوعيّ مع القاعات والأوقات." />
      {dated.isError && !dated.data ? (
        <ErrorState compact message={`تعذّر تحميل المواعيد المحددة. ${humanizeError(dated.error)}`} onRetry={() => void dated.refetch()} />
      ) : null}
      {coming.length > 0 ? (
        <View style={{ gap: sp[4] }}>
          <T variant="h4" weight="bold">المواعيد القادمة</T>
          {coming.slice(0, limit).map((session) => (
            <DatedSessionRow key={session.id} session={session} today={today} />
          ))}
          {coming.length > limit ? (
            <Button label={`عرض كل المواعيد (${latn(coming.length)})`} kind="ghost" small onPress={() => setShowAll(true)} />
          ) : null}
        </View>
      ) : null}
      {offs.isPending && offs.isPaused ? (
        <OfflineState />
      ) : offs.isLoading || (dated.isLoading && weekly.length === 0) ? (
        <SkeletonList rows={5} />
      ) : offs.isError && !offs.data ? (
        <ErrorState message={humanizeError(offs.error)} onRetry={() => offs.refetch()} />
      ) : weekly.length === 0 && (coming.length > 0 || dated.isError) ? null : weekly.length === 0 ? (
        <EmptyState
          title="لا يوجد جدول مسجَّل"
          message={provider ? "ستظهر محاضراتك هنا فور تسجيل جداول دوراتك من قِبَل إدارة المركز." : "ستظهر محاضراتك هنا فور تسجيل الجداول لمقرّراتك من قِبَل المسجل العام."}
        />
      ) : (
        days.map((d, di) => (
          <View key={d.dow} style={{ gap: sp[8] }}>
            <SectionBar
              index={di + 1}
              title={dayName(d.dow)}
              action={d.dow === todayDow ? <Badge label="اليوم" tone="copper" /> : undefined}
            />
            <RowList>
              {d.items.map((it, i) => (
                <LedgerRow
                  key={`${d.dow}:${i}`}
                  last={i === d.items.length - 1}
                  accessibilityLabel={`${it.courseName} ${it.startTime}`}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                    <View style={{ flex: 1 }}>
                      <T variant="body" weight="medium" numberOfLines={2}>
                        {it.courseName}
                      </T>
                      <T variant="xs" color="muted">
                        {it.room ? `${it.room} · ` : ""}
                        {it.enrolled === undefined
                          ? ""
                          : it.enrolled === 0
                            ? (provider ? "لا متدرّبين مسجَّلين" : "لا طلاب مسجَّلين")
                            : arCount(it.enrolled, (provider ? ["متدرّب واحد", "متدرّبان", "متدرّبين", "متدرّباً"] : ["طالب واحد", "طالبان", "طلاب", "طالباً"]))}
                      </T>
                    </View>
                    <T variant="sm" color="secondary">
                      {`${it.startTime} — ${it.endTime}`}
                    </T>
                    <Badge label={it.courseCode} tone="grey" mono />
                  </View>
                </LedgerRow>
              ))}
            </RowList>
          </View>
        ))
      )}
    </Screen>
  );
}

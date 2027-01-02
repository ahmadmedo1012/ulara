/**
 * /student/calendar — التقويم (web CalendarPage parity, mobile-recomposed;
 * R341 M7 web-language parity: the legend joins the chip register, the
 * out-of-month dim is an INK step — never opacity — per the web r299
 * AA ruling, weekend days read quiet ink, and TODAY stays the ONE
 * emphasized cell: accent-soft wash + copper hairline edge + the
 * numeral as a filled accent chip):
 * a real month grid on the audience calendar (Africa/Tripoli) uniting the
 * four deadline surfaces — recurring weekly classes, assignment due dates, published exam windows
 * and live sessions returned by the bounded calendar endpoint — with per-kind dots (class=ink, assignment=
 * accent, exam=gold, live=lavender).
 *
 * R334 Round 2 (3-h Comms):
 *   · day numbers + counts render through the numerals POLICY hook
 *     (useNumerals — ٠١٢٣ when the user prefers Arabic-Indic glyphs);
 *   · tapping a day opens a DAY SHEET (AppSheet — bottom-sheet v5 with
 *     its interactive keyboard behavior) listing that day's events with
 *     deep links. The sheet mounts ONLY while open: the real bottom-sheet
 *     graph must not load during the jest render-net route walk;
 *   · errors through humanizeError (never raw error.message).
 */
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated from "react-native-reanimated";
import { router } from "expo-router";
import { skipToken, useQuery } from "@tanstack/react-query";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import ClipboardCheck from "lucide-react-native/icons/clipboard-check";
import ClipboardList from "lucide-react-native/icons/clipboard-list";
import Presentation from "lucide-react-native/icons/presentation";
import Radio from "lucide-react-native/icons/radio";
import { useIsTrainingProvider } from "@/features/institutional/queries";
import { studentApi } from "@/api/student";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { usePalette, useStatusTones } from "@/design/theme";
import { sp, touchFloor } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Badge } from "@/components/ui/surfaces";
import { IconButton } from "@/components/ui/pressables";
import { AppSheet } from "@/components/ui/sheet";
import { LedgerRow, RowList } from "@/components/ui/data";
import { EmptyState, ErrorState, OfflineState, SkeletonList } from "@/components/ui/states";
import { AR_DAYS, timeOf, useNumerals } from "@/lib/format";
import { humanizeError } from "@/lib/errors";
import { haptics } from "@/haptics";
import { useStaggerEntrance, pressFeedback } from "@/motion";
import { countAr } from "@/features/student/more";
import {
  PushFrame,
  civilKey,
  civilOf,
  monthGridCells,
  monthTitle,
  tripoliToday,
} from "@/features/student/components";

type CalKind = "class" | "assignment" | "exam" | "live";

interface CalEvent {
  key: string;
  kind: CalKind;
  title: string;
  time: string | null;
  to: string | null;
}

const AR_DAY_LETTERS = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];

const KIND_LABEL: Record<CalKind, string> = {
  class: "حصص ومحاضرات",
  assignment: "واجبات",
  exam: "اختبارات",
  live: "بث مباشر",
};

const KIND_ORDER: Record<CalKind, number> = { class: 0, assignment: 1, exam: 2, live: 3 };

/** The day-sheet payload: a grid cell + its events. */
interface DaySheet {
  key: string;
  dow: number;
  day: number;
  events: CalEvent[];
}

let calendarClock: Intl.DateTimeFormat | undefined;

/** Convert civil midnight to an instant in the named audience timezone. */
function tripoliMidnight(year: number, month: number): number {
  calendarClock ??= new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Tripoli", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23",
  });
  const target = Date.UTC(year, month - 1, 1);
  let candidate = target;
  for (let i = 0; i < 3; i += 1) {
    const parts = Object.fromEntries(calendarClock.formatToParts(new Date(candidate))
      .map(({ type, value }) => [type, Number(value)]));
    const actual = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    if (actual === target) return candidate;
    candidate += target - actual;
  }
  throw new RangeError("Could not resolve the calendar month boundary");
}

function monthWindow(year: number, month: number): { from: string; to: string } | null {
  try {
    return {
      from: new Date(tripoliMidnight(year, month)).toISOString(),
      to: new Date(tripoliMidnight(year, month + 1) - 1).toISOString(),
    };
  } catch {
    // Never silently ask for a UTC/device month when Tripoli is unavailable.
    return null;
  }
}

export default function CalendarScreen() {
  const provider = useIsTrainingProvider();
  const scope = useInstitutionScope();
  const p = usePalette();
  const entering = useStaggerEntrance({ base: 40 });
  const tones = useStatusTones();
  const { formatNumber } = useNumerals();
  const { width, fontScale } = useWindowDimensions();
  /* Seven full day names run into each other once a column is narrower than
     the longest name; use the standard one-letter Arabic heads there. */
  const shortHeads = (width - 2 * sp[16]) / 7 < 44 * fontScale;

  const today = tripoliToday();
  const todayKey = civilKey(today);
  const [view, setView] = useState({ y: today.y, m: today.m });
  const [daySheet, setDaySheet] = useState<DaySheet | null>(null);
  const cells = useMemo(() => monthGridCells(view.y, view.m), [view]);
  const range = useMemo(() => monthWindow(view.y, view.m), [view]);
  const calendar = useQuery({
    queryKey: ["me", "calendar", range?.from, range?.to, scope],
    queryFn: range ? () => studentApi.calendar(range) : skipToken,
  });
  const agenda = calendar.data;
  const complete = agenda && Array.isArray(agenda.schedule) && Array.isArray(agenda.assignments) &&
    Array.isArray(agenda.exams) && Array.isArray(agenda.live) ? agenda : undefined;

  /* Merge the four sources per civil day (recurring classes expand grid-scoped). */
  const byDay = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    const push = (key: string, ev: CalEvent) => {
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    };
    if (!complete) return map;
    for (const cell of cells) {
      if (!cell.inMonth) continue;
      for (const slot of complete.schedule) {
        if (slot.dayOfWeek !== cell.dow) continue;
        push(cell.key, {
          key: `c-${slot.id}-${cell.key}`,
          kind: "class",
          title: `${slot.courseCode} — ${slot.courseName}`,
          time: `${slot.startTime}–${slot.endTime}${slot.room ? ` · ${slot.room}` : ""}`,
          to: `/student/courses/${slot.offeringId}`,
        });
      }
    }
    for (const a of complete.assignments) {
      if (!a.dueAt) continue;
      push(civilKey(civilOf(a.dueAt)), {
        key: `a-${a.id}`,
        kind: "assignment",
        title: `واجب: ${a.title}${a.courseCode ? ` (${a.courseCode})` : ""}`,
        time: timeOf(a.dueAt),
        to: `/student/courses/${a.offeringId}`,
      });
    }
    for (const e of complete.exams) {
      const edges: { at: string | null; label: string; end?: string }[] = e.openAt && e.closeAt && civilKey(civilOf(e.openAt)) === civilKey(civilOf(e.closeAt))
        ? [{ at: e.openAt, label: "اختبار", end: e.closeAt }]
        : [{ at: e.openAt, label: "فتح الاختبار" }, { at: e.closeAt, label: "آخر موعد للاختبار" }];
      for (const edge of edges) {
        if (!edge.at) continue;
        push(civilKey(civilOf(edge.at)), {
          key: `e-${e.id}-${edge.at}`,
          kind: "exam",
          title: `${edge.label}: ${e.title}`,
          time: edge.end ? `${timeOf(edge.at)}–${timeOf(edge.end)}` : timeOf(edge.at),
          to: "/student/online-exams",
        });
      }
    }
    for (const l of complete.live) {
      push(civilKey(civilOf(l.scheduledAt)), {
        key: `l-${l.id}`,
        kind: "live",
        title: `${l.status === "CANCELLED" ? "بث ملغى" : "بث مباشر"}: ${l.title}`,
        time: timeOf(l.scheduledAt),
        to: "/student/live",
      });
    }
    for (const list of map.values()) list.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
    return map;
  }, [cells, complete]);

  const kindsFor = (key: string): CalKind[] => {
    const events = byDay.get(key) ?? [];
    const kinds = new Set<CalKind>();
    for (const ev of events) kinds.add(ev.kind);
    return [...kinds];
  };
  const dotColor = (kind: CalKind): string =>
    kind === "class" ? p.text : kind === "assignment" ? p.accent : kind === "exam" ? p.gold : tones.lavender.ink;

  const awayFromToday =
    view.y !== today.y || view.m !== today.m;
  const shiftMonth = (delta: number) => {
    haptics.selection();
    setDaySheet(null);
    setView((v) => {
      const d = new Date(Date.UTC(v.y, v.m - 1 + delta, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 };
    });
  };
  const goToday = () => {
    haptics.selection();
    const t = tripoliToday();
    setDaySheet(null);
    setView({ y: t.y, m: t.m });
  };

  const monthEventCells = cells.filter((c) => c.inMonth && byDay.has(c.key)).length;

  return (
    <>
      <PushFrame
        title="التقويم"
        kicker="كل مواعيدك في نظرة واحدة — بتوقيت ليبيا"
        refreshing={calendar.isRefetching}
        onRefresh={range ? () => { void calendar.refetch(); } : undefined}
      >
      {/* Legend — the chip register: one quiet hairline chip per kind
          (web .cal-legend grammar — sunken ground, hairline frame, 0
          radius) behind the eyebrow that classifies the row. */}
      {/* T-50 (review-1 T12): the calendar was a motionless seat —
          legend + month block take the staggered entrance, month swaps
          fade (remount key), day taps fire selection haptics. */}
      <Animated.View entering={entering(0)} style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: sp[6], rowGap: 4 }}>
        <T variant="xs" color="muted">أنواع المواعيد</T>
        {(Object.keys(KIND_LABEL) as CalKind[]).map((kind) => (
          <View
            key={kind}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: p.border,
              backgroundColor: p.surfaceHover,
              paddingHorizontal: sp[8],
              paddingVertical: sp[4],
            }}
          >
            <View style={{ width: 8, height: 8, backgroundColor: dotColor(kind) }} />
            <T variant="xs" color="secondary">
              {KIND_LABEL[kind]}
            </T>
          </View>
        ))}
      </Animated.View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
        <IconButton label="الشهر السابق" onPress={() => shiftMonth(-1)}>
          <ChevronRight size={20} color={p.text} />
        </IconButton>
        <View style={{ flex: 1, alignItems: "center" }}>
          <T variant="h4" weight="bold">
            {monthTitle(view.y, view.m)}
          </T>
        </View>
        {awayFromToday ? (
          <IconButton label="العودة إلى اليوم" onPress={goToday}>
            <T variant="xs" color="accentInk">
              اليوم
            </T>
          </IconButton>
        ) : null}
        <IconButton label="الشهر التالي" onPress={() => shiftMonth(1)}>
          <ChevronLeft size={20} color={p.text} />
        </IconButton>
      </View>

      {!range ? (
        <ErrorState message="يتعذّر حساب مواعيد التقويم بتوقيت ليبيا على هذا الجهاز." />
      ) : calendar.isPending && calendar.isPaused ? (
        <OfflineState />
      ) : calendar.isLoading ? (
        <SkeletonList rows={6} rowHeight={56} />
      ) : !complete ? (
        <ErrorState
          message={calendar.isError ? humanizeError(calendar.error) : "تعذّر تحميل كل مواعيد التقويم."}
          onRetry={() => calendar.refetch()}
        />
      ) : (
        <>
          <Animated.View key={`${view.y}-${view.m}`} entering={entering(0)} style={{ gap: sp[8] }}>
          {/* Weekday header — Sunday-first, RTL flow (starts at the right). */}
          <View style={{ flexDirection: "row" }}>
            {AR_DAYS.map((name, dow) => (
              <View key={name} style={{ flex: 1, alignItems: "center", paddingVertical: 4 }}>
                <T variant="xs" color="muted" numberOfLines={1} accessibilityLabel={name}>
                  {shortHeads ? AR_DAY_LETTERS[dow] : name}
                </T>
              </View>
            ))}
          </View>

          {/* The 42-cell month grid — numerals render via the policy hook. */}
          <View style={{ borderWidth: StyleSheet.hairlineWidth, borderColor: p.border }}>
            {Array.from({ length: 6 }).map((_, row) => (
              <View key={row} style={{ flexDirection: "row" }}>
                {cells.slice(row * 7, row * 7 + 7).map((cell) => {
                  const kinds = kindsFor(cell.key);
                  const count = byDay.get(cell.key)?.length ?? 0;
                  const isToday = cell.key === todayKey;
                  /* R341 M7 — the web r299 AA ruling: out-of-month reads
                     as an INK step (muted tier), never opacity; the
                     Libya weekend (Fri/Sat, dow 5/6 on the 0=Sunday
                     contract) reads quiet ink too — today always wins. */
                  const weekend = cell.dow === 5 || cell.dow === 6;
                  const dayInk =
                    !cell.inMonth || (weekend && !isToday) ? p.textMuted : p.text;
                  if (!cell.inMonth) {
                    return (
                      <View key={cell.key} style={[styles.cell, { borderColor: p.border }]}>
                        <T variant="sm" color="muted">{formatNumber(cell.day)}</T>
                      </View>
                    );
                  }
                  return (
                    <Pressable
                      key={cell.key}
                      accessibilityRole="button"
                      accessibilityLabel={
                        `${AR_DAYS[cell.dow]} ${formatNumber(cell.day)}${count > 0 ? ` — ${formatNumber(count)} ${count === 1 ? "حدث" : "أحداث"}` : ""}`
                      }
                      onPress={() => {
                        haptics.selection();
                        setDaySheet({
                          key: cell.key,
                          dow: cell.dow,
                          day: cell.day,
                          events: byDay.get(cell.key) ?? [],
                        });
                      }}
                      style={({ pressed }) => [[
                        styles.cell,
                        {
                          /* Today = the ONE emphasized cell: accent-soft
                             wash + copper edge (the numeral becomes a
                             filled accent chip below) — web parity. */
                          borderColor: isToday ? p.accent : p.border,
                          backgroundColor: isToday ? p.accentSoft : "transparent",
                        },
                      ], pressed && { opacity: pressFeedback.linkOpacity }]}
                    >
                      {isToday ? (
                        <View
                          style={{
                            minWidth: 24,
                            minHeight: 24,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: p.accent,
                          }}
                        >
                          <T variant="sm" weight="bold" color="onAccent">
                            {formatNumber(cell.day)}
                          </T>
                        </View>
                      ) : (
                        <T variant="sm" style={{ color: dayInk }}>
                          {formatNumber(cell.day)}
                        </T>
                      )}
                      {kinds.length > 0 ? (
                        <View style={{ flexDirection: "row", gap: sp[4], marginTop: sp[2] }}>
                          {kinds.map((kind) => (
                            <View
                              key={kind}
                              style={{ width: 5, height: 5, backgroundColor: dotColor(kind) }}
                            />
                          ))}
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
          </Animated.View>

          {/* Hint — the events themselves live in the day sheet now. */}
          <T variant="xs" color="faint">
            اختر يوماً من الشبكة لعرض مواعيده.
          </T>

          {monthEventCells === 0 ? (
            <T variant="sm" color="muted">
              {`شهر هادئ — لا مواعيد في ${monthTitle(view.y, view.m)}.`}
            </T>
          ) : (
            <T variant="xs" color="faint">
              {countAr(monthEventCells, ["يوم واحد له مواعيد", "يوماً لهما مواعيد", "أيام لها مواعيد", "يومًا له مواعيد"])}
            </T>
          )}
        </>
      )}
      </PushFrame>

      {/* DAY SHEET — mounts only while a day is chosen (bottom-sheet graph
          stays out of the route render net; loads on first open on device). */}
      {daySheet ? (
        <AppSheet
          open
          onClose={() => setDaySheet(null)}
          title={`${AR_DAYS[daySheet.dow]} · ${formatNumber(daySheet.day)}`}
          snap="md"
        >
          {daySheet.events.length === 0 ? (
            <EmptyState
              room="library"
              title="لا أحداث في هذا اليوم"
              message={provider ? "اختر يومًا آخر من الشبكة — أو راجع جدولك ودوراتك." : "اختر يومًا آخر من الشبكة — أو راجع جدولك ومقرّراتك."}
            />
          ) : (
            <RowList>
              {daySheet.events.map((ev, i) => (
                <LedgerRow
                  key={ev.key}
                  last={i === daySheet.events.length - 1}
                  accessibilityLabel={ev.title}
                  onPress={() => {
                    if (ev.to) router.push(ev.to as never);
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
                    {ev.kind === "class" ? (
                      <Presentation size={16} color={p.text} />
                    ) : ev.kind === "assignment" ? (
                      <ClipboardList size={16} color={p.accentStrong} />
                    ) : ev.kind === "exam" ? (
                      <ClipboardCheck size={16} color={p.goldInk} />
                    ) : (
                      <Radio size={16} color={tones.lavender.ink} />
                    )}
                    <T variant="body" weight="medium" style={{ flex: 1 }} numberOfLines={2}>
                      {ev.title}
                    </T>
                    <Badge label={KIND_LABEL[ev.kind]} tone={ev.kind === "class" ? "grey" : ev.kind === "assignment" ? "copper" : ev.kind === "exam" ? "yellow" : "lavender"} />
                  </View>
                  {ev.time ? (
                    <T variant="sm" color="muted">
                      {ev.time}
                    </T>
                  ) : null}
                </LedgerRow>
              ))}
            </RowList>
          )}
        </AppSheet>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    aspectRatio: 1,
    // Touch floor on the HEIGHT axis only. Seven columns inside a 320 dp
    // window with 2 x 20 padding leave 40 dp per cell; a 48 dp minWidth made
    // the row 336 dp wide against 280 available (overflow, measured by
    // calendar-grid.test.ts). Height holds the floor, width is flex.
    minHeight: touchFloor,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
});

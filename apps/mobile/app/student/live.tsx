import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Linking } from "react-native";
import { useFocusEffect } from "expo-router";
import { onlineManager, useMutation, useQuery } from "@tanstack/react-query";
import ExternalLink from "lucide-react-native/icons/external-link";
import MonitorPlay from "lucide-react-native/icons/monitor-play";
import { useIsTrainingProvider } from "@/features/institutional/queries";
import { liveApi } from "@/api/live";
import type { LiveSession } from "@/api/types";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Badge } from "@/components/ui/surfaces";
import { Button } from "@/components/ui/pressables";
import { LedgerRow, RowList } from "@/components/ui/data";
import { EmptyState, ErrorState, SkeletonList } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { dateTime, num } from "@/lib/format";
import { humanizeError } from "@/lib/errors";
import { LIVE_STATUS, SectionNote, countAr, fmtClock } from "@/features/student/more";
import { PushFrame } from "@/features/student/components";

/** The backend opens the join window 10 minutes before the scheduled time. */
const JOIN_WINDOW_MS = 10 * 60 * 1000;
const OFFLINE_JOIN = "لا يمكن الانضمام دون اتصال بالإنترنت.";

function joinOpensAt(s: LiveSession): number {
  return new Date(s.scheduledAt).getTime() - JOIN_WINDOW_MS;
}

function canShowJoin(s: LiveSession, now: number): boolean {
  return s.status === "LIVE" || (s.status === "SCHEDULED" && now >= joinOpensAt(s));
}

function joinHint(s: LiveSession, now: number): string {
  const opensAt = joinOpensAt(s);
  if (s.status === "LIVE") return "على الهواء الآن — انضمّ قبل انتهاء الجلسة.";
  if (canShowJoin(s, now)) return "باب الانضمام مفتوح — يبدأ البث عند الموعد.";
  const waitMs = opensAt - now;
  if (waitMs <= 60 * 60 * 1000) return `يفتح الانضمام بعد ${fmtClock(waitMs / 1000)} (قبل الموعد بـ10 دقائق).`;
  return `يفتح الانضمام ${dateTime(new Date(opensAt).toISOString())} (قبل الموعد بـ10 دقائق).`;
}

/**
 * /student/live — الحصص المباشرة (web LivePage parity, watch-only):
 * live/upcoming/ended sections with the honest status chips, the
 * 10-minutes-early join window hint, attendance-recorded join that
 * opens the Jitsi room in an external browser (disclosed).
 *
 * R341 M2 — CTA hierarchy: ONE primary tier per actionable row — the
 * join («انضمام», charcoal slab, full 48px ≥ 44 floor, terminal row
 * position); everything else is secondary: recording = hairline ghost
 * (small, 44 floor), join-window hints = muted ink (the accent hue no
 * longer rides non-action text — before, N orange accentInk lines
 * out-shouted the CTA they pointed at).
 */
export default function LiveScreen() {
  const provider = useIsTrainingProvider();
  const scope = useInstitutionScope();
  const feed = useQuery({
    queryKey: ["live", "sessions", scope],
    queryFn: () => liveApi.sessions(),
    refetchInterval: 30_000,
    placeholderData: (p) => p,
  });
  const list = useMemo(() => feed.data ?? [], [feed.data]);
  const live = list.filter((s) => s.status === "LIVE");
  const upcoming = list.filter((s) => s.status === "SCHEDULED");
  const ended = list.filter((s) => s.status === "ENDED" || s.status === "CANCELLED").slice(0, 8);

  const [now, setNow] = useState(Date.now);
  const nextOpen = upcoming.reduce((next, s) => {
    const opensAt = joinOpensAt(s);
    return opensAt > now ? Math.min(next, opensAt) : next;
  }, Infinity);
  useEffect(() => {
    if (!Number.isFinite(nextOpen)) return;
    // Re-render at the next boundary even when the feed is unchanged.
    const delay = Math.min(2_147_483_647, Math.max(0, nextOpen - Date.now()));
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [nextOpen, now]);

  // A new focus visit must not inherit a pending join from an older visit.
  const focusedVisit = useRef<symbol | null>(null);
  useFocusEffect(useCallback(() => {
    const visit = Symbol();
    focusedVisit.current = visit;
    setNow(Date.now());
    return () => { if (focusedVisit.current === visit) focusedVisit.current = null; };
  }, [setNow]));

  const join = useMutation({
    // A Join is an immediate action, never an attendance write queued for later.
    networkMode: "always",
    retry: false,
    mutationFn: ({ id, visit }: { id: string; visit: symbol }) => {
      if (focusedVisit.current !== visit) throw new Error("لم تعد شاشة الحصص المباشرة نشطة.");
      if (!onlineManager.isOnline()) throw new Error(OFFLINE_JOIN);
      return liveApi.join(id);
    },
    onSuccess: (res, { visit }) => {
      if (focusedVisit.current !== visit) return;
      toast.success("سُجّل حضورك.", "تمّ الانضمام");
      const url = res?.session?.joinUrl ?? null;
      if (url) {
        void Linking.openURL(url).catch(() => {
          if (focusedVisit.current === visit) toast.error("تعذّر فتح الغرفة الخارجية.");
        });
      }
    },
    onError: (e, { visit }) => {
      if (focusedVisit.current === visit) toast.error(humanizeError(e), "تعذّر الانضمام");
    },
  });
  const onJoin = (id: string) => {
    const visit = focusedVisit.current;
    if (!visit) return;
    if (!onlineManager.isOnline()) {
      toast.error(OFFLINE_JOIN, "تعذّر الانضمام");
      return;
    }
    join.mutate({ id, visit });
  };

  return (
    <PushFrame title="الحصص المباشرة" kicker="البث المباشر">
      <SectionNote>
        {provider ? "الجلسات الحيّة لدوراتك المسجَّلة — تُفتح الغرفة عبر متصفح خارجي (Jitsi)، ويُسجَّل حضورك تلقائياً." : "الجلسات الحيّة لمقرّراتك المسجَّلة — تُفتح الغرفة عبر متصفح خارجي (Jitsi)، ويُسجَّل حضورك تلقائياً."}
      </SectionNote>

      {feed.isLoading ? (
        <SkeletonList rows={4} rowHeight={72} />
      ) : feed.isError ? (
        <ErrorState message={humanizeError(feed.error)} onRetry={() => feed.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          title="لا توجد بثوث بعد"
          message={provider ? "لا توجد بثوث مرتبطة بدوراتك بعد. حال نشر مدرّبيك جلسة جديدة، ستظهر هنا تلقائياً." : "لا توجد بثوث مرتبطة بمقرراتك بعد. حال نشر أساتذتك جلسة جديدة، ستظهر هنا تلقائياً."}
        />
      ) : (
        <View style={{ gap: sp[16] }}>
          <SessionSection
            title="مباشرة الآن"
            sessions={live}
            emptyLabel="لا بثّ مباشرة الآن"
            emptyNote={provider ? "لا توجد جلسات نشطة لدوراتك في هذه اللحظة؛ راجع الجلسات القادمة أدناه." : "لا توجد جلسات نشطة لمقرراتك في هذه اللحظة؛ راجع الجلسات القادمة أدناه."}
            now={now}
            onJoin={onJoin}
            joinPending={join.isPending ? join.variables?.id ?? null : null}
          />
          <SessionSection
            title="جلسات قادمة"
            sessions={upcoming}
            emptyLabel="لا توجد جلسات مجدولة"
            emptyNote={provider ? "سيظهر هنا أي بثّ يجدوله مدرّبوك." : "سيظهر هنا أي بثّ يجدوله أساتذتك."}
            now={now}
            onJoin={onJoin}
            joinPending={join.isPending ? join.variables?.id ?? null : null}
          />
          {ended.length > 0 ? (
            <SessionSection title="جلسات منتهية" sessions={ended} emptyLabel="" emptyNote="" now={now} />
          ) : null}
        </View>
      )}
      <T variant="xs" color="faint">
        {`مباشرة: ${num(live.length)} · قادمة: ${num(upcoming.length)} · منتهية: ${num(list.filter((s) => s.status === "ENDED").length)}`}
      </T>
    </PushFrame>
  );
}

function SessionSection({
  title,
  sessions,
  emptyLabel,
  emptyNote,
  now,
  onJoin,
  joinPending,
}: {
  title: string;
  sessions: LiveSession[];
  emptyLabel: string;
  emptyNote: string;
  now: number;
  onJoin?: (id: string) => void;
  joinPending?: string | null;
}) {
  const provider = useIsTrainingProvider();
  const p = usePalette();
  return (
    <View style={{ gap: sp[8] }}>
      <T variant="h4" weight="bold">
        {title}
      </T>
      {sessions.length === 0 ? (
        emptyLabel ? (
          <EmptyState title={emptyLabel} message={emptyNote} />
        ) : null
      ) : (
        <RowList>
          {sessions.map((s, i) => {
            const status = LIVE_STATUS[s.status] ?? { label: "حالة غير معروفة", tone: "grey" as const };
            const course = s.offering?.course;
            const joinable = canShowJoin(s, now);
            return (
              <LedgerRow key={s.id} last={i === sessions.length - 1} accessibilityLabel={`جلسة: ${s.title}`}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: sp[6], flexWrap: "wrap" }}>
                  <Badge label={status.label} tone={status.tone} />
                  {s.topic ? <Badge label={s.topic} tone="grey" /> : null}
                </View>
                <T variant="bodyLg" weight="bold">
                  {s.title}
                </T>
                <T variant="sm" color="secondary">
                  {course ? `${course.code} — ${course.name}` : (provider ? "دورتك" : "مقرّرك")}
                </T>
                <T variant="xs" color="muted">
                  {dateTime(s.scheduledAt)}
                </T>
                {s.status === "LIVE" || s.status === "SCHEDULED" ? (
                  <T variant="xs" color="muted">
                    {joinHint(s, now)}
                  </T>
                ) : null}
                <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8], alignSelf: "flex-start" }}>
                  {joinable && onJoin ? (
                    <Button
                      label={joinPending === s.id ? "جارٍ الانضمام…" : "انضمام"}
                      kind="primary"
                      loading={joinPending === s.id}
                      disabled={!s.joinUrl}
                      onPress={() => onJoin(s.id)}
                      icon={<MonitorPlay size={16} color={p.primaryFg} />}
                      accessibilityLabel={`انضمام إلى ${s.title}`}
                    />
                  ) : null}
                  {s.status === "ENDED" && s.recordingUrl ? (
                    <Button
                      label="التسجيل"
                      kind="ghost"
                      small
                      onPress={() => {
                        void Linking.openURL(s.recordingUrl!).catch(() => toast.error("تعذّر فتح التسجيل."));
                      }}
                      icon={<ExternalLink size={14} color={p.text} />}
                    />
                  ) : null}
                </View>
                {joinable && onJoin && s.joinUrl ? (
                  <T variant="xs" color="faint">
                    تُفتح الغرفة عبر متصفح خارجي (Jitsi) — الحضور يُسجَّل تلقائياً.
                  </T>
                ) : null}
              </LedgerRow>
            );
          })}
        </RowList>
      )}
      {sessions.length > 0 ? (
        <T variant="xs" color="faint">
          {countAr(sessions.length, ["جلسة واحدة", "جلستان", "جلسات", "جلسة"])}
        </T>
      ) : null}
    </View>
  );
}

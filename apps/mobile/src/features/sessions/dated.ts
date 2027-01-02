/**
 * Dated run sessions beside the weekly slots. The weekly timetable is a
 * template; where a screen speaks of one particular day, a dated session of the
 * same run replaces that run's weekly slot, so it is never listed at two times.
 */
import { useQuery } from "@tanstack/react-query";
import { sessionsApi, type MySession } from "@/api/sessions";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { tripoliWallTime } from "@/lib/format";

export function useMySessions(as: MySession["as"]) {
  const scope = useInstitutionScope();
  return useQuery({
    queryKey: ["me", "sessions", scope],
    queryFn: () => sessionsApi.mine(),
    select: (rows) => (Array.isArray(rows) ? rows.filter((s) => s.as === as) : []),
  });
}

/** A called-off session or class: still shown, labelled, and still replacing its weekly slot. */
export function isCancelled(row: { status?: string | null }): boolean {
  return row.status === "CANCELLED";
}

/** Tripoli day of the start, and the wall times at both ends. */
export function sessionTimes(s: MySession): { date: string; startTime: string; endTime: string } {
  const start = tripoliWallTime(new Date(s.startsAt));
  const end = tripoliWallTime(new Date(s.endsAt));
  return { date: start.date, startTime: start.time, endTime: end.time };
}

/** Running and coming sessions, soonest first. */
export function upcoming(sessions: MySession[], now: number): MySession[] {
  return sessions
    .filter((s) => Date.parse(s.endsAt) > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function sessionsOn(sessions: MySession[], date: string): MySession[] {
  return sessions.filter((s) => sessionTimes(s).date === date);
}

/** The weekly slots of one day that no dated session of the same run replaces. */
export function withoutReplaced<T extends { offeringId: string }>(slots: T[], sessions: MySession[], date: string): T[] {
  const replaced = new Set(sessionsOn(sessions, date).map((s) => s.offeringId));
  return slots.filter((slot) => !replaced.has(slot.offeringId));
}

/** How many coming sessions a schedule lists before «عرض الكل»; today's always show. */
export function shownByDefault(coming: MySession[], today: string): number {
  return Math.max(5, sessionsOn(coming, today).length);
}

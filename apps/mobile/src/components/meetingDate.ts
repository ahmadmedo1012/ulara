import { fullDate, timeOf } from "@/lib/format";

/** Council meetings refer to a specific day and time in Tripoli. */
export function meetingDate(scheduledAt: string | null | undefined): string {
  if (!scheduledAt || !Number.isFinite(Date.parse(scheduledAt))) return "الموعد غير متاح";
  return `${fullDate(scheduledAt)} · ${timeOf(scheduledAt)}`;
}

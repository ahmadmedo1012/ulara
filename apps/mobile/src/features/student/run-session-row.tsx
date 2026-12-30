/**
 * A learner's view of one dated session of a run: when, where, who, and the
 * meeting link while the session can still be joined.
 */
import { Linking, View } from "react-native";
import type { RollStatus, RunSession } from "@/api/teacher";
import { Button } from "@/components/ui/pressables";
import { Badge, Card } from "@/components/ui/surfaces";
import { T } from "@/components/ui/text";
import { sp } from "@/design/tokens";
import { shortDate, timeOf, weekdayOf } from "@/lib/format";

/** Running and coming sessions first (soonest first), then past ones, newest first. */
export function upcomingFirst(sessions: RunSession[], now: number): RunSession[] {
  const past = (s: RunSession) => Date.parse(s.endsAt) < now;
  return [...sessions].sort((a, b) =>
    Number(past(a)) - Number(past(b)) || (past(a) ? -1 : 1) * a.startsAt.localeCompare(b.startsAt));
}

const MARK: Record<RollStatus, string> = { PRESENT: "حاضر", LATE: "متأخر", ABSENT: "غائب", EXCUSED: "بعذر" };

/** `mark`: the learner's status, null when the roll was taken without them, absent when no roll yet. */
export function LearnerSessionRow({ session: s, now, mark }: { session: RunSession; now: number; mark?: RollStatus | null }) {
  const when = `${weekdayOf(s.startsAt)} ${shortDate(s.startsAt)}`;
  const link = !s.cancelledAt && Date.parse(s.endsAt) >= now && s.link && /^https?:\/\//.test(s.link) ? s.link : null;
  return (
    <Card style={{ gap: sp[4], marginBottom: sp[8] }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
        <T variant="body" weight="bold" style={{ flex: 1 }}>{when}</T>
        {s.cancelledAt ? <Badge label="أُلغيت" tone="rose" /> : null}
      </View>
      <T variant="sm" color="secondary">{`من ${timeOf(s.startsAt)} إلى ${timeOf(s.endsAt)}`}</T>
      {s.topic ? <T variant="sm">{s.topic}</T> : null}
      <T variant="xs" color="muted">
        {[s.facility?.nameAr ?? s.room, s.trainer ? `المدرّب: ${s.trainer.firstName} ${s.trainer.lastName}` : null]
          .filter(Boolean)
          .join(" · ")}
      </T>
      {mark === undefined || s.cancelledAt ? null : (
        <T variant="sm" weight="medium">{mark ? `حضورك: ${MARK[mark]}` : "لم يُسجَّل حضورك"}</T>
      )}
      {link ? (
        <Button
          label="رابط اللقاء"
          kind="ghost"
          small
          accessibilityLabel={`رابط لقاء ${when}`}
          onPress={() => void Linking.openURL(link)}
        />
      ) : null}
    </Card>
  );
}

/** One dated session on a schedule: its day, time, place, and the meeting link. */
import { Linking, Pressable, StyleSheet, View } from "react-native";
import type { MySession } from "@/api/sessions";
import { Button } from "@/components/ui/pressables";
import { Badge } from "@/components/ui/surfaces";
import { MonoLabel, T } from "@/components/ui/text";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { shortDate, weekdayOf } from "@/lib/format";
import { isCancelled, sessionTimes } from "./dated";

export function DatedSessionRow({ session: s, today, onPress }: { session: MySession; today: string; onPress?: () => void }) {
  const p = usePalette();
  const { date, startTime, endTime } = sessionTimes(s);
  const day = `${date === today ? "اليوم" : weekdayOf(s.startsAt)} ${shortDate(s.startsAt)}`;
  const off = isCancelled(s);
  const struck = off ? ({ textDecorationLine: "line-through" } as const) : undefined;
  const link = !off && s.link && /^https?:\/\//.test(s.link) ? s.link : null;
  const details = [s.room ?? s.facilityName, s.as === "LEARNER" && s.trainerName ? `المدرّب: ${s.trainerName}` : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <View style={{ paddingVertical: sp[10], gap: sp[4], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.rule }}>
      <Pressable
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={`موعد ${s.courseName}، ${day} ${startTime}${off ? "، ملغاة" : ""}`}
        disabled={!onPress}
        onPress={onPress}
        style={{ gap: sp[4] }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
          <T variant="sm" weight="bold" style={{ flex: 1 }}>{day}</T>
          {off ? <Badge label="ملغاة" tone="rose" /> : null}
          <MonoLabel style={struck}>{`${startTime}–${endTime}`}</MonoLabel>
        </View>
        <T variant="body" weight="bold" numberOfLines={2} color={off ? "muted" : undefined} style={struck}>{`${s.courseCode} — ${s.courseName}`}</T>
        {s.topic ? <T variant="sm">{s.topic}</T> : null}
        {details ? <T variant="sm" color="muted">{details}</T> : null}
      </Pressable>
      {link ? (
        <View style={{ alignSelf: "flex-start" }}>
          <Button
            label="رابط اللقاء"
            kind="ghost"
            small
            accessibilityLabel={`رابط لقاء ${s.courseName} ${day}`}
            onPress={() => void Linking.openURL(link)}
          />
        </View>
      ) : null}
    </View>
  );
}

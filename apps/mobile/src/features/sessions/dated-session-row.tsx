/** One dated session on a schedule: its day, time, place, and the meeting link. */
import { Linking, Pressable, StyleSheet, View } from "react-native";
import type { MySession } from "@/api/sessions";
import { Button } from "@/components/ui/pressables";
import { MonoLabel, T } from "@/components/ui/text";
import { usePalette } from "@/design/theme";
import { sp } from "@/design/tokens";
import { shortDate, weekdayOf } from "@/lib/format";
import { sessionTimes } from "./dated";

export function DatedSessionRow({ session: s, today, onPress }: { session: MySession; today: string; onPress?: () => void }) {
  const p = usePalette();
  const { date, startTime, endTime } = sessionTimes(s);
  const day = `${date === today ? "اليوم" : weekdayOf(s.startsAt)} ${shortDate(s.startsAt)}`;
  const link = s.link && /^https?:\/\//.test(s.link) ? s.link : null;
  const details = [s.facilityName ?? s.room, s.as === "LEARNER" && s.trainerName ? `المدرّب: ${s.trainerName}` : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <View style={{ paddingVertical: sp[10], gap: sp[4], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.rule }}>
      <Pressable
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={`موعد ${s.courseName}، ${day} ${startTime}`}
        disabled={!onPress}
        onPress={onPress}
        style={{ gap: sp[4] }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: sp[8] }}>
          <T variant="sm" weight="bold" style={{ flex: 1 }}>{day}</T>
          <MonoLabel>{`${startTime}–${endTime}`}</MonoLabel>
        </View>
        <T variant="body" weight="bold" numberOfLines={2}>{`${s.courseCode} — ${s.courseName}`}</T>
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

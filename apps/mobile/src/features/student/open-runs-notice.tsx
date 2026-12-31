/** The way into self-enrolment (web OpenRunsNotice). Nothing for an institution that takes no applications. */
import { View } from "react-native";
import { router } from "expo-router";
import { Button } from "@/components/ui/pressables";
import { useMyApplications, useOpenRuns } from "./useOpenRuns";

export function OpenRunsNotice() {
  const runs = useOpenRuns();
  const mine = useMyApplications();
  if (!runs.data?.length && !mine.data?.length) return null;
  return (
    <View>
      <Button
        label="دورات تقبل طلبات التسجيل وطلباتي"
        kind="ghost"
        small
        onPress={() => router.push("/student/open-runs" as never)}
      />
    </View>
  );
}

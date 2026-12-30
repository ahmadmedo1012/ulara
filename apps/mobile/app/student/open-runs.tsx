import { Redirect } from "expo-router";

/** The app has no open-runs screen yet, and a rejection notice links here (the web page). */
export default function OpenRuns() {
  return <Redirect href="/student/dashboard" />;
}

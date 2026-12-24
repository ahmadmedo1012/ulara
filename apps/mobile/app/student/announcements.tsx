import { Redirect } from "expo-router";

/** Destination used by announcement notifications and push payloads. */
export default function StudentAnnouncements() {
  return <Redirect href={{ pathname: "/community", params: { tab: "announcements" } }} />;
}

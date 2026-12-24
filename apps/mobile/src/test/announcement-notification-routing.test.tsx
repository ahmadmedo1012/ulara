import { existsSync } from "node:fs";
import { join } from "node:path";
import type { ComponentType, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { fireEvent, renderRouter, waitFor } from "expo-router/testing-library";
import { studentApi } from "@/api/student";
import { socialApi } from "@/api/social";
import Community from "../../app/community";
import NotFound from "../../app/+not-found";
import StudentAlerts from "../../app/student/(tabs)/alerts";

jest.unmock("expo-router");

it("opens the student's global Community announcements after tapping a notification", async () => {
  const title = "إعلان جديد";
  const foundTitle = "إعلان تجريبي من الجامعة";
  const feed = jest.spyOn(studentApi, "notificationsCursor").mockResolvedValue({
    data: [{ id: "fixture-notification", type: "SYSTEM", title, createdAt: "2026-12-23T20:00:00Z",
      readAt: "2026-12-23T20:05:00Z", link: "/student/announcements" }],
    meta: { page: 1, limit: 30, total: 1, totalPages: 1, nextCursor: null, unread: 0 },
  });
  const announcements = jest.spyOn(socialApi, "announcements").mockResolvedValue([
    { id: "fixture-announcement", title: foundTitle, scope: "PLATFORM", publishedAt: "2026-12-23T20:00:00Z", pinned: false },
  ]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}><SafeAreaProvider>{children}</SafeAreaProvider></QueryClientProvider>
  );
  const routes: Record<string, ComponentType> = {
    "student/(tabs)/alerts": StudentAlerts, community: Community, "+not-found": NotFound,
  };
  if (existsSync(join(__dirname, "../../app/student/announcements.tsx"))) {
    routes["student/announcements"] = require("../../app/student/announcements").default;
  }
  const r = await renderRouter(routes, { initialUrl: "/student/alerts", wrapper });
  try {
    await fireEvent.press(await r.findByText(title));
    await r.findByText(foundTitle);
    expect(r.getPathname()).toBe("/community");
    expect(r.getSearchParams()).toMatchObject({ tab: "announcements" });
    expect(r.getByRole("tab", { name: "الإعلانات", selected: true })).toBeTruthy();
    expect(announcements).toHaveBeenCalledTimes(1);
    await fireEvent.press(r.getByRole("tab", { name: "الفعاليات" }));
    await waitFor(() => expect(r.getByRole("tab", { name: "الفعاليات", selected: true })).toBeTruthy());
    expect(r.getSearchParams()).toMatchObject({ tab: "events" });
  } finally {
    await r.unmount();
    client.clear();
    feed.mockRestore();
    announcements.mockRestore();
    jest.useRealTimers();
  }
});

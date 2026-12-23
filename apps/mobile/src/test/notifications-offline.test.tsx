import { act, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { studentApi } from "@/api/student";
import type { AppNotification } from "@/api/types";
import StudentAlerts from "../../app/student/(tabs)/alerts";

const inboxKey = ["notifications", "feed", "cursor", 30, null] as const;
const emptyTitle = "لا توجد تنبيهات";
const offlineTitle = "أنت غير متصل بالإنترنت";
const noticeTitle = "تنبيه تجريبي موجود بالفعل";
const item: AppNotification = {
  id: "fixture-notice",
  title: noticeTitle,
  createdAt: "2026-12-23T20:00:00Z",
  type: "ACADEMIC",
  readAt: "2026-12-23T20:10:00Z",
};
const meta = { page: 1, limit: 30, totalPages: 1, total: 1, nextCursor: null, unread: 0 };

async function mount(cached?: AppNotification[]) {
  onlineManager.setOnline(false);
  const spy = jest.spyOn(studentApi, "notificationsCursor").mockResolvedValue({ data: [item], meta });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(["push", "permission"], "undetermined");
  if (cached !== undefined) client.setQueryData(inboxKey, {
    pages: [{ rows: cached, meta: { ...meta, total: cached.length } }], pageParams: [""],
  });
  const route = await render(<QueryClientProvider client={client}><SafeAreaProvider><StudentAlerts /></SafeAreaProvider></QueryClientProvider>);
  return { client, route, spy, dispose: async () => {
    await route.unmount();
    client.clear();
    spy.mockRestore();
    onlineManager.setOnline(true);
  } };
}

it("shows the offline state until the cold inbox loads its notification on reconnect", async () => {
  const { client, route, spy, dispose } = await mount();
  try {
    await waitFor(() => expect(client.getQueryState(inboxKey)).toMatchObject({ status: "pending", fetchStatus: "paused", data: undefined }));
    expect(route.getByText(offlineTitle)).toBeTruthy();
    expect(route.queryByText(emptyTitle)).toBeNull();
    expect(route.getByText("الإشعارات")).toBeTruthy();
    expect(route.getByRole("button", { name: "تفعيل الإشعارات" })).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
    await act(async () => onlineManager.setOnline(true));
    await route.findByText(noticeTitle);
    expect(route.queryByText(emptyTitle)).toBeNull();
    expect(route.queryByText(offlineTitle)).toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
  } finally { await dispose(); }
});

it("preserves a confirmed empty cached inbox while offline", async () => {
  const { client, route, spy, dispose } = await mount([]);
  try {
    expect(client.getQueryState(inboxKey)).toMatchObject({ status: "success", fetchStatus: "paused" });
    expect(route.getByText(emptyTitle)).toBeTruthy();
    expect(route.queryByText(offlineTitle)).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  } finally { await dispose(); }
});

it("preserves cached notification rows while offline", async () => {
  const { client, route, spy, dispose } = await mount([item]);
  try {
    expect(client.getQueryState(inboxKey)).toMatchObject({ status: "success", fetchStatus: "paused" });
    await route.findByText(noticeTitle);
    expect(route.queryByText(emptyTitle)).toBeNull();
    expect(route.queryByText(offlineTitle)).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  } finally { await dispose(); }
});

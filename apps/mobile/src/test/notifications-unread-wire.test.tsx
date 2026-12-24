import { act, render, renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { getPaged } from "@/api/client";
import type { AppNotification } from "@/api/types";
import { AppTopBar } from "@/components/shell/AppTopBar";
import { RoleSideRail } from "@/components/shell/SideRail";
import { RoleTabBar } from "@/components/shell/TabBar";
import { ROLE_TABS } from "@/components/shell/roleTabs";
import { useMarkRead, useUnreadCount } from "@/hooks/useNotifications";
import { clearPushBadge } from "@/lib/push";

jest.mock("@/lib/push", () => ({ clearPushBadge: jest.fn(async () => undefined) }));

const key = ["notifications", "unread"] as const;
const notice = { id: "n1", title: "تنبيه تجريبي", createdAt: "2026-12-23T20:00:00Z", readAt: null };
const unreadEnvelope = (unread: number) => ({
  data: [notice], meta: { page: 1, limit: 1, total: 7, totalPages: 7, unread },
});

function response(body: unknown): Response {
  return {
    ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function setup() {
  const client = new QueryClient({ defaultOptions: {
    queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity },
  } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const fetch = jest.mocked(globalThis.fetch);
  const prior = fetch.getMockImplementation();
  return { client, wrapper, fetch, clean() { client.clear(); fetch.mockImplementation(prior!); } };
}

it("uses meta.unread in the real top bar, role tab bar, and side rail", async () => {
  const { client, wrapper, fetch, clean } = setup();
  fetch.mockImplementation(async (input) => {
    if (!String(input).includes("/notifications")) throw new Error("Unexpected fixture request");
    return response(unreadEnvelope(7));
  });
  const state = { index: 0, routes: ROLE_TABS.STUDENT.map(({ name }) => ({ key: name, name })) };
  const navigateToTab = jest.fn();
  const r = await render(
    <SafeAreaProvider>
      <AppTopBar alertsPath="/student/alerts" />
      <RoleTabBar state={state} role="STUDENT" navigateToTab={navigateToTab} />
      <RoleSideRail state={state} role="STUDENT" navigateToTab={navigateToTab} />
    </SafeAreaProvider>,
    { wrapper },
  );
  try {
    await waitFor(() => expect(client.getQueryState(key)?.status).toBe("success"));
    expect((await getPaged<AppNotification>("/notifications", { limit: 1 })).meta.unread).toBe(7);
    expect(client.getQueryData(key)).toBe(7);
    expect(await r.findByRole("button", { name: "الإشعارات — 7 غير مقروءة" })).toBeTruthy();
    expect(r.getAllByLabelText("7 إشعارات غير مقروءة")).toHaveLength(2);
    expect(r.getAllByText("7", { includeHiddenElements: true })).toHaveLength(3);
  } finally { await r.unmount(); clean(); }
});

it.each([7, 1])("clears the OS badge only when reading the last unread notification, from %i unread", async (initialUnread) => {
  const { wrapper, fetch, clean } = setup();
  const clear = jest.mocked(clearPushBadge);
  clear.mockClear();
  let serverUnread = initialUnread;
  fetch.mockImplementation(async (input, opts) => {
    const url = String(input);
    if (url.includes("/notifications/n1/read") && opts?.method === "PATCH") {
      serverUnread -= 1;
      return response({ data: { ...notice, readAt: "2026-12-24T00:00:00Z" } });
    }
    if (url.includes("/notifications") && opts?.method === "GET") return response(unreadEnvelope(serverUnread));
    throw new Error("Unexpected fixture request");
  });
  const r = await renderHook(() => ({ count: useUnreadCount(), read: useMarkRead() }), { wrapper });
  try {
    await waitFor(() => expect(r.result.current.count.data).toBeDefined());
    expect(r.result.current.count.data).toBe(initialUnread);
    await act(async () => { await r.result.current.read.mutateAsync("n1"); });
    expect(serverUnread).toBe(initialUnread - 1);
    await waitFor(() => expect(r.result.current.count.data).toBe(initialUnread - 1));
    expect(clear).toHaveBeenCalledTimes(initialUnread === 1 ? 1 : 0);
  } finally { await r.unmount(); clean(); }
});

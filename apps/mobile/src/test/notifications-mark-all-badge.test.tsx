import { act, renderHook, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import * as Notifications from "expo-notifications";
import { useMarkAllRead } from "@/hooks/useNotifications";
import { useSession } from "@/auth/session";
import type { AuthUser } from "@/api/types";

jest.mock("expo-notifications", () => ({ setBadgeCountAsync: jest.fn(async () => true) }));

const unreadKey = ["notifications", "unread"] as const;
function account(id: string) {
  return { id, role: "STUDENT" } as AuthUser;
}
function response(body: unknown, status = 200) {
  return { ok: status === 200, status, headers: { get: () => null }, text: async () => JSON.stringify(body) } as unknown as Response;
}

it.each([1, 0, null])("reconciles the launcher badge from remaining unread %s after mark-all", async (remaining) => {
  const originalSession = useSession.getState();
  useSession.setState({ user: account("fixture-a") });
  const client = new QueryClient({ defaultOptions: {
    queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity },
  } });
  client.setQueryData(unreadKey, 2);
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const setBadge = jest.mocked(Notifications.setBadgeCountAsync);
  setBadge.mockClear();
  const fetch = jest.mocked(globalThis.fetch);
  const prior = fetch.getMockImplementation();
  let updated = 0;
  let serverUnread = 2;
  let finish!: (reply: Response) => void;
  let postReplyDelivered = false;
  const pending = new Promise<Response>((resolve) => { finish = resolve; });
  const unreadRead = jest.fn();
  const failedCountBodyRead = jest.fn();
  fetch.mockImplementation(async (input, opts) => {
    const url = String(input);
    if (url.endsWith("/notifications/read-all") && opts?.method === "POST") {
      updated = serverUnread;
      serverUnread = 0;
      return pending;
    }
    if (url.includes("/notifications?") && opts?.method === "GET") {
      expect(postReplyDelivered).toBe(true);
      unreadRead();
      if (remaining === null) return { ...response(null, 503), text: async () => {
        failedCountBodyRead();
        return JSON.stringify({ error: { code: "INTERNAL", message: "fixture error" } });
      } };
      return response({ data: [], meta: { page: 1, limit: 1, total: serverUnread, totalPages: 1, unread: serverUnread } });
    }
    throw new Error("Unexpected fixture request");
  });
  const r = await renderHook(() => useMarkAllRead(), { wrapper });
  try {
    await act(async () => { r.result.current.mutate(); });
    await waitFor(() => expect(updated).toBe(2));
    expect(setBadge).not.toHaveBeenCalled();
    expect(unreadRead).not.toHaveBeenCalled();
    serverUnread = remaining ?? 0;
    postReplyDelivered = true;
    await act(async () => finish(response({ data: { updated } })));
    await waitFor(() => expect(r.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(unreadRead).toHaveBeenCalledTimes(1));
    if (remaining === null) {
      await waitFor(() => expect(failedCountBodyRead).toHaveBeenCalledTimes(1));
      expect(client.getQueryData(unreadKey)).toBe(2);
      expect(setBadge).not.toHaveBeenCalled();
    } else {
      await waitFor(() => expect(setBadge.mock.calls).toEqual([[remaining]]));
      expect(client.getQueryData(unreadKey)).toBe(remaining);
      if (remaining > 0) expect(setBadge).not.toHaveBeenCalledWith(0);
    }
  } finally {
    await r.unmount();
    client.clear();
    fetch.mockImplementation(prior!);
    useSession.setState(originalSession);
  }
});

it.each(["POST", "GET"] as const)("ignores old mark-all work when an account is replaced while %s is pending", async (held) => {
  const initialSession = useSession.getState();
  const client = new QueryClient({ defaultOptions: {
    queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity },
  } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const setBadge = jest.mocked(Notifications.setBadgeCountAsync);
  setBadge.mockClear();
  const cancel = jest.spyOn(client, "cancelQueries");
  const fetch = jest.mocked(globalThis.fetch);
  const prior = fetch.getMockImplementation();
  const posts = jest.fn();
  const reads = jest.fn();
  const countBodyRead = jest.fn();
  let finish!: (reply: Response) => void;
  const pending = new Promise<Response>((resolve) => { finish = resolve; });
  fetch.mockImplementation(async (input, opts) => {
    const url = String(input);
    if (url.endsWith("/notifications/read-all") && opts?.method === "POST") {
      posts();
      return held === "POST" ? pending : response({ data: { updated: 2 } });
    }
    if (url.includes("/notifications?") && opts?.method === "GET") {
      reads();
      return held === "GET" ? pending : response({ data: [], meta: { unread: 8 } });
    }
    throw new Error("Unexpected fixture request");
  });
  useSession.setState({ user: account("fixture-a") });
  const epoch = useSession.getState().sessionEpoch;
  client.setQueryData(unreadKey, 2);
  const r = await renderHook(() => useMarkAllRead(), { wrapper });
  try {
    await act(async () => { r.result.current.mutate(); });
    await waitFor(() => expect(posts).toHaveBeenCalledTimes(1));
    if (held === "GET") await waitFor(() => expect(reads).toHaveBeenCalledTimes(1));
    await act(async () => {
      useSession.getState().setSession(account("fixture-b"), "fixture-token");
      client.setQueryData(unreadKey, 8);
    });
    expect(useSession.getState().sessionEpoch).toBe(epoch);
    expect(useSession.getState().user?.id).toBe("fixture-b");
    await act(async () => {
      if (held === "POST") finish(response({ data: { updated: 2 } }));
      else finish({ ...response(null), text: async () => {
        countBodyRead();
        return JSON.stringify({ data: [], meta: { unread: 1 } });
      } });
    });
    await waitFor(() => expect(r.result.current.isSuccess).toBe(true));
    if (held === "POST") {
      expect(cancel).not.toHaveBeenCalled();
      expect(reads).not.toHaveBeenCalled();
    } else {
      expect(countBodyRead).toHaveBeenCalledTimes(1);
      expect(reads).toHaveBeenCalledTimes(1);
    }
    expect(client.getQueryData(unreadKey)).toBe(8);
    expect(setBadge).not.toHaveBeenCalled();
  } finally {
    await r.unmount();
    client.clear();
    fetch.mockImplementation(prior!);
    useSession.setState(initialSession);
  }
});

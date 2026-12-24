import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking } from "react-native";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { liveApi } from "@/api/live";
import type { LiveSession } from "@/api/types";
import { toast } from "@/components/ui/toast";
import LiveScreen from "../../app/student/live";

const key = ["live", "sessions", null] as const;
function session(id: string, title: string, status: string, startsInMins: number): LiveSession {
  return { id, title, status, offeringId: "fixture-course", scheduledAt: new Date(Date.now() + startsInMins * 60_000).toISOString(),
    joinUrl: `https://fixture.invalid/${id}` };
}

function setup() {
  const client = new QueryClient({ defaultOptions: {
    queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity },
  } });
  function tree(show = true) {
    return <QueryClientProvider client={client}><SafeAreaProvider>{show ? <LiveScreen /> : null}</SafeAreaProvider></QueryClientProvider>;
  }
  return { client, tree };
}

afterEach(() => {
  onlineManager.setOnline(true);
  toast.hideAll();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

const offlineMessage = "لا يمكن الانضمام دون اتصال بالإنترنت.";

beforeEach(() => {
  jest.spyOn(jest.requireMock<typeof import("expo-router")>("expo-router"), "useFocusEffect").mockImplementation((callback) => { useEffect(callback, [callback]); });
});

it("rejects joining from a cached offline row and does not resume it after leaving", async () => {
  onlineManager.setOnline(false);
  const { client, tree } = setup();
  const live = session("live", "جلسة البث التجريبية", "LIVE", 0);
  client.setQueryData(key, [live]);
  jest.spyOn(liveApi, "sessions").mockResolvedValue([live]);
  const join = jest.spyOn(liveApi, "join").mockResolvedValue({ session: live, attendanceRecorded: true });
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const error = jest.spyOn(toast, "error");
  const r = await render(tree());
  try {
    await fireEvent.press(await r.findByRole("button", { name: `انضمام إلى ${live.title}` }));
    expect(error).toHaveBeenCalledWith(offlineMessage, "تعذّر الانضمام");
    expect(join).not.toHaveBeenCalled();
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    await r.rerender(tree(false));
    await act(async () => { onlineManager.setOnline(true); await client.resumePausedMutations(); });
    expect(join).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  } finally { await r.unmount(); client.clear(); }
});

it("rejects a connection loss between the press and the transport without queuing a resume", async () => {
  const { client, tree } = setup();
  const live = session("live", "جلسة لتجربة انقطاع الاتصال", "LIVE", 0);
  jest.spyOn(liveApi, "sessions").mockResolvedValue([live]);
  const join = jest.spyOn(liveApi, "join").mockResolvedValue({ session: live, attendanceRecorded: true });
  const error = jest.spyOn(toast, "error");
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const r = await render(tree());
  try {
    const button = await r.findByRole("button", { name: `انضمام إلى ${live.title}` });
    const online = jest.spyOn(onlineManager, "isOnline");
    // The press sees online; the next transport guard sees offline.
    online.mockReturnValueOnce(true).mockReturnValue(false);
    await fireEvent.press(button);
    await waitFor(() => expect(error).toHaveBeenCalledWith(offlineMessage, "تعذّر الانضمام"));
    expect(join).not.toHaveBeenCalled();
    expect(client.getMutationCache().getAll().some((m) => m.state.isPaused)).toBe(false);
    online.mockRestore();
    await act(async () => { await client.resumePausedMutations(); });
    expect(join).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  } finally { await r.unmount(); client.clear(); }
});

it.each([true, false])("joins online once and opens the room only while its route is still present: %s", async (stay) => {
  const { client, tree } = setup();
  const live = session("live", "جلسة لاختبار الاستجابة المتأخرة", "LIVE", 0);
  jest.spyOn(liveApi, "sessions").mockResolvedValue([live]);
  let finish!: (reply: Awaited<ReturnType<typeof liveApi.join>>) => void;
  const pending = new Promise<Awaited<ReturnType<typeof liveApi.join>>>((resolve) => { finish = resolve; });
  const join = jest.spyOn(liveApi, "join").mockReturnValue(pending);
  const success = jest.spyOn(toast, "success");
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const r = await render(tree());
  try {
    await fireEvent.press(await r.findByRole("button", { name: `انضمام إلى ${live.title}` }));
    await waitFor(() => expect(join.mock.calls).toEqual([[live.id]]));
    if (!stay) await r.rerender(tree(false));
    await act(async () => finish({ session: live, attendanceRecorded: true }));
    await waitFor(() => expect(client.getMutationCache().getAll()[0]?.state.status).toBe("success"));
    if (stay) {
      expect(open.mock.calls).toEqual([[live.joinUrl]]);
      expect(success).toHaveBeenCalledTimes(1);
    } else {
      expect(open).not.toHaveBeenCalled();
      expect(success).not.toHaveBeenCalled();
    }
  } finally { await r.unmount(); client.clear(); }
});

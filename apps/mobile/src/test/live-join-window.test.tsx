import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { liveApi } from "@/api/live";
import type { LiveSession } from "@/api/types";
import { toast } from "@/components/ui/toast";
import LiveScreen from "../../app/student/live";

const OPEN_HINT = "باب الانضمام مفتوح — يبدأ البث عند الموعد.";
const MINUTE = 60_000;
const queryKey = ["live", "sessions", null] as const;

function session(id: string, status: LiveSession["status"], fromNowMs: number): LiveSession {
  return {
    id, title: `جلسة ${id}`, status, offeringId: "fixture-course",
    scheduledAt: new Date(Date.now() + fromNowMs).toISOString(),
    joinUrl: `https://fixture.invalid/${id}`,
  };
}

async function mount(sessions: LiveSession[]) {
  const client = new QueryClient({ defaultOptions: {
    queries: { retry: false, staleTime: Infinity }, mutations: { retry: false },
  } });
  client.setQueryData(queryKey, sessions);
  const feed = jest.spyOn(liveApi, "sessions").mockResolvedValue(sessions);
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><LiveScreen /></SafeAreaProvider></QueryClientProvider>,
  );
  const joinButton = (s: LiveSession) => ui.queryByRole("button", { name: `انضمام إلى ${s.title}` });
  const close = async () => { await ui.unmount(); client.clear(); };
  return { ui, joinButton, feed, close };
}

afterEach(() => {
  toast.hideAll();
  jest.restoreAllMocks();
  jest.clearAllMocks();
  jest.useRealTimers();
});

it("joins an eligible scheduled session through the same attendance route, but not a later, ended or cancelled session", async () => {
  const soon = session("قريبة", "SCHEDULED", 5 * MINUTE);
  const later = session("لاحقة", "SCHEDULED", 30 * MINUTE);
  const live = session("مباشرة", "LIVE", 0);
  const ended = session("منتهية", "ENDED", 0);
  const cancelled = session("ملغاة", "CANCELLED", 0);
  const join = jest.spyOn(liveApi, "join").mockResolvedValue({ session: soon, attendanceRecorded: true });
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  const { ui, joinButton, close } = await mount([soon, later, live, ended, cancelled]);
  try {
    expect(ui.getByText(OPEN_HINT)).toBeTruthy();
    expect(joinButton(live)).toBeEnabled();
    for (const blocked of [later, ended, cancelled]) {
      expect(ui.getByText(blocked.title)).toBeTruthy();
      expect(joinButton(blocked)).toBeNull();
    }
    expect(joinButton(soon)).toBeEnabled();
    await fireEvent.press(joinButton(soon)!);
    await waitFor(() => expect(open.mock.calls).toEqual([[soon.joinUrl]]));
    expect(join.mock.calls).toEqual([[soon.id]]);
  } finally { await close(); }
});

it("opens scheduled rows exactly at successive boundaries without a new feed response", async () => {
  jest.useFakeTimers({ doNotFake: ["setImmediate", "queueMicrotask"] });
  const first = session("أولى", "SCHEDULED", 10 * MINUTE + 2_000);
  const second = session("ثانية", "SCHEDULED", 10 * MINUTE + 4_000);
  const { ui, joinButton, feed, close } = await mount([first, second]);
  try {
    expect(joinButton(first)).toBeNull();
    expect(joinButton(second)).toBeNull();
    expect(ui.queryByText(OPEN_HINT)).toBeNull();
    await act(async () => { await jest.advanceTimersByTimeAsync(1_999); });
    expect(joinButton(first)).toBeNull();
    expect(joinButton(second)).toBeNull();
    await act(async () => { await jest.advanceTimersByTimeAsync(1); });
    expect(feed).not.toHaveBeenCalled();
    expect(ui.getByText(OPEN_HINT)).toBeTruthy();
    expect(joinButton(first)).toBeEnabled();
    expect(joinButton(second)).toBeNull();
    await act(async () => { await jest.advanceTimersByTimeAsync(2_000); });
    expect(feed).not.toHaveBeenCalled();
    expect(ui.getAllByText(OPEN_HINT)).toHaveLength(2);
    expect(joinButton(second)).toBeEnabled();
  } finally { await close(); }
});

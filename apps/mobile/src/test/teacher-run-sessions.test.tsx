/** A provider trainer takes attendance on the dated session, never on a date sheet for that day. */
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useNavigation } from "expo-router";
import { teacherApi, type RunSession } from "@/api/teacher";
import { RunSessionList } from "@/features/teacher/run-sessions";
import { toast } from "@/components/ui/toast";
import Attendance from "../../app/teacher/attendance";

jest.mock("@/hooks/useInstitutionScope", () => ({ useInstitutionScope: () => null }));

const offering = { id: "off1", term: "دورة", course: { id: "c1", name: "الإسعاف", code: "FA1" } };
const session = (startsAt: string): RunSession => ({
  id: "ses1", startsAt, endsAt: startsAt, room: "قاعة 2", link: null, topic: null,
  cancelledAt: null, trainer: null, facility: null,
});

afterEach(() => {
  toast.hideAll();
  jest.restoreAllMocks();
});

async function open(startsAt: string, runs?: () => Promise<RunSession[]>) {
  jest.spyOn(teacherApi, "offerings").mockResolvedValue([offering] as never);
  jest.spyOn(teacherApi, "students").mockResolvedValue([{ studentId: "s1", name: "آمنة" }] as never);
  jest.spyOn(teacherApi, "attendanceSessions").mockResolvedValue([]);
  jest.spyOn(teacherApi, "substituteSessions").mockResolvedValue([]);
  jest.spyOn(teacherApi, "runSessions").mockImplementation(runs ?? (async () => [session(startsAt)]));
  jest.spyOn(teacherApi, "sessionRoll").mockResolvedValue([
    { studentId: "s1", name: "آمنة", status: null },
    { studentId: "s2", name: "سالم", status: null },
  ]);
  const dateSheet = jest.spyOn(teacherApi, "attendance").mockResolvedValue({});
  const save = jest.spyOn(teacherApi, "saveSessionRoll").mockResolvedValue({ count: 1 });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider><Attendance /></SafeAreaProvider>
    </QueryClientProvider>,
  );
  return { ui, save, dateSheet, close: async () => { await ui.unmount(); client.clear(); } };
}

it("offers no date sheet on a session day and saves only the marked trainees", async () => {
  const started = new Date(Date.now() - 60_000).toISOString();
  const { ui, save, dateSheet, close } = await open(started);
  try {
    // The ordinary roster is hidden on session days; open the roll call first.
    await fireEvent.changeText(await ui.findByDisplayValue(/^\d{4}-\d{2}-\d{2}$/), started.slice(0, 10));
    await ui.findByText("الحضور من الجلسة");
    expect(ui.queryByRole("button", { name: "حفظ السجلّ" })).toBeNull();
    await fireEvent.press(await ui.findByRole("button", { name: /^حضور جلسة/ }));
    await ui.findByText("آمنة");
    await fireEvent.press(await ui.findByRole("button", { name: "حضور آمنة: غائب" }));
    await fireEvent.press(ui.getByRole("button", { name: "حفظ الحضور" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith("off1", "ses1", [{ studentId: "s1", status: "ABSENT" }]));
    expect(dateSheet).not.toHaveBeenCalled();
  } finally {
    await close();
  }
});

it("does not open a roll call before the session", async () => {
  const { ui, close } = await open("2099-01-01T09:00:00.000Z");
  try {
    await ui.findByText("لم تبدأ بعد");
    expect(ui.queryByRole("button", { name: /^حضور جلسة/ })).toBeNull();
    // Other days keep the ordinary sheet.
    ui.getByRole("button", { name: "حفظ السجلّ" });
  } finally {
    await close();
  }
});

it("offers no date sheet until the sessions are read", async () => {
  const { ui, close } = await open("", () => new Promise(() => {}));
  try {
    await ui.findByDisplayValue(/^\d{4}-\d{2}-\d{2}$/);
    await waitFor(() => expect(teacherApi.students).toHaveBeenCalled());
    expect(ui.queryByText("آمنة")).toBeNull();
    expect(ui.queryByRole("button", { name: "حفظ السجلّ" })).toBeNull();
  } finally {
    await close();
  }
});

it("offers no date sheet when the sessions cannot be read, and retries", async () => {
  let fail = true;
  const { ui, close } = await open("", async () => {
    if (fail) throw new Error("offline");
    return [];
  });
  try {
    await ui.findByText("تعذَّر التحقّق من الجلسات");
    expect(ui.queryByRole("button", { name: "حفظ السجلّ" })).toBeNull();
    fail = false;
    await fireEvent.press(ui.getByRole("button", { name: /إعادة المحاولة/ }));
    await ui.findByRole("button", { name: "حفظ السجلّ" });
    await ui.findByText("آمنة");
  } finally {
    await close();
  }
});

it("lists a substitute session for a trainer with no course of their own", async () => {
  jest.spyOn(teacherApi, "offerings").mockResolvedValue([]);
  jest.spyOn(teacherApi, "substituteSessions").mockResolvedValue([
    { ...session(new Date(Date.now() - 60_000).toISOString()), offeringId: "other", courseName: "السلامة" },
  ]);
  const roll = jest.spyOn(teacherApi, "sessionRoll").mockResolvedValue([]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider><Attendance /></SafeAreaProvider>
    </QueryClientProvider>,
  );
  try {
    await fireEvent.press(await ui.findByRole("button", { name: /^حضور جلسة السلامة/ }));
    await waitFor(() => expect(roll).toHaveBeenCalledWith("other", "ses1"));
  } finally {
    await ui.unmount();
    client.clear();
  }
});

it("asks before leaving a roll call with unsaved marks", async () => {
  const { ui, save, close } = await open(new Date(Date.now() - 60_000).toISOString());
  try {
    await fireEvent.press(await ui.findByRole("button", { name: /^حضور جلسة/ }));
    // Nothing marked: back just leaves.
    await fireEvent.press(await ui.findByRole("button", { name: "رجوع إلى الجلسات" }));
    await fireEvent.press(await ui.findByRole("button", { name: /^حضور جلسة/ }));
    await fireEvent.press(await ui.findByRole("button", { name: "حضور آمنة: غائب" }));
    const { setOptions } = useNavigation();
    expect(setOptions).toHaveBeenLastCalledWith({ gestureEnabled: false });
    await fireEvent.press(ui.getByRole("button", { name: "رجوع إلى الجلسات" }));
    await fireEvent.press(await ui.findByRole("button", { name: "متابعة التسجيل" }));
    ui.getByRole("button", { name: "حفظ الحضور" });
    await fireEvent.press(ui.getByRole("button", { name: "رجوع إلى الجلسات" }));
    await fireEvent.press(await ui.findByRole("button", { name: "خروج دون حفظ" }));
    await ui.findByRole("button", { name: /^حضور جلسة/ });
    expect(setOptions).toHaveBeenLastCalledWith({ gestureEnabled: true });
    expect(save).not.toHaveBeenCalled();
  } finally {
    await close();
  }
});

it("lists today first and opens the roll call while on screen", async () => {
  jest.useFakeTimers({ now: new Date("2026-03-09T08:29:30Z") });
  try {
    const at = (id: string, startsAt: string) => ({ ...session(startsAt), id, topic: id });
    const ui = await render(
      <RunSessionList
        onRoll={() => {}}
        sessions={[at("أمس", "2026-03-08T09:00:00Z"), at("اليوم", "2026-03-09T09:00:00Z")]}
      />,
    );
    const topics = ui.getAllByText(/حتى/).map((n) => /اليوم|أمس/.exec(String(n.props.children))?.[0]);
    expect(topics).toEqual(["اليوم", "أمس"]);
    expect(ui.getAllByRole("button")).toHaveLength(1);
    await act(async () => { jest.advanceTimersByTime(60_000); });
    expect(ui.getAllByRole("button")).toHaveLength(2);
    await ui.unmount();
  } finally {
    jest.useRealTimers();
  }
});

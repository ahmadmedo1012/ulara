import { act, render } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { learningApi } from "@/api/learning";
import type { EnrollmentRow } from "@/api/types";
import ScheduleScreen from "../../app/student/schedule";

const key = ["enrollments", "me", null] as const;
const offlineTitle = "أنت غير متصل بالإنترنت";
const emptyTitle = "لا يوجد جدول مسجّل";

async function mount(cache?: EnrollmentRow[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (cache) client.setQueryData(key, cache);
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><ScheduleScreen /></SafeAreaProvider></QueryClientProvider>,
  );
  const close = async () => { await ui.unmount(); client.clear(); };
  return { ui, close };
}

afterEach(() => {
  onlineManager.setOnline(true);
  jest.restoreAllMocks();
});

it("shows offline instead of a false empty on cold open, then shows confirmed empty after reconnect", async () => {
  onlineManager.setOnline(false);
  const enrollments = jest.spyOn(learningApi, "enrollments").mockResolvedValue([]);
  const { ui, close } = await mount();
  try {
    expect(ui.getByText(offlineTitle)).toBeTruthy();
    expect(ui.queryByText(emptyTitle)).toBeNull();
    expect(enrollments).not.toHaveBeenCalled();
    await act(async () => onlineManager.setOnline(true));
    expect(await ui.findByText(emptyTitle)).toBeTruthy();
    expect(ui.queryByText(offlineTitle)).toBeNull();
    expect(enrollments).toHaveBeenCalledTimes(1);
  } finally { await close(); }
});

it("keeps a cached schedule visible while offline without another fetch", async () => {
  onlineManager.setOnline(false);
  const enrollments = jest.spyOn(learningApi, "enrollments").mockResolvedValue([]);
  const courseName = "علم البيانات التجريبي";
  const { ui, close } = await mount([{
    id: "fixture-enrollment", progressPct: 0,
    offering: {
      id: "fixture-offering", term: "fixture-term", course: { id: "fixture-course", code: "CS 101", name: courseName },
      schedule: [{ id: "fixture-slot", dayOfWeek: 2, startTime: "10:00", endTime: "11:00", room: "A1" }],
    },
  }]);
  try {
    expect(ui.getByText(courseName, { exact: false })).toBeTruthy();
    expect(ui.queryByText(offlineTitle)).toBeNull();
    expect(ui.queryByText(emptyTitle)).toBeNull();
    expect(enrollments).not.toHaveBeenCalled();
  } finally { await close(); }
});

it("preserves the known empty copy for a cached confirmed empty schedule", async () => {
  onlineManager.setOnline(false);
  const enrollments = jest.spyOn(learningApi, "enrollments").mockResolvedValue([]);
  const { ui, close } = await mount([]);
  try {
    expect(ui.getByText(emptyTitle)).toBeTruthy();
    expect(ui.queryByText(offlineTitle)).toBeNull();
    expect(enrollments).not.toHaveBeenCalled();
  } finally { await close(); }
});

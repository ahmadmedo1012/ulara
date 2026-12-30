/** The roll call starts from the saved session and cannot save before reading it. */
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { teacherApi } from "@/api/teacher";
import { toast } from "@/components/ui/toast";
import Attendance from "../../app/teacher/attendance";

jest.mock("@/hooks/useInstitutionScope", () => ({ useInstitutionScope: () => null }));

const offering = { id: "off1", term: "2026-FALL", course: { id: "c1", name: "شبكات", code: "CS301" } };
const student = { studentId: "s1", name: "آمنة العبيدي", universityId: "2026001" };

afterEach(() => {
  onlineManager.setOnline(true);
  toast.hideAll();
  jest.restoreAllMocks();
});

/** The app's own write defaults (setup.ts mocks the module for everything else). */
const appMutations = () =>
  (jest.requireActual("@/lib/queryClient") as typeof import("@/lib/queryClient")).queryClient.getDefaultOptions().mutations;

async function open() {
  jest.spyOn(teacherApi, "substituteSessions").mockResolvedValue([]);
  jest.spyOn(teacherApi, "runSessions").mockResolvedValue([]);
  jest.spyOn(teacherApi, "offerings").mockResolvedValue([offering] as never);
  jest.spyOn(teacherApi, "students").mockResolvedValue([student] as never);
  const save = jest.spyOn(teacherApi, "attendance").mockResolvedValue({});
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: appMutations() } });
  const ui = await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider><Attendance /></SafeAreaProvider>
    </QueryClientProvider>,
  );
  return { ui, save, close: async () => { await ui.unmount(); client.clear(); } };
}

it("shows the saved marks and sends them back with their notes", async () => {
  const today = new Date();
  const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  jest.spyOn(teacherApi, "attendanceSessions").mockResolvedValue([
    { date: `${day}T00:00:00.000Z`, topic: "الطبقة الثالثة", records: [{ studentId: "s1", status: "ABSENT", notes: "بلا عذر" }] },
  ]);
  const { ui, save, close } = await open();
  try {
    await fireEvent.press(await ui.findByRole("button", { name: "تحديث السجلّ" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith("off1", expect.objectContaining({
      topic: "الطبقة الثالثة",
      records: [{ studentId: "s1", status: "ABSENT", notes: "بلا عذر" }],
    })));
  } finally {
    await close();
  }
});

it("does not save while the saved sessions cannot be read", async () => {
  jest.spyOn(teacherApi, "attendanceSessions").mockRejectedValue(new Error("offline"));
  const { ui, save, close } = await open();
  try {
    await ui.findByText("آمنة العبيدي");
    await fireEvent.press(ui.getByRole("button", { name: "حفظ السجلّ" }));
    expect(save).not.toHaveBeenCalled();
  } finally {
    await close();
  }
});

it.each(["2026-12", "2026-02-30", "2026-12-5"])("does not save the unmatched date %s", async (typed) => {
  jest.spyOn(teacherApi, "attendanceSessions").mockResolvedValue([]);
  const { ui, save, close } = await open();
  try {
    await ui.findByText("آمنة العبيدي");
    await fireEvent.changeText(ui.getByDisplayValue(/^\d{4}-\d{2}-\d{2}$/), typed);
    await fireEvent.press(ui.getByRole("button", { name: "حفظ السجلّ" }));
    await ui.findByText("اكتب التاريخ بصيغة YYYY-MM-DD.");
    expect(save).not.toHaveBeenCalled();
  } finally {
    await close();
  }
});

it("sends an offline save at once and never replays it on reconnect", async () => {
  jest.spyOn(teacherApi, "attendanceSessions").mockResolvedValue([]);
  const { ui, save, close } = await open();
  try {
    const button = await ui.findByRole("button", { name: "حفظ السجلّ" });
    await ui.findByText("آمنة العبيدي");
    save.mockRejectedValue(new Error("offline"));
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(button);
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await act(async () => onlineManager.setOnline(true));
    expect(save).toHaveBeenCalledTimes(1);
  } finally {
    await close();
  }
});

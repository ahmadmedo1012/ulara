/** A grade pressed offline is sent at once, never replayed onto whoever is on screen later. */
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { teacherApi } from "@/api/teacher";
import { toast } from "@/components/ui/toast";
import Grades from "../../app/teacher/grades";
import Assignments from "../../app/teacher/assignments";

jest.mock("@/hooks/useInstitutionScope", () => ({ useInstitutionScope: () => null }));

/** The app's own write defaults (setup.ts mocks the module for everything else). */
const appMutations = () =>
  (jest.requireActual("@/lib/queryClient") as typeof import("@/lib/queryClient")).queryClient.getDefaultOptions().mutations;

afterEach(() => {
  onlineManager.setOnline(true);
  toast.hideAll();
  jest.restoreAllMocks();
});

async function mount(screen: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: appMutations() } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider>{screen}</SafeAreaProvider></QueryClientProvider>,
  );
  return { ui, close: async () => { await ui.unmount(); client.clear(); } };
}

it("semester grade: one send, for the student that was on screen", async () => {
  jest.spyOn(teacherApi, "offerings").mockResolvedValue([{ id: "off1", term: "T", course: { id: "c1", name: "N", code: "C1" } }] as never);
  jest.spyOn(teacherApi, "students").mockResolvedValue([
    { studentId: "s1", name: "آمنة", universityId: "1" },
    { studentId: "s2", name: "سالم", universityId: "2" },
  ] as never);
  jest.spyOn(teacherApi, "grades").mockResolvedValue([]);
  const save = jest.spyOn(teacherApi, "upsertGrades").mockRejectedValue(new Error("offline"));
  const { ui, close } = await mount(<Grades />);
  try {
    await fireEvent.changeText(await ui.findByLabelText("درجة آمنة"), "80");
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(ui.getByRole("button", { name: "حفظ والتالي" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await fireEvent.press(ui.getByRole("button", { name: "التالي" }));
    await act(async () => onlineManager.setOnline(true));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith("off1", [expect.objectContaining({ studentId: "s1", score: 80 })]);
  } finally {
    await close();
  }
});

it("semester grade: a late reply leaves the next student's draft alone", async () => {
  jest.spyOn(teacherApi, "offerings").mockResolvedValue([{ id: "off1", term: "T", course: { id: "c1", name: "N", code: "C1" } }] as never);
  jest.spyOn(teacherApi, "students").mockResolvedValue([
    { studentId: "s1", name: "آمنة", universityId: "1" },
    { studentId: "s2", name: "سالم", universityId: "2" },
  ] as never);
  jest.spyOn(teacherApi, "grades").mockResolvedValue([]);
  let reply = () => {};
  const save = jest.spyOn(teacherApi, "upsertGrades").mockImplementation(
    () => new Promise((resolve) => { reply = () => resolve([] as never); }),
  );
  const { ui, close } = await mount(<Grades />);
  try {
    await fireEvent.changeText(await ui.findByLabelText("درجة آمنة"), "80");
    await fireEvent.press(ui.getByRole("button", { name: "حفظ والتالي" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await fireEvent.press(ui.getByRole("button", { name: "التالي" }));
    await fireEvent.changeText(ui.getByLabelText("درجة سالم"), "60");
    await act(async () => reply());
    expect(ui.getByLabelText("درجة سالم").props.value).toBe("60");
  } finally {
    await close();
  }
});

it("submission grade: one send, for the submission that was open", async () => {
  jest.spyOn(teacherApi, "offerings").mockResolvedValue([{ id: "off1", term: "T", course: { id: "c1", name: "N", code: "C1" } }] as never);
  jest.spyOn(teacherApi, "assignments").mockResolvedValue([]);
  const row = (id: string, firstName: string) => ({ id, student: { firstName, lastName: "" }, assignment: { title: "واجب", maxScore: 100 } });
  jest.spyOn(teacherApi, "pendingSubmissions").mockResolvedValue([row("sub1", "آمنة"), row("sub2", "سالم")] as never);
  const save = jest.spyOn(teacherApi, "gradeSubmission").mockRejectedValue(new Error("offline"));
  const { ui, close } = await mount(<Assignments />);
  try {
    await fireEvent.press(await ui.findByLabelText("تصحيح تسليم آمنة"));
    await fireEvent.changeText(ui.getByLabelText("الدرجة"), "70");
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(ui.getByRole("button", { name: "حفظ الدرجة" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await fireEvent.press(ui.getByLabelText("تصحيح تسليم سالم"));
    await act(async () => onlineManager.setOnline(true));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith("sub1", expect.objectContaining({ grade: 70 }));
  } finally {
    await close();
  }
});

it("submission grade: a late reply leaves the next sheet open", async () => {
  jest.spyOn(teacherApi, "offerings").mockResolvedValue([]);
  jest.spyOn(teacherApi, "assignments").mockResolvedValue([]);
  const row = (id: string, firstName: string) => ({ id, student: { firstName, lastName: "" }, assignment: { title: "واجب", maxScore: 100 } });
  jest.spyOn(teacherApi, "pendingSubmissions").mockResolvedValue([row("sub1", "آمنة"), row("sub2", "سالم")] as never);
  let reply = () => {};
  const save = jest.spyOn(teacherApi, "gradeSubmission").mockImplementation(
    () => new Promise((resolve) => { reply = () => resolve({} as never); }),
  );
  const { ui, close } = await mount(<Assignments />);
  try {
    await fireEvent.press(await ui.findByLabelText("تصحيح تسليم آمنة"));
    await fireEvent.changeText(ui.getByLabelText("الدرجة"), "70");
    await fireEvent.press(ui.getByRole("button", { name: "حفظ الدرجة" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await fireEvent.press(ui.getByLabelText("تصحيح تسليم سالم"));
    await fireEvent.changeText(ui.getByLabelText("الدرجة"), "55");
    await act(async () => reply());
    expect(ui.getByLabelText("الدرجة").props.value).toBe("55");
  } finally {
    await close();
  }
});

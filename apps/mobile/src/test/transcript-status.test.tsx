/** The curriculum transcript badge follows the job until it ends (web parity). */
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { learningApi } from "@/api/learning";
import { teacherApi } from "@/api/teacher";
import Curriculum from "../../app/teacher/curriculum";

jest.mock("@/hooks/useInstitutionScope", () => ({
  ...jest.requireActual("@/hooks/useInstitutionScope"),
  useInstitutionScope: () => "i1",
}));
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const row = { id: "l1", offeringId: "o1", title: "مقدمة", ordinal: 1, videoUrl: "/v.mp4", transcriptStatus: "QUEUED" };

async function open(replies: { transcriptStatus: string; transcriptError?: string | null }[], lectureRow = row) {
  jest.spyOn(teacherApi, "offerings").mockResolvedValue([{ id: "o1", term: "t", course: { id: "c1", code: "CS1", name: "x" } }] as never);
  const list = jest.spyOn(learningApi, "lectures").mockResolvedValue([lectureRow] as never);
  const lecture = jest.spyOn(learningApi, "lecture").mockResolvedValue(lectureRow as never);
  const status = jest.spyOn(learningApi, "transcriptStatus");
  replies.forEach((r) => status.mockResolvedValueOnce(r));
  status.mockResolvedValue(replies[replies.length - 1]!);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const ui = await render(<QueryClientProvider client={client}><SafeAreaProvider><Curriculum /></SafeAreaProvider></QueryClientProvider>);
  await act(async () => { await jest.advanceTimersByTimeAsync(0); });
  await fireEvent.press(await waitFor(() => ui.getByLabelText("محاضرة مقدمة")));
  await act(async () => { await jest.advanceTimersByTimeAsync(0); });
  const done = async () => { await ui.unmount(); client.clear(); };
  return { ui, status, list, lecture, done };
}
const tick = async () => {
  await act(async () => { await jest.advanceTimersByTimeAsync(5_000); });
  await act(async () => { await jest.advanceTimersByTimeAsync(10); });
};
const generate = (ui: Awaited<ReturnType<typeof render>>) => ui.getByRole("button", { name: "توليد النص" });

it("polls a queued job to done, refreshes the lecture and list, then stops", async () => {
  const { ui, status, list, lecture, done } = await open([{ transcriptStatus: "QUEUED" }, { transcriptStatus: "DONE" }]);
  expect(ui.getByText("جارٍ التوليد")).toBeTruthy();
  expect(generate(ui).props.accessibilityState).toEqual({ disabled: true });
  const before = { list: list.mock.calls.length, lecture: lecture.mock.calls.length };

  await tick();
  expect(ui.getByText("مكتمل")).toBeTruthy();
  expect(generate(ui).props.accessibilityState).toEqual({ disabled: false });
  expect(list.mock.calls.length).toBeGreaterThan(before.list);
  expect(lecture.mock.calls.length).toBeGreaterThan(before.lecture);

  const settled = status.mock.calls.length;
  await tick();
  await tick();
  expect(status.mock.calls.length).toBe(settled);
  await done();
});

it("shows why a job failed and allows another try", async () => {
  const { ui, done } = await open([
    { transcriptStatus: "RUNNING" },
    { transcriptStatus: "FAILED", transcriptError: "رفض مزوّد التحويل الطلب" },
  ]);
  await tick();
  expect(ui.getByText("فشل التوليد")).toBeTruthy();
  expect(ui.getByText("رفض مزوّد التحويل الطلب")).toBeTruthy();
  expect(generate(ui).props.accessibilityState).toEqual({ disabled: false });
  await done();
});

it("starts polling as soon as a job is accepted", async () => {
  const start = jest.spyOn(learningApi, "generateTranscript").mockResolvedValue({ status: "QUEUED" } as never);
  const { ui, status, done } = await open(
    [{ transcriptStatus: "NONE" }, { transcriptStatus: "QUEUED" }],
    { ...row, transcriptStatus: "NONE" },
  );
  await fireEvent.press(generate(ui));
  await act(async () => { await jest.advanceTimersByTimeAsync(10); });
  expect(start).toHaveBeenCalledTimes(1);
  expect(generate(ui).props.accessibilityState).toEqual({ disabled: true });
  status.mockResolvedValue({ transcriptStatus: "DONE" });
  await tick();
  expect(ui.getByText("مكتمل")).toBeTruthy();
  await done();
});

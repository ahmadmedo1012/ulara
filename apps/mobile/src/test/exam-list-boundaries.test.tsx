import { act, fireEvent, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { examsApi, type ExamTemplateRow } from "@/api/exams";
import OnlineExamsScreen from "../../app/student/online-exams";

function root() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity, gcTime: Infinity } } });
  const tree = (screen: ReactNode) => <QueryClientProvider client={client}><SafeAreaProvider>{screen}</SafeAreaProvider></QueryClientProvider>;
  return { client, tree };
}

function exam(window: Partial<ExamTemplateRow>): ExamTemplateRow {
  return { id: "fixture-exam", title: "اختبار تقنيات تجريبي", kind: "MIDTERM", durationMin: 45, status: "PUBLISHED", ...window };
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

it("keeps an upcoming exam out of Available until its exact opening, then shows the Start row without refetch", async () => {
  jest.useFakeTimers({ doNotFake: ["setImmediate", "queueMicrotask"] });
  const { client, tree } = root();
  const feed = jest.spyOn(examsApi, "myExams").mockResolvedValue([]);
  const item = exam({ openAt: new Date(Date.now() + 2_000).toISOString() });
  client.setQueryData(["exams", "me", null], [item]);
  const ui = await render(tree(<OnlineExamsScreen />));
  try {
    expect(ui.getByText("يفتح بعد أقل من دقيقة")).toBeTruthy();
    await fireEvent.press(ui.getByRole("tab", { name: "متاحة" }));
    expect(ui.queryByText(item.title)).toBeNull();
    await act(async () => { await jest.advanceTimersByTimeAsync(1_999); });
    expect(ui.queryByText(item.title)).toBeNull();
    await act(async () => { await jest.advanceTimersByTimeAsync(1); });
    expect(ui.getByText(item.title)).toBeTruthy();
    expect(ui.getByText("متاح الآن")).toBeTruthy();
    expect(ui.getByText("ابدأ")).toBeTruthy();
    expect(feed).not.toHaveBeenCalled();
  } finally { await ui.unmount(); client.clear(); }
});

it("removes an exam from Available immediately after its inclusive close, with no upcoming exam or refetch", async () => {
  jest.useFakeTimers({ doNotFake: ["setImmediate", "queueMicrotask"] });
  const { client, tree } = root();
  const feed = jest.spyOn(examsApi, "myExams").mockResolvedValue([]);
  const item = exam({ closeAt: new Date(Date.now() + 2_000).toISOString() });
  client.setQueryData(["exams", "me", null], [item]);
  const ui = await render(tree(<OnlineExamsScreen />));
  try {
    await fireEvent.press(ui.getByRole("tab", { name: "متاحة" }));
    await act(async () => { await jest.advanceTimersByTimeAsync(2_000); });
    expect(ui.getByText("ابدأ")).toBeTruthy();
    await act(async () => { await jest.advanceTimersByTimeAsync(1); });
    expect(ui.queryByText(item.title)).toBeNull();
    await fireEvent.press(ui.getByRole("tab", { name: "الكل" }));
    expect(ui.getByText(item.title)).toBeTruthy();
    expect(ui.getByText("أغلق باب التسليم")).toBeTruthy();
    expect(ui.getByText("عرض التفاصيل")).toBeTruthy();
    expect(ui.queryByText("ابدأ")).toBeNull();
    expect(feed).not.toHaveBeenCalled();
  } finally { await ui.unmount(); client.clear(); }
});

it("continues refreshing an upcoming countdown before the opening boundary", async () => {
  jest.useFakeTimers({ doNotFake: ["setImmediate", "queueMicrotask"] });
  const { client, tree } = root();
  const item = exam({ openAt: new Date(Date.now() + 135_000).toISOString() });
  client.setQueryData(["exams", "me", null], [item]);
  const ui = await render(tree(<OnlineExamsScreen />));
  try {
    expect(ui.getByText("يفتح بعد دقيقتين")).toBeTruthy();
    await act(async () => { await jest.advanceTimersByTimeAsync(30_000); });
    expect(ui.getByText("يفتح بعد دقيقة واحدة")).toBeTruthy();
  } finally { await ui.unmount(); client.clear(); }
});

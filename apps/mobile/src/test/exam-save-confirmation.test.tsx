import { act, fireEvent, render, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { examsApi, type StartExamPayload } from "@/api/exams";
import { toast } from "@/components/ui/toast";
import { clearAnswerQueue, peekAnswers } from "@/lib/resilience/queue";
import ExamTakerScreen from "../../app/student/online-exams/[templateId]";
import { MOCK_ROUTER_PARAMS } from "./setup";

const title = "تأكيد التسليم؟ لا يمكن التراجع.";
const warning = "قد لا تُحتسب الإجابات غير المؤكّدة عند التسليم.";
const fixtureTitle = "اختبار تجريبي";
const attemptId = "attempt-fixture";
const mcq = { id: "q1", type: "MCQ", prompt: "اختر الإجابة المناسبة.", choices: ["إجابة ألف", "إجابة باء"], points: 1 };
let mockIsOnline = true;
let mockRejectStorage = false;
const mockNetworkListeners = new Set<() => void>();

jest.mock("@react-native-async-storage/async-storage", () => {
  const data = new Map<string, string>();
  return { __esModule: true, default: {
    getItem: jest.fn(async (key: string) => data.get(key) ?? null),
    removeItem: jest.fn(async (key: string) => { data.delete(key); }),
    setItem: jest.fn(async (key: string, value: string) => {
      if (mockRejectStorage) throw new Error("synthetic storage failure");
      data.set(key, value);
    }),
  } };
});
jest.mock("@/lib/resilience/network", () => {
  const { useSyncExternalStore } = jest.requireActual<typeof import("react")>("react");
  const subscribe = (listener: () => void) => {
    mockNetworkListeners.add(listener);
    return () => { mockNetworkListeners.delete(listener); };
  };
  return { useNetworkStatus: () => ({ isOnline: useSyncExternalStore(subscribe, () => mockIsOnline) }) };
});
jest.mock("@/api/exams", () => ({ examsApi: {
  myExams: jest.fn(async () => []), start: jest.fn(), answer: jest.fn(), submit: jest.fn(),
} }));

function attempt(questions: StartExamPayload["questions"] = [mcq], expiresIn = 600_000): StartExamPayload {
  return { attemptId, expiresAt: new Date(Date.now() + expiresIn).toISOString(), durationMin: 10, title: fixtureTitle, questions };
}

beforeEach(async () => {
  MOCK_ROUTER_PARAMS.templateId = "fixture-exam";
  mockIsOnline = true;
  mockRejectStorage = false;
  await clearAnswerQueue();
  jest.mocked(examsApi.start).mockReset().mockResolvedValue(attempt());
  jest.mocked(examsApi.answer).mockReset().mockResolvedValue({ ok: true });
  jest.mocked(examsApi.submit).mockReset().mockResolvedValue({ score: 0, maxScore: 1, status: "SUBMITTED", needsManual: false, passed: null });
});
afterEach(async () => {
  delete MOCK_ROUTER_PARAMS.templateId;
  mockRejectStorage = false;
  await clearAnswerQueue();
  toast.hideAll();
  jest.useRealTimers();
});

async function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const r = await render(<QueryClientProvider client={qc}><SafeAreaProvider><ExamTakerScreen /></SafeAreaProvider></QueryClientProvider>);
  await r.findByText(fixtureTitle);
  return { r, dispose: async () => { await r.unmount(); qc.clear(); } };
}

type ExamRender = Awaited<ReturnType<typeof mount>>["r"];
async function openConfirmation(r: ExamRender) {
  await fireEvent.press(r.getByRole("button", { name: "تسليم الاختبار" }));
  const sheet = await r.findByLabelText(title);
  return within(sheet);
}
const choose = (r: ExamRender) => fireEvent.press(r.getByRole("radio", { name: /إجابة ألف/ }));

it("shows failed saving in sticky summary and final sheet without intercepting deliberate final submission", async () => {
  jest.mocked(examsApi.answer).mockRejectedValueOnce(new Error("synthetic network failure"));
  const { r, dispose } = await mount();
  mockRejectStorage = true;
  try {
    await choose(r);
    await r.findByText(/تعذَّر حفظ إجابة السؤال/);
    expect(r.getByText("1 تعذّر حفظها")).toBeTruthy();
    expect(await peekAnswers()).toHaveLength(0);
    const sheet = await openConfirmation(r);
    expect(sheet.getByText("1 تعذّر حفظها")).toBeTruthy();
    expect(sheet.getByText(warning)).toBeTruthy();
    expect(sheet.queryByText(/مؤكّدة على الخادم/)).toBeNull();
    expect(examsApi.submit).not.toHaveBeenCalled();
    await fireEvent.press(sheet.getByRole("button", { name: "تسليم نهائي" }));
    await waitFor(() => expect(examsApi.submit).toHaveBeenCalledTimes(1));
  } finally { await dispose(); }
});

it("keeps offline-queued distinct until reconnect and server acknowledgement, including while the sheet is open", async () => {
  mockIsOnline = false;
  let acknowledge!: (reply: { ok: boolean }) => void;
  jest.mocked(examsApi.answer).mockImplementationOnce(() => new Promise((resolve) => { acknowledge = resolve; }));
  const { r, dispose } = await mount();
  try {
    await choose(r);
    await r.findByText("1 محفوظة على الجهاز فقط");
    expect(examsApi.answer).not.toHaveBeenCalled();
    expect(await peekAnswers()).toHaveLength(1);
    const sheet = await openConfirmation(r);
    expect(sheet.getByText("1 محفوظة على الجهاز فقط")).toBeTruthy();
    expect(sheet.getByText(warning)).toBeTruthy();
    await act(async () => { mockIsOnline = true; mockNetworkListeners.forEach((listener) => listener()); });
    await waitFor(() => expect(examsApi.answer).toHaveBeenCalledTimes(1));
    expect(sheet.getByText("1 محفوظة على الجهاز فقط")).toBeTruthy();
    await act(async () => acknowledge({ ok: true }));
    await sheet.findByText("1 مؤكّدة على الخادم");
    expect(sheet.queryByText(warning)).toBeNull();
    expect(await peekAnswers()).toHaveLength(0);
    expect(examsApi.submit).not.toHaveBeenCalled();
  } finally { await dispose(); }
});

it("a blanked restored text answer is immediately both unanswered and pending, not server-acknowledged", async () => {
  const prompt = "اكتب جوابك هنا.";
  const start = attempt([{ id: "q1", type: "SHORT", prompt, points: 1 }]);
  jest.mocked(examsApi.start).mockResolvedValue({ ...start, resumed: true,
    attempt: { id: attemptId, status: "IN_PROGRESS", expiresAt: start.expiresAt, answers: [{ questionId: "q1", value: "جواب محفوظ" }] },
  });
  const { r, dispose } = await mount();
  try {
    expect(r.getByText("1 مؤكّدة على الخادم")).toBeTruthy();
    const field = r.getByLabelText(`إجابة السؤال: ${prompt}`);
    expect(field).toHaveProp("value", "جواب محفوظ");
    await fireEvent.changeText(field, "");
    expect(examsApi.answer).not.toHaveBeenCalled();
    const sheet = await openConfirmation(r);
    expect(sheet.getByText("لديك سؤال واحد بدون إجابة.")).toBeTruthy();
    expect(sheet.getByText("1 بانتظار تأكيد الحفظ")).toBeTruthy();
    expect(sheet.getByText(warning)).toBeTruthy();
    expect(sheet.queryByText(/مؤكّدة على الخادم/)).toBeNull();
  } finally { await dispose(); }
});

it("an older queue acknowledgement cannot upgrade a newer draft to server-acknowledged", async () => {
  const prompt = "حرّر الإجابة النصية.";
  jest.mocked(examsApi.start).mockResolvedValue(attempt([{ id: "q1", type: "SHORT", prompt, points: 1 }]));
  mockIsOnline = false;
  let acknowledge!: (reply: { ok: boolean }) => void;
  jest.mocked(examsApi.answer).mockImplementationOnce(() => new Promise((resolve) => { acknowledge = resolve; }));
  const { r, dispose } = await mount();
  try {
    const field = r.getByLabelText(`إجابة السؤال: ${prompt}`);
    await fireEvent.changeText(field, "جواب محفوظ محليًا");
    await fireEvent(field, "blur");
    await r.findByText("1 محفوظة على الجهاز فقط");
    await act(async () => { mockIsOnline = true; mockNetworkListeners.forEach((listener) => listener()); });
    await waitFor(() => expect(examsApi.answer).toHaveBeenCalledTimes(1));
    await fireEvent.changeText(field, "أحدث تعديل");
    await act(async () => acknowledge({ ok: true }));
    const sheet = await openConfirmation(r);
    expect(sheet.getByText("1 بانتظار تأكيد الحفظ")).toBeTruthy();
    expect(sheet.queryByText(/مؤكّدة على الخادم/)).toBeNull();
  } finally { await dispose(); }
});

it("reports mixed failed, queued, pending and acknowledged questions as separate quantities", async () => {
  const prompt = "اكتب نص السؤال الرابع.";
  jest.mocked(examsApi.start).mockResolvedValue(attempt([
    mcq, { ...mcq, id: "q2" }, { ...mcq, id: "q3" }, { id: "q4", type: "SHORT", prompt, points: 1 },
  ]));
  jest.mocked(examsApi.answer).mockImplementation(async (_id, { questionId }) => {
    if (questionId === "q2") throw new Error("synthetic rejection");
    return { ok: true };
  });
  const { r, dispose } = await mount();
  const next = () => fireEvent.press(r.getByRole("button", { name: "التالي" }));
  try {
    await choose(r);
    await r.findByText("1 مؤكّدة على الخادم");
    await next();
    mockRejectStorage = true;
    await choose(r);
    await r.findByText(/تعذّر حفظها/);
    await next();
    mockRejectStorage = false;
    await act(async () => { mockIsOnline = false; mockNetworkListeners.forEach((listener) => listener()); });
    await choose(r);
    await r.findByText(/محفوظة على الجهاز فقط/);
    await next();
    await fireEvent.changeText(r.getByLabelText(`إجابة السؤال: ${prompt}`), "مسودة");
    const sheet = await openConfirmation(r);
    expect(sheet.getByText("1 تعذّر حفظها · 1 محفوظة على الجهاز فقط · 1 بانتظار تأكيد الحفظ · 1 مؤكّدة على الخادم")).toBeTruthy();
    expect(sheet.getByText(warning)).toBeTruthy();
    expect(examsApi.submit).not.toHaveBeenCalled();
  } finally { await dispose(); }
});

it("deadline submits exactly once and dismisses an already-open final sheet", async () => {
  jest.useFakeTimers({ doNotFake: ["setImmediate", "queueMicrotask"] });
  jest.mocked(examsApi.start).mockResolvedValue(attempt([mcq], 60_000));
  const { r, dispose } = await mount();
  try {
    await openConfirmation(r);
    expect(examsApi.submit).not.toHaveBeenCalled();
    await act(async () => { await jest.advanceTimersByTimeAsync(61_000); });
    await waitFor(() => expect(examsApi.submit).toHaveBeenCalledTimes(1));
    expect(examsApi.submit).toHaveBeenCalledWith(attemptId);
    expect(r.queryByLabelText(title)).toBeNull();
  } finally { await dispose(); }
});

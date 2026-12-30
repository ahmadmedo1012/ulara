import { act, fireEvent, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router } from "expo-router";
import { aiApi } from "@/api/ai";
import { useSession } from "@/auth/session";
import { Assistant } from "./Assistant";
import { streamAiChat, type AiStreamDone, type AiStreamRequest } from "./stream";

jest.mock("@/api/ai", () => ({
  aiApi: { config: jest.fn(), chat: jest.fn(), conversations: jest.fn(), messages: jest.fn(), deleteConversation: jest.fn(), feedback: jest.fn() },
}));
jest.mock("./stream", () => ({
  canStreamAi: () => true,
  isStreamAbortError: (e: { name?: string }) => e?.name === "AbortError",
  streamAiChat: jest.fn(),
}));

/** Each send hands the test its token callback and the two ways to finish. */
function controlStream() {
  const stream = {} as { req: AiStreamRequest; done: (f: AiStreamDone) => void; fail: (e: Error) => void };
  jest.mocked(streamAiChat).mockImplementation((req) => new Promise((done, fail) => Object.assign(stream, { req, done, fail })));
  return stream;
}

async function ask() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const r = await render(<QueryClientProvider client={qc}><Assistant /></QueryClientProvider>);
  await fireEvent.changeText(r.getByLabelText("سؤالك للمساعد"), "ما هو المكدس؟");
  await fireEvent.press(r.getByLabelText("إرسال"));
  return r;
}

const final = (over: Partial<AiStreamDone> = {}): AiStreamDone => ({ conversationId: "c1", messageId: "m1", reply: "المكدس بنية بيانات.", ...over });

beforeEach(() => {
  useSession.setState({ user: { id: "user", role: "STUDENT", currentInstitution: { id: "a" } } as never });
  jest.mocked(aiApi.config).mockResolvedValue({ provider: "openai" });
});

afterEach(() => {
  useSession.setState({ user: null });
  jest.restoreAllMocks();
});

it("opens a lecture citation in the app at the cited second", async () => {
  const push = jest.spyOn(router, "push").mockImplementation(() => undefined);
  const stream = controlStream();
  const r = await ask();
  await act(async () => stream.done(final({ citations: [{ index: 1, title: "المكدسات", locator: "3:15", url: "/student/lectures/lec1?t=195" }] })));
  await fireEvent.press(r.getByLabelText("مصدر: المكدسات (3:15)"));
  expect(push).toHaveBeenCalledWith({ pathname: "/student/lectures/[lectureId]", params: { lectureId: "lec1", t: "195" } });
  expect(r.getByText("[1] المكدسات (3:15)")).toBeTruthy();
});

it("keeps the reply readable by screen readers and offers its actions as a button", async () => {
  const stream = controlStream();
  const r = await ask();
  await act(async () => stream.done(final()));
  expect(r.queryByLabelText("رسالة")).toBeNull();
  expect(r.getByLabelText("خيارات الرسالة")).toBeTruthy();
});

it("does not call a short rate limit the daily quota", async () => {
  const stream = controlStream();
  const r = await ask();
  await act(async () => stream.fail(Object.assign(new Error("طلبات كثيرة"), { status: 429, code: "TOO_MANY_REQUESTS" })));
  expect(r.queryByText("وصلت حدّ الأسئلة اليومي")).toBeNull();
  expect(r.getByText("طلبات كثيرة")).toBeTruthy();
  expect(r.getByText("إعادة المحاولة")).toBeTruthy();
});

it("shows the server's daily quota sentence, not the wait-a-moment copy", async () => {
  const stream = controlStream();
  const r = await ask();
  const message = "وصلتَ حدَّ الأسئلة اليوميّ للمساعد الذكيّ (25 سؤالًا) — عُد غدًا.";
  await act(async () => stream.fail(Object.assign(new Error(message), { status: 429, code: "TOO_MANY_REQUESTS" })));
  expect(r.getByText("وصلت حدّ الأسئلة اليومي")).toBeTruthy();
  expect(r.getByText(message)).toBeTruthy();
});

it("keeps the partial text when the stream fails, including the unflushed tail", async () => {
  const stream = controlStream();
  const r = await ask();
  await act(async () => {
    stream.req.onToken("بداية ");
    stream.req.onToken("الردّ");
    stream.fail(Object.assign(new Error("انقطع"), { code: "STREAM_TRUNCATED", status: 200 }));
  });
  expect(r.getByText("بداية الردّ")).toBeTruthy();
});

const aborted = () => Object.assign(new Error("aborted"), { name: "AbortError" });

it("re-asks a stopped reply once and keeps its actions reachable", async () => {
  const stream = controlStream();
  jest.mocked(streamAiChat).mockClear();
  const r = await ask();
  await act(async () => {
    stream.req.onToken("جزء من الردّ");
    stream.fail(aborted());
  });
  expect(r.getByLabelText("خيارات الرسالة")).toBeTruthy();
  await fireEvent.press(r.getByText("اسأل مجدّدًا"));
  expect(streamAiChat).toHaveBeenCalledTimes(2);
  expect(stream.req.message).toBe("ما هو المكدس؟");
  expect(r.getAllByText("ما هو المكدس؟")).toHaveLength(1);
  expect(r.queryByText("جزء من الردّ")).toBeNull();
});

it("gives screen readers copy and share on the user's own message", async () => {
  controlStream();
  const r = await ask();
  const own = r.getByLabelText("ما هو المكدس؟");
  expect(own.props.accessibilityActions).toEqual([{ name: "options", label: "خيارات الرسالة" }]);
  await fireEvent(own, "accessibilityAction", { nativeEvent: { actionName: "options" } });
  expect(await r.findByText("نسخ النص")).toBeTruthy();
  expect(r.getByText("مشاركة")).toBeTruthy();
});

import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { aiApi } from "@/api/ai";
import type { AiMessage } from "@/api/types";
import { useSession } from "@/auth/session";
import { toast } from "@/components/ui/toast";
import { Assistant } from "./Assistant";

jest.mock("@/api/ai", () => ({
  aiApi: { config: jest.fn(), chat: jest.fn(), conversations: jest.fn(), messages: jest.fn(), deleteConversation: jest.fn(), feedback: jest.fn() },
}));
jest.mock("./stream", () => ({ canStreamAi: () => false, isStreamAbortError: () => false }));

function context(scope: string) {
  useSession.setState({ user: { id: "user", role: "STUDENT", currentInstitution: { id: scope } } as never });
}

function transcript(id: string, content: string): AiMessage[] {
  return [{ id, role: "ASSISTANT", content, createdAt: "2026-12-11T14:00:00.000Z" } as AiMessage];
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

function mount() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  return render(<QueryClientProvider client={qc}><Assistant /></QueryClientProvider>);
}

beforeEach(() => {
  for (const fn of Object.values(aiApi)) jest.mocked(fn).mockReset();
  context("a");
  jest.mocked(aiApi.config).mockResolvedValue({ provider: "local" });
  jest.mocked(aiApi.conversations).mockResolvedValue([{ id: "a1", title: "المحادثة الأولى" }, { id: "a2", title: "المحادثة الثانية" }]);
});

afterEach(() => {
  useSession.setState({ user: null });
  jest.restoreAllMocks();
});

it("ignores a late history response when another thread has been selected", async () => {
  const slow = deferred<AiMessage[]>();
  jest.mocked(aiApi.messages).mockImplementation((id) => id === "a1" ? slow.promise : Promise.resolve(transcript("m2", "محتوى المحادثة الثانية")));
  const r = await mount();
  await fireEvent.press(r.getByLabelText("سجلّ المحادثات"));
  await fireEvent.press(await r.findByLabelText("المحادثة الأولى"));
  await fireEvent.press(r.getByLabelText("سجلّ المحادثات"));
  await fireEvent.press(await r.findByLabelText("المحادثة الثانية"));
  await r.findByText("محتوى المحادثة الثانية");
  await act(async () => slow.resolve(transcript("m1", "محتوى المحادثة الأولى")));
  expect(r.queryByText("محتوى المحادثة الأولى")).toBeNull();
  expect(r.getByText("محتوى المحادثة الثانية")).toBeTruthy();
});

it("clears drafts and visible history at an institution boundary", async () => {
  const r = await mount();
  await fireEvent.changeText(r.getByLabelText("سؤالك للمساعد"), "مسودة خاصة");
  await fireEvent.press(r.getByLabelText("سجلّ المحادثات"));
  await r.findByLabelText("المحادثة الأولى");
  jest.mocked(aiApi.conversations).mockResolvedValue([{ id: "b1", title: "محادثة المؤسسة الجديدة" }]);
  await act(async () => context("b"));
  expect(r.getByLabelText("سؤالك للمساعد").props.value).toBe("");
  await fireEvent.press(r.getByLabelText("سجلّ المحادثات"));
  expect(r.queryByLabelText("المحادثة الأولى")).toBeNull();
  await r.findByLabelText("محادثة المؤسسة الجديدة");
  expect(aiApi.conversations).toHaveBeenCalledTimes(2);
});

it("keeps the active thread on failed delete and clears only after success", async () => {
  const showError = jest.spyOn(toast, "error").mockImplementation(() => undefined);
  jest.mocked(aiApi.messages).mockResolvedValue(transcript("m1", "محتوى المحادثة الأولى"));
  jest.mocked(aiApi.deleteConversation).mockRejectedValueOnce(new Error("Could not delete")).mockResolvedValueOnce(undefined);
  const r = await mount();
  await fireEvent.press(r.getByLabelText("سجلّ المحادثات"));
  await fireEvent.press(await r.findByLabelText("المحادثة الأولى"));
  await r.findByText("محتوى المحادثة الأولى");
  const clear = async () => {
    await fireEvent.press(r.getByLabelText("مسح المحادثة"));
    await fireEvent.press(await r.findByLabelText("مسح"));
  };
  await clear();
  await waitFor(() => expect(showError).toHaveBeenCalledWith(expect.any(String), "تعذّر حذف المحادثة"));
  expect(r.getByText("محتوى المحادثة الأولى")).toBeTruthy();
  await clear();
  await waitFor(() => expect(r.queryByText("محتوى المحادثة الأولى")).toBeNull());
  expect(aiApi.deleteConversation).toHaveBeenNthCalledWith(1, "a1");
  expect(aiApi.deleteConversation).toHaveBeenNthCalledWith(2, "a1");
});


it("discloses the server's per-answer template fallback despite an external provider badge", async () => {
  jest.mocked(aiApi.config).mockResolvedValue({ provider: "openrouter" });
  const reply = { conversationId: "a1", messageId: "m1", reply: "رد قالبي", notice: "تعذّر المزوّد الخارجي. هذا رد قالبي." };
  jest.mocked(aiApi.chat).mockResolvedValue(reply);
  const r = await mount();
  await r.findByText(/مزوّد خارجي \(openrouter\)/);
  await fireEvent.changeText(r.getByLabelText("سؤالك للمساعد"), "سؤال");
  await fireEvent.press(r.getByLabelText("إرسال"));
  await r.findByText(reply.notice);
  expect(r.getByText(reply.reply)).toBeTruthy();
});

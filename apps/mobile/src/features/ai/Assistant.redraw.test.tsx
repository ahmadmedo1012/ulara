import { act, fireEvent, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { aiApi } from "@/api/ai";
import { useSession } from "@/auth/session";
import { Assistant } from "./Assistant";
import type { AiStreamDone, AiStreamRequest } from "./stream";

const mockRenders: string[] = [];
let mockRequest: AiStreamRequest;
let mockDone: (f: AiStreamDone) => void;

jest.mock("./Markdown", () => {
  const { Text } = jest.requireActual("react-native");
  return { AssistantMarkdown: ({ source }: { source: string }) => { mockRenders.push(source); return <Text>{source}</Text>; } };
});
jest.mock("@/api/ai", () => ({
  aiApi: { config: jest.fn(), chat: jest.fn(), conversations: jest.fn(), messages: jest.fn(), deleteConversation: jest.fn(), feedback: jest.fn() },
}));
jest.mock("./stream", () => ({
  canStreamAi: () => true,
  isStreamAbortError: () => false,
  streamAiChat: (req: AiStreamRequest) => new Promise<AiStreamDone>((done) => { mockRequest = req; mockDone = done; }),
}));

afterEach(() => {
  jest.useRealTimers();
  useSession.setState({ user: null });
});

it("redraws only the growing reply, and at most once per batch", async () => {
  useSession.setState({ user: { id: "user", role: "STUDENT", currentInstitution: { id: "a" } } as never });
  jest.mocked(aiApi.config).mockResolvedValue({ provider: "openai" });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const r = await render(<QueryClientProvider client={qc}><Assistant /></QueryClientProvider>);
  const ask = async (text: string) => {
    await fireEvent.changeText(r.getByLabelText("سؤالك للمساعد"), text);
    await fireEvent.press(r.getByLabelText("إرسال"));
  };
  await ask("الأول");
  await act(async () => mockDone({ conversationId: "c1", messageId: "m1", reply: "ردّ مكتمل" }));
  await ask("الثاني");
  mockRenders.length = 0;
  jest.useFakeTimers();
  // 100 tokens, 10 ms apart: one second of streaming.
  for (let i = 0; i < 100; i += 1) {
    await act(async () => {
      mockRequest.onToken("س");
      jest.advanceTimersByTime(10);
    });
  }
  console.log(`RENDERS finished=${mockRenders.filter((s) => s === "ردّ مكتمل" || s === "الأول").length} total=${mockRenders.length}`);
  expect(mockRenders.filter((s) => s === "ردّ مكتمل" || s === "الأول")).toHaveLength(0);
  expect(mockRenders.length).toBeLessThanOrEqual(25);
});

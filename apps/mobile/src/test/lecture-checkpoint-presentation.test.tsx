import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { learningApi } from "@/api/learning";
import type { CheckpointAnswerFeedback, Lecture } from "@/api/types";
import { RootSheetModalProvider } from "@/components/shell/SheetModalHost";
import { MOCK_ROUTER_PARAMS } from "./setup";
import LectureScreen from "../../app/student/lectures/[lectureId]";

jest.mock("expo-video", () => {
  const player = {
    duration: 180, currentTime: 0, playing: false,
    replaceAsync: jest.fn().mockResolvedValue(undefined),
    play: jest.fn(), pause: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  };
  return { useVideoPlayer: () => player, VideoView: () => null };
});

const first = { id: "fixture-first", triggerSec: 15, question: "سؤال التفاعل الأول", options: ["خيار ألف", "خيار باء"] };
const second = { id: "fixture-second", triggerSec: 30, question: "سؤال التفاعل الثاني", options: ["خيار جيم", "خيار دال"] };
const lecture: Lecture = {
  id: "fixture-lecture", offeringId: "fixture-offering", title: "محاضرة تجريبية", ordinal: 1, durationSec: 180,
  videoUrl: "https://fixture.invalid/video.mp4", checkpoints: [first, second],
};
const verdict: CheckpointAnswerFeedback = { correct: true, correctIndex: 0, explanation: "شرح يخص السؤال الأول فقط" };

async function mount() {
  MOCK_ROUTER_PARAMS.lectureId = lecture.id;
  jest.spyOn(learningApi, "lecture").mockResolvedValue(lecture);
  jest.spyOn(learningApi, "lectures").mockResolvedValue([lecture]);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const ui = await render(
    <QueryClientProvider client={client}><SafeAreaProvider><RootSheetModalProvider><LectureScreen /></RootSheetModalProvider></SafeAreaProvider></QueryClientProvider>,
  );
  const open = async (checkpoint: typeof first) => fireEvent.press(await ui.findByLabelText(`أجب عن نقطة التفاعل: ${checkpoint.question}`));
  const skip = async () => fireEvent.press(await ui.findByRole("button", { name: "تخطّي" }));
  const close = async () => { await ui.unmount(); client.clear(); };
  return { client, ui, open, skip, close };
}

afterEach(() => {
  delete MOCK_ROUTER_PARAMS.lectureId;
  onlineManager.setOnline(true);
  jest.restoreAllMocks();
});

it.each([
  { next: second, option: /خيار جيم/, index: 0 },
  { next: first, option: /خيار باء/, index: 1 },
])("does not show an old verdict in a new presentation ($next.id), but shows the current verdict", async ({ next, option, index }) => {
  let complete!: (value: CheckpointAnswerFeedback) => void;
  const current = { correct: false, correctIndex: 1, explanation: "شرح خاص بالمحاولة الحالية" };
  const answer = jest.spyOn(learningApi, "answerCheckpoint")
    .mockReturnValueOnce(new Promise((resolve) => { complete = resolve; }))
    .mockResolvedValueOnce(current);
  const { client, ui, open, skip, close } = await mount();
  try {
    await open(first);
    await fireEvent.press(await ui.findByRole("button", { name: /خيار ألف/ }));
    await waitFor(() => expect(answer.mock.calls).toEqual([[lecture.id, first.id, 0]]));
    await skip();
    await open(next);
    expect(await ui.findByRole("button", { name: option })).toBeEnabled();
    await act(async () => complete(verdict));
    await waitFor(() => expect(client.getMutationCache().getAll()[0]?.state.status).toBe("success"));
    expect(ui.queryByText(verdict.explanation!)).toBeNull();
    expect(ui.queryByRole("button", { name: "متابعة المحاضرة" })).toBeNull();
    expect(ui.getByLabelText(`راجع نقطة التفاعل: ${first.question}`)).toBeTruthy();
    if (next.id !== first.id) expect(ui.getByLabelText(`أجب عن نقطة التفاعل: ${second.question}`)).toBeTruthy();

    await fireEvent.press(ui.getByRole("button", { name: option }));
    expect(await ui.findByText(current.explanation!)).toBeTruthy();
    expect(answer.mock.calls).toEqual([[lecture.id, first.id, 0], [lecture.id, next.id, index]]);
    await fireEvent.press(ui.getByRole("button", { name: "متابعة المحاضرة" }));
    expect(await ui.findByLabelText(`راجع نقطة التفاعل: ${next.question}`)).toBeTruthy();
  } finally { await close(); }
});

it("ignores an earlier checkpoint failure while the current answer is pending", async () => {
  let rejectFirst!: (error: Error) => void;
  let finishSecond!: (value: CheckpointAnswerFeedback) => void;
  const answer = jest.spyOn(learningApi, "answerCheckpoint")
    .mockReturnValueOnce(new Promise((_, reject) => { rejectFirst = reject; }))
    .mockReturnValueOnce(new Promise((resolve) => { finishSecond = resolve; }));
  const { client, ui, open, skip, close } = await mount();
  try {
    await open(first);
    await fireEvent.press(await ui.findByRole("button", { name: /خيار ألف/ }));
    await waitFor(() => expect(answer).toHaveBeenCalledTimes(1));
    await skip();
    await open(second);
    await fireEvent.press(await ui.findByRole("button", { name: /خيار جيم/ }));
    await waitFor(() => expect(answer).toHaveBeenCalledTimes(2));
    await act(async () => rejectFirst(new Error("old synthetic network failure")));
    await waitFor(() => expect(client.getMutationCache().getAll()[0]?.state.status).toBe("error"));
    expect(ui.queryByText(/تعذّر إرسال الإجابة/)).toBeNull();
    expect(ui.getByRole("button", { name: /خيار دال/ })).toBeDisabled();
    await act(async () => finishSecond({ ...verdict, explanation: "شرح السؤال الثاني" }));
    expect(await ui.findByText("شرح السؤال الثاني")).toBeTruthy();
  } finally { await close(); }
});

it("rejects offline checkpoint choices without locking options or sending them after Skip and reconnect", async () => {
  const answer = jest.spyOn(learningApi, "answerCheckpoint").mockResolvedValue(verdict);
  const offline = "لا يمكن إرسال الإجابة دون اتصال بالإنترنت. اتصل ثم أعد المحاولة.";
  const { client, ui, open, skip, close } = await mount();
  try {
    await open(first);
    const button = await ui.findByRole("button", { name: /خيار ألف/ });
    await act(async () => onlineManager.setOnline(false));
    await fireEvent.press(button);
    expect(ui.getByText(offline)).toBeTruthy();
    expect(ui.getByRole("button", { name: /خيار ألف/ })).toBeEnabled();
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(answer).not.toHaveBeenCalled();
    await skip();
    expect(ui.queryByText(offline)).toBeNull();
    await act(async () => { onlineManager.setOnline(true); await client.resumePausedMutations(); });
    expect(answer).not.toHaveBeenCalled();

    await open(first);
    const reopened = await ui.findByRole("button", { name: /خيار ألف/ });
    const online = jest.spyOn(onlineManager, "isOnline").mockReturnValueOnce(true).mockReturnValue(false);
    await fireEvent.press(reopened);
    expect(await ui.findByText(offline)).toBeTruthy();
    expect(ui.getByRole("button", { name: /خيار ألف/ })).toBeEnabled();
    expect(client.getMutationCache().getAll().some((mutation) => mutation.state.isPaused)).toBe(false);
    expect(answer).not.toHaveBeenCalled();
    online.mockRestore();
    await act(async () => { await client.resumePausedMutations(); });
    expect(answer).not.toHaveBeenCalled();

    await fireEvent.press(ui.getByRole("button", { name: /خيار ألف/ }));
    expect(await ui.findByText(verdict.explanation!)).toBeTruthy();
    expect(answer.mock.calls).toEqual([[lecture.id, first.id, 0]]);
    expect(ui.queryByText(offline)).toBeNull();
  } finally { await close(); }
});

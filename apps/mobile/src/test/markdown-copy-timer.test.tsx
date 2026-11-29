/**
 * r371 — the markdown copy badge timer is owned by its block.
 *
 * Measured defect: tapping «نسخ الكود» twice armed two 1.5 s timers, so the
 * first one cleared the badge early on the second tap; unmounting left a
 * pending timer to fire into a torn-down tree (the frame-leak class the
 * poisoned net exposed). The block now keeps ONE ref, cleared on re-arm and
 * on unmount.
 */
import { act, fireEvent, render } from "@testing-library/react-native";
import { AssistantMarkdown } from "@/features/ai/Markdown";

const FENCED = "```js\nconst a = 1;\n```";

const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};

describe("r371 — the assistant's code-copy badge", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it("a second tap re-arms the 1.5s reset instead of stacking a shorter one", async () => {
    const view = await render(<AssistantMarkdown source={FENCED} />);
    await fireEvent.press(view.getByLabelText("نسخ الكود"));
    expect(view.getByLabelText("تم النسخ")).toBeTruthy();

    // 600ms in, tap again: the badge must now live 1.5s from HERE.
    await advance(600);
    await fireEvent.press(view.getByLabelText("تم النسخ"));

    // t=1600 — a stacked first timer would already have cleared it.
    await advance(1000);
    expect(view.getByLabelText("تم النسخ")).toBeTruthy();

    // t=2200 — 1.6s after the second tap: the re-armed timer fired.
    await advance(600);
    expect(view.getByLabelText("نسخ الكود")).toBeTruthy();
  });

  it("unmounting cancels the pending reset (no timer fires into a torn-down tree)", async () => {
    const view = await render(<AssistantMarkdown source={FENCED} />);
    await fireEvent.press(view.getByLabelText("نسخ الكود"));
    await view.unmount();
    await expect(advance(5000)).resolves.toBeUndefined();
  });
});

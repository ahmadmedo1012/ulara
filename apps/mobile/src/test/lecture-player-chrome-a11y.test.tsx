import { act, fireEvent, render } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import type { VideoPlayer } from "expo-video";
import { VideoStage } from "../../app/student/lectures/[lectureId]";

const revealName = "إظهار أدوات التحكم";
const playName = "إيقاف مؤقت";

async function mountPlayingStage() {
  const player = {
    playing: true,
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    seekBy: jest.fn(),
    pause: jest.fn(),
  };
  const onOpenSpeed = jest.fn();
  const result = await render(
    <VideoStage
      player={player as unknown as VideoPlayer}
      durationSec={120}
      cues={[]}
      captionsOn={false}
      onToggleCaptions={jest.fn()}
      onOpenSpeed={onOpenSpeed}
      onEnterFullscreen={jest.fn()}
      rateLabel="1×"
    />,
  );
  return { result, player, onOpenSpeed };
}

async function advance(ms: number) {
  await act(async () => { jest.advanceTimersByTime(ms); });
}

test("auto-hidden lecture controls leave both accessibility trees until the stage toggle restores them", async () => {
  jest.useFakeTimers();
  try {
    const { result, player, onOpenSpeed } = await mountPlayingStage();
    expect(result.getByRole("button", { name: playName })).toBeTruthy();
    expect(result.getByLabelText("شريط تقدّم المحاضرة")).toBeTruthy();

    const speedName = "سرعة التشغيل 1×";
    expect(result.getByRole("button", { name: speedName })).toBeTruthy();
    expect(result.getByTestId("lecture-player-chrome").props.pointerEvents).toBe("auto");

    await advance(3200);
    expect(result.queryByRole("button", { name: playName })).toBeNull();
    expect(result.queryByLabelText("شريط تقدّم المحاضرة")).toBeNull();
    const hiddenOverlay = result.getByTestId("lecture-player-chrome", { includeHiddenElements: true });
    expect(hiddenOverlay.props.pointerEvents).toBe("none");
    expect(result.queryByRole("button", { name: speedName })).toBeNull();
    expect(hiddenOverlay.props.accessibilityElementsHidden).toBe(true);
    expect(hiddenOverlay.props.importantForAccessibility).toBe("no-hide-descendants");

    await fireEvent.press(result.getByRole("button", { name: revealName }), { nativeEvent: { locationX: 12 } });
    await advance(320);
    expect(result.getByRole("button", { name: playName })).toBeTruthy();
    expect(result.getByLabelText("شريط تقدّم المحاضرة")).toBeTruthy();
    const visibleOverlay = result.getByTestId("lecture-player-chrome");
    expect(visibleOverlay.props.accessibilityElementsHidden).toBe(false);
    expect(visibleOverlay.props.importantForAccessibility).toBe("auto");
    expect(visibleOverlay.props.pointerEvents).toBe("auto");
    await fireEvent.press(result.getByRole("button", { name: speedName }));
    expect(onOpenSpeed).toHaveBeenCalledTimes(1);
    expect(player.seekBy).not.toHaveBeenCalled();
    expect(player.pause).not.toHaveBeenCalled();
    await result.unmount();
  } finally {
    jest.useRealTimers();
  }
});

test.each(["accessibilityTap", "coordinate-free press"])(
  "%s reveals controls immediately and cancels a pending positional tap",
  async (activation) => {
    jest.useFakeTimers();
    try {
      const { result, player } = await mountPlayingStage();
      await advance(3200);
      const reveal = result.getByRole("button", { name: revealName });
      await fireEvent.press(reveal, { nativeEvent: { locationX: 28 } });
      expect(result.queryByRole("button", { name: playName })).toBeNull();
      if (activation === "accessibilityTap") {
        expect(typeof reveal.props.onAccessibilityTap).toBe("function");
        await fireEvent(reveal, "accessibilityTap");
      } else {
        await fireEvent(reveal, "click", { nativeEvent: {} });
      }
      expect(result.getByRole("button", { name: playName })).toBeTruthy();
      expect(reveal.props.accessibilityHint).toBe("يُظهر أدوات التحكم في تشغيل المحاضرة");
      await advance(320);
      expect(result.getByRole("button", { name: playName })).toBeTruthy();
      expect(player.seekBy).not.toHaveBeenCalled();
      expect(player.pause).not.toHaveBeenCalled();
      await result.unmount();
    } finally {
      jest.useRealTimers();
    }
  },
);

test("positional activation still toggles once on a single tap and seeks once on a double tap", async () => {
  jest.useFakeTimers();
  try {
    const { result, player } = await mountPlayingStage();
    const reveal = result.getByRole("button", { name: revealName });
    const touch = { nativeEvent: { locationX: 20 } };
    await fireEvent.press(reveal, touch);
    await advance(319);
    expect(result.getByRole("button", { name: playName })).toBeTruthy();
    await advance(1);
    expect(result.queryByRole("button", { name: playName })).toBeNull();
    await advance(320);
    expect(result.queryByRole("button", { name: playName })).toBeNull();
    expect(player.seekBy).not.toHaveBeenCalled();

    await fireEvent.press(reveal, touch);
    await advance(50);
    await fireEvent.press(reveal, touch);
    expect(player.seekBy).toHaveBeenCalledTimes(1);
    await advance(320);
    expect(player.seekBy).toHaveBeenCalledTimes(1);
    expect(result.getByRole("button", { name: playName })).toBeTruthy();
    expect(player.pause).not.toHaveBeenCalled();
    await result.unmount();
  } finally {
    jest.useRealTimers();
  }
});

test("controls stay in the focus order while a screen reader is on", async () => {
  jest.useFakeTimers();
  const enabled = jest.spyOn(AccessibilityInfo, "isScreenReaderEnabled").mockResolvedValue(true);
  try {
    const { result } = await mountPlayingStage();
    await advance(3200 * 3);
    expect(result.getByRole("button", { name: playName })).toBeTruthy();
    await fireEvent.press(result.getByRole("button", { name: revealName }), { nativeEvent: { locationX: 20 } });
    await advance(320);
    expect(result.getByRole("button", { name: playName })).toBeTruthy();
    await result.unmount();
  } finally {
    enabled.mockRestore();
    jest.useRealTimers();
  }
});

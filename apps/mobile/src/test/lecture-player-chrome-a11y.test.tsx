import { act, fireEvent, render } from "@testing-library/react-native";
import type { VideoPlayer } from "expo-video";
import { VideoStage } from "../../app/student/lectures/[lectureId]";

const toggleName = "إظهار أو إخفاء أدوات التحكم";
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

    await fireEvent.press(result.getByRole("button", { name: toggleName }), { nativeEvent: {} });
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

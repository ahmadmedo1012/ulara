import { AccessibilityInfo } from "react-native";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useReduceMotion } from "./useReduceMotion";

function accessibilityHarness(initial: Promise<boolean>) {
  let listener: ((reduced: boolean) => void) | undefined;
  const remove = jest.fn();
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockReturnValue(initial);
  jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation((_event, fn) => {
    listener = fn as (reduced: boolean) => void;
    return { remove } as ReturnType<typeof AccessibilityInfo.addEventListener>;
  });
  return { change: (reduced: boolean) => listener?.(reduced), remove };
}

afterEach(() => jest.restoreAllMocks());

it("surfaces the OS's initial preference when there has not been an event", async () => {
  accessibilityHarness(Promise.resolve(true));
  const { result } = await renderHook(() => useReduceMotion());
  await waitFor(() => expect(result.current).toBe(true));
});

it("keeps a newer accessibility event if the initial OS read resolves later", async () => {
  let complete!: (value: boolean) => void;
  const configured = new Promise<boolean>((resolve) => { complete = resolve; });
  const { change, remove } = accessibilityHarness(configured);
  const { result, unmount } = await renderHook(() => useReduceMotion());
  await act(async () => { change(true); });
  expect(result.current).toBe(true);
  await act(async () => { complete(false); });
  expect(result.current).toBe(true);
  await act(async () => { change(false); });
  expect(result.current).toBe(false);
  await unmount();
  expect(remove).toHaveBeenCalledTimes(1);
});

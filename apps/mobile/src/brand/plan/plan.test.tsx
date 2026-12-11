import { render, renderHook, screen } from "@testing-library/react-native";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { PlanBuilding, PlanExamHall, PlanLectureHall, PlanLibrary, usePlanDraw } from ".";

jest.mock("@/hooks/useReduceMotion", () => ({ useReduceMotion: jest.fn(() => false) }));

afterEach(() => {
  jest.mocked(useReduceMotion).mockReturnValue(false);
  jest.restoreAllMocks();
});

it.each([PlanBuilding, PlanExamHall, PlanLectureHall, PlanLibrary])("%p exposes one named image", async (Plan) => {
  await render(<Plan accessibilityLabel="رسم معماري" />);
  expect(screen.getAllByRole("image")).toHaveLength(1);
  expect(screen.getByRole("image", { name: "رسم معماري" })).toBeTruthy();
});

it("renders controlled progress immediately and defaults malformed values to a complete drawing", async () => {
  const view = await renderHook((progress: number) => usePlanDraw(progress, true), { initialProps: 0.25 });
  expect(view.result.current.dash(100).strokeDashoffset).toBe(75);
  await view.rerender(1.5);
  expect(view.result.current.t).toBe(1);
  await view.rerender(Number.NaN);
  expect(view.result.current.dash(100).strokeDashoffset).toBe(0);
});

it("honors reduced motion for autoplay but leaves authored controlled progress intact", async () => {
  const raf = jest.spyOn(globalThis, "requestAnimationFrame");
  jest.mocked(useReduceMotion).mockReturnValue(true);
  const auto = await renderHook(() => usePlanDraw(undefined, true));
  const controlled = await renderHook(() => usePlanDraw(0.25, true));
  expect(auto.result.current.t).toBe(1);
  expect(controlled.result.current.t).toBe(0.25);
  expect(raf).not.toHaveBeenCalled();
});

it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("shows the final drawing without requesting frames for a %s duration", async (duration) => {
  const raf = jest.spyOn(globalThis, "requestAnimationFrame");
  const view = await renderHook(() => usePlanDraw(undefined, true, duration));
  expect(view.result.current.t).toBe(1);
  expect(raf).not.toHaveBeenCalled();
});

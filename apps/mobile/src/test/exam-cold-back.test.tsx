/**
 * r431 slice 16 (G9) — `dismissTo` as the sole back affordance on a cold
 * deep link into the exam taker.
 *
 * VERDICT (fork source at HEAD, expo-router 58.0.35): SAFE — no product
 * change. `returnToExams` (app/student/online-exams/[templateId].tsx,
 * the ONE handler behind every dismissTo seat in that screen) calls
 * `router.dismissTo("/student/online-exams")`. In the fork that is
 * `dismissToImpl -> event:'POP_TO'` (build/global-state/router.js
 * :206-210), resolved down to the student Stack
 * (build/global-state/resolveNavigationDestination.js :47-81 descend,
 * :120-127 leaf returns the POP_TO baseAction). The StackRouter POP_TO
 * case (build/react-navigation/routers/StackRouter.js :384-454) pops
 * to the existing list route when present (warm, :406-411) and, when
 * the target is ABSENT from the stack (cold entry — the seeded student
 * stack holds only the template route, no anchor is configured), it
 * does not no-op or throw: `index === -1` branch (:413-432) removes
 * the current route and inserts the freshly created list route
 * (`activeRoutes.slice(0, currentIndex).concat(route)`), landing
 * exactly on `/student/online-exams`.
 *
 * These pins therefore lock (a) the app-side behavior — the single
 * handler dismisses to the list and never replaces, whatever
 * canGoBack says — and (b) the fork-side contract the cold landing
 * relies on, so a fork upgrade that turned POP_TO-absent into a no-op
 * would fail here loudly instead of stranding cold-linked students.
 *
 * HONESTY: jest + mocks — the device landing itself is emulator scope
 * (the installed build predates HEAD; see slice report).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import ExamTakerScreen from "../../app/student/online-exams/[templateId]";
import { MOCK_ROUTER_PARAMS } from "./setup";

const dismissTo = jest.mocked(router.dismissTo);
const replace = jest.mocked(router.replace);
const canGoBack = jest.fn();

beforeEach(() => {
  dismissTo.mockClear();
  replace.mockClear();
  canGoBack.mockReset().mockReturnValue(false);
  Object.defineProperty(router, "canGoBack", { value: canGoBack, configurable: true });
  // Invalid template id -> the screen's own invalid-link branch, whose
  // StackHeader onBack and EmptyState action both seat the single
  // `returnToExams` handler (no query net is mounted on this branch).
  MOCK_ROUTER_PARAMS.templateId = "!!not a template!!";
});
afterEach(() => {
  delete MOCK_ROUTER_PARAMS.templateId;
});

async function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider><ExamTakerScreen /></SafeAreaProvider>
    </QueryClientProvider>,
  );
}

it("warm (canGoBack=true): back dismisses to the exams list, exactly as before", async () => {
  canGoBack.mockReturnValue(true);
  const view = await mount();
  expect(view.getByText("رابط الاختبار غير صالح")).toBeTruthy();
  await fireEvent.press(view.getByRole("button", { name: "رجوع" }));
  expect(dismissTo).toHaveBeenCalledTimes(1);
  expect(dismissTo).toHaveBeenCalledWith("/student/online-exams");
  expect(replace).not.toHaveBeenCalled();
});

it("cold (canGoBack=false): the same handler still dismisses to the list — the fork POP_TO fallback lands it (source pin below)", async () => {
  canGoBack.mockReturnValue(false);
  const view = await mount();
  await fireEvent.press(view.getByRole("button", { name: "رجوع" }));
  expect(dismissTo).toHaveBeenCalledTimes(1);
  expect(dismissTo).toHaveBeenCalledWith("/student/online-exams");
  expect(replace).not.toHaveBeenCalled();
});

it("the EmptyState action seats the same single handler (both seats, one dismissTo)", async () => {
  const view = await mount();
  await fireEvent.press(view.getByRole("button", { name: "عرض الاختبارات" }));
  expect(dismissTo).toHaveBeenCalledTimes(1);
  expect(dismissTo).toHaveBeenCalledWith("/student/online-exams");
  expect(replace).not.toHaveBeenCalled();
});

describe("fork source contract (expo-router 58.0.35, installed tree)", () => {
  const forkFile = (...parts: string[]) =>
    readFileSync(join(__dirname, "..", "..", "node_modules", "expo-router", "build", ...parts), "utf8");

  it("dismissTo lowers to a POP_TO href action, not a bare GO_BACK", () => {
    const src = forkFile("global-state", "router.js");
    const impl = src.indexOf("function dismissToImpl(enqueue, href, options)");
    expect(impl).toBeGreaterThan(-1);
    expect(src.slice(impl, impl + 300)).toContain("event: 'POP_TO'");
  });

  it("StackRouter POP_TO creates the target route when it is absent from the stack (cold fallback)", () => {
    const src = forkFile("react-navigation", "routers", "StackRouter.js");
    const popTo = src.indexOf("case 'POP_TO':");
    const absent = src.indexOf("If the route doesn't exist, remove the current route and add the new one", popTo);
    const insert = src.indexOf("activeRoutes.slice(0, currentIndex).concat(route)", popTo);
    expect(popTo).toBeGreaterThan(-1);
    expect(absent).toBeGreaterThan(popTo);
    expect(insert).toBeGreaterThan(absent);
    // The absent branch is guarded by index === -1 (target not found above).
    expect(src.slice(absent, insert)).toContain("if (index === -1)");
  });

  it("the app seats exactly one dismissTo handler for the exams list", () => {
    const screen = readFileSync(
      join(__dirname, "..", "..", "app", "student", "online-exams", "[templateId].tsx"),
      "utf8",
    );
    expect(screen.match(/router\.dismissTo\("\/student\/online-exams"\)/g)).toHaveLength(1);
    expect(screen).toContain('const returnToExams = () => router.dismissTo("/student/online-exams");');
  });
});

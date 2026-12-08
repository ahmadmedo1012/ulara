/**
 * Onboarding tour, accessibility and Dynamic Type contract (read by code):
 * the step counter is one spoken unit, the decorative progress rule is
 * hidden, the title is a header, the skip target clears 48 dp, the page is a
 * polite live region, and the body leading follows the OS font scale so a
 * 200% text size never clips.
 */
import { describe, expect, it, jest } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import OnboardingScreen from "../../app/onboarding";
import { touchFloor } from "@/design/tokens";
import { onboardingScreens } from "@/features/onboarding/onboardingContent";

jest.mock("@/hooks/useReduceMotion", () => ({ useReduceMotion: jest.fn(() => false) }));
jest.mock("@/lib/emulatorGate", () => ({ isEmulatorEntranceDisabled: jest.fn(() => false) }));
jest.mock("@/auth/session", () => ({
  useSession: (selector: (s: unknown) => unknown) =>
    selector({ user: { id: "u1", role: "STUDENT", name: "طالبة" } }),
}));
jest.mock("@/api/client", () => ({ post: jest.fn(async () => ({})) }));
jest.mock("@/haptics", () => ({ haptics: {} }));
jest.mock("@/lib/push", () => ({ requestAndRegisterPush: jest.fn(async () => "denied") }));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock("@/features/onboarding/OnboardingArt", () => ({ OnboardingArt: () => null }));
const mockUWD = require("react-native/Libraries/Utilities/useWindowDimensions").default as jest.Mock;

const flat = (n: { props: { style?: unknown } }) =>
  StyleSheet.flatten(
    (typeof n.props.style === "function" ? (n.props.style as (s: { pressed: boolean }) => unknown)({ pressed: false }) : n.props.style) as never,
  ) as Record<string, unknown>;

async function mount(fontScale: number) {
  mockUWD.mockReturnValue({ width: 360, height: 800, scale: 3, fontScale });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <SafeAreaProvider>
      <QueryClientProvider client={qc}>
        <OnboardingScreen />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

describe("onboarding tour a11y + type", () => {
  it("the step counter is one spoken unit in Arabic, the progress rule is hidden", async () => {
    const view = await mount(1);
    expect(view.getByTestId("onboarding-step").props.accessibilityLabel).toBe("الخطوة 1 من 4");
    type N = { props: Record<string, unknown>; parent: N | null };
    let n: N | null = view.getByTestId("onboarding-progress-1", { includeHiddenElements: true }) as unknown as N;
    let hidden = false;
    while (n) {
      if (n.props.importantForAccessibility === "no-hide-descendants") hidden = true;
      n = n.parent;
    }
    expect(hidden).toBe(true);
  });

  it("the title is a header and the page is a polite live region", async () => {
    const view = await mount(1);
    expect(view.getByRole("header", { name: "أهلًا بك" })).toBeTruthy();
    expect(view.getByTestId("onboarding-page").props.accessibilityLiveRegion).toBe("polite");
  });

  it("the skip control clears the 48 dp floor", async () => {
    const view = await mount(1);
    expect(flat(view.getByTestId("onboarding-skip")).minHeight).toBeGreaterThanOrEqual(touchFloor);
  });

  it("body leading follows the font scale (world lead 32 at 100%, 64 at 200%), title keeps the T h1 rung (34)", async () => {
    const at1 = await mount(1);
    expect(flat(at1.getByText(onboardingScreens("STUDENT")[0]!.body)).lineHeight).toBe(32);
    const at2 = await mount(2);
    expect(flat(at2.getAllByText(onboardingScreens("STUDENT")[0]!.body).at(-1)!).lineHeight).toBe(64);
    // no fixed title override: the T h1 rung (scaled by the DS) owns size and leading
    const title = flat(at1.getByText("أهلًا بك"));
    expect(title.fontSize).toBe(34);
    expect(Number(title.lineHeight)).toBeGreaterThanOrEqual(Math.floor(34 * 1.3));
  });

  it("copy: four screens, no stale «السفلي» (the bar is a rail on tablets), screen 4 is a sentence", () => {
    const screens = onboardingScreens("STUDENT");
    expect(screens).toHaveLength(4);
    for (const s of screens) expect(s.body).not.toContain("السفلي");
    expect(screens[3]!.body.length).toBeGreaterThan(20);
  });
});

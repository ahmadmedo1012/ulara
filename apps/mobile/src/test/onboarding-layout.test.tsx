/**
 * r383 — tablet-landscape onboarding layout (capture 46655162250: the art
 * scaled to nearly the full viewport and the kicker/subtitle drew over it).
 * Jest has no layout engine, so the pins are the contract that PRODUCES
 * non-overlap: wide seats lay art + copy in a ROW (separate columns, gap),
 * the art is capped to half the viewport height, and the adapter turns that
 * cap into a width cap that keeps the plate's aspect. Phones in portrait
 * stay a stacked column with a non-binding cap.
 */
import { describe, expect, it, jest, beforeEach } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import OnboardingScreen from "../../app/onboarding";
import { OnboardingArt } from "../features/onboarding/OnboardingArt";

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
const mockUWD = require("react-native/Libraries/Utilities/useWindowDimensions")
  .default as jest.Mock;

const artProps: { index: number; maxHeight?: number }[] = [];
jest.mock("@/features/onboarding/OnboardingArt", () => ({
  OnboardingArt: (p: { index: number; maxHeight?: number }) => {
    artProps.push(p);
    return null;
  },
}));

async function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <SafeAreaProvider>
      <QueryClientProvider client={qc}>
        <OnboardingScreen />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}
const flat = (n: { props: { style?: unknown } }) => StyleSheet.flatten(n.props.style as never) as Record<string, unknown>;

describe("onboarding tour — wide/landscape layout (r383)", () => {
  beforeEach(() => {
    artProps.length = 0;
  });

  it("tablet landscape: art and copy are side-by-side seats, art capped at 50% height", async () => {
    mockUWD.mockReturnValue({ width: 1280, height: 800, scale: 2, fontScale: 1 });
    const { getByTestId } = await renderScreen();
    expect(flat(getByTestId("onboarding-page")).flexDirection).toBe("row");
    expect(flat(getByTestId("onboarding-art-seat")).flex).toBe(1);
    expect(flat(getByTestId("onboarding-copy-seat")).flex).toBe(1);
    expect(artProps.at(-1)?.maxHeight).toBe(400);
  });

  it("the copy block carries no hard textAlign (auto follows the Arabic glyphs)", async () => {
    mockUWD.mockReturnValue({ width: 1280, height: 800, scale: 2, fontScale: 1 });
    const { getByText } = await renderScreen();
    const kicker = getByText("أُلارا — نظام تشغيل المؤسسة التعليمية");
    const title = getByText("أهلًا بك");
    expect(flat(kicker).textAlign ?? "auto").toBe("auto");
    expect(flat(title).textAlign).toBeUndefined();
  });

  it("phone portrait: stacked column, cap present but far above the phone art height", async () => {
    mockUWD.mockReturnValue({ width: 360, height: 800, scale: 3, fontScale: 1 });
    const { getByTestId } = await renderScreen();
    expect(flat(getByTestId("onboarding-page")).flexDirection).toBeUndefined();
    expect(artProps.at(-1)?.maxHeight).toBe(400);
  });

  // r420 B3 (capture 49065706951 @320x568 f2.0): the middle (page + priming
  // seat) rides ONE scroll seat and the copy refuses to shrink below its
  // natural height — the contract that keeps title/body in the tree at
  // 200% text instead of collapsing under the footer. The art cap divides
  // by fontScale² (copy height grows quadratically).
  it("320dp @200% text: scroll seat wraps the page, copy never shrinks, art yields", async () => {
    mockUWD.mockReturnValue({ width: 320, height: 568, scale: 1, fontScale: 2 });
    const { getByTestId } = await renderScreen();
    expect(getByTestId("onboarding-scroll")).toBeTruthy();
    expect(flat(getByTestId("onboarding-copy-seat")).flexShrink).toBe(0);
    expect(flat(getByTestId("onboarding-art-seat")).flexShrink).toBe(1);
    expect(flat(getByTestId("onboarding-art-seat")).minHeight).toBe(72);
    // r422-B5: floored at 148 (was 71 — a postage stamp under the rings
    // at this combo, local emulator screenshot); scroll seat carries it.
    expect(artProps.at(-1)?.maxHeight).toBe(148);
  });
});

describe("onboarding tour — r422 B gradient header + parallax rings", () => {
  it("mounts the gradient-header seat and both decorative rings (phone portrait)", async () => {
    mockUWD.mockReturnValue({ width: 360, height: 800, scale: 3, fontScale: 1 });
    const { getByTestId } = await renderScreen();
    expect(getByTestId("onboarding-gradient-header")).toBeTruthy();
    // (the wash's own seat is pinned by hero-wash.test.tsx — here the
    // wrapper seat + the rings are the contract.)
    for (const id of ["onboarding-parallax-ring-far", "onboarding-parallax-ring-near"]) {
      // decorative (accessible={false}) — the query must include hidden nodes.
      const ring = getByTestId(id, { includeHiddenElements: true });
      expect(ring).toBeTruthy();
      expect(ring.props.accessible).toBe(false);
      expect(ring.props.pointerEvents).toBe("none");
    }
  });
});

describe("OnboardingArt adapter — maxHeight keeps aspect", () => {
  it("caps wrapper width to maxHeight × aspect; no cap when omitted", async () => {
    jest.requireActual("react-native");
    const mod = jest.requireActual("../features/onboarding/OnboardingArt") as {
      OnboardingArt: typeof OnboardingArt;
    };
    const a = await render(<mod.OnboardingArt index={1} maxHeight={300} />);
    const w = a.toJSON() as unknown as { props: { style: { maxWidth?: number } } };
    expect(w.props.style.maxWidth).toBeGreaterThan(0);
    const b = await render(<mod.OnboardingArt index={1} />);
    expect((b.toJSON() as unknown as { props: { style: { maxWidth?: number } } }).props.style.maxWidth).toBeUndefined();
  });
});

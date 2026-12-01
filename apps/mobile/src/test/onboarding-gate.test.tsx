/**
 * r383 — the onboarding tour honors the entrance GATE (regression net for
 * the blank-tour defect: a raw entering={fadeIn(...)} bypassed
 * useReduceMotion + the emulator gate, stranding the whole page at
 * opacity 0 for users with Android "Remove animations" and on emulators
 * — capture run 46626958461's leg artifacts). Lives in src/test/ (NEVER in
 * app/: the render net and expo-router treat every app/*.tsx as a route).
 * Under the reanimated jest
 * mock the content always renders, so the pins here are the WIRING: the
 * page container's `entering` prop is undefined exactly when the gate is
 * active, and the first screen's copy is always in the tree.
 */
import { describe, expect, it, jest, beforeEach } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import OnboardingScreen from "../../app/onboarding";

jest.mock("@/hooks/useReduceMotion", () => ({
  useReduceMotion: jest.fn(() => false),
}));
jest.mock("@/lib/emulatorGate", () => ({
  isEmulatorEntranceDisabled: jest.fn(() => false),
}));
jest.mock("@/auth/session", () => ({
  useSession: (selector: (s: unknown) => unknown) =>
    selector({ user: { id: "u1", role: "STUDENT", name: "طالبة" } }),
}));
jest.mock("@/api/client", () => ({ post: jest.fn(async () => ({})) }));
jest.mock("@/haptics", () => ({ haptics: {} }));
jest.mock("@/lib/push", () => ({ requestAndRegisterPush: jest.fn(async () => "denied") }));
// The art plates are their own tested surface (components/art) — keep this
// net on the tour's copy + entrance wiring.
jest.mock("@/features/onboarding/OnboardingArt", () => ({
  OnboardingArt: () => null,
}));

const mockReduced = useReduceMotion as jest.Mock;

// RNTL 14: render is concurrent — await it (repo pattern in ui/data.test.tsx).
function renderScreen() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <SafeAreaProvider>
      <QueryClientProvider client={qc}>
        <OnboardingScreen />
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

describe("onboarding tour — the entrance gate (r383)", () => {
  beforeEach(() => {
    mockReduced.mockReturnValue(false);
  });

  it("motion on: the page container carries an entrance and the title renders", async () => {
    const { getByTestId, getByText } = await renderScreen();
    expect(getByText("أهلًا بك")).toBeTruthy();
    expect(getByTestId("onboarding-page").props.entering).toBeDefined();
  });

  it("reduced motion: the entrance is dropped and the title still renders immediately", async () => {
    mockReduced.mockReturnValue(true);
    const { getByTestId, getByText } = await renderScreen();
    expect(getByText("أهلًا بك")).toBeTruthy();
    expect(getByTestId("onboarding-page").props.entering).toBeUndefined();
  });
});

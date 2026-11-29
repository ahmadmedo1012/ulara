/**
 * R334 2-a — CountUp net (RNTL).
 *
 * r372 — ONE render path (the face mirror): the derived string rides
 * useAnimatedReaction + runOnJS into state, rendered as a plain Text.
 * The UI-thread TextInput branch is BANNED IN SOURCE (it rendered BLANK
 * on Fabric device builds — r372 item 07: every KPI cell on the device
 * dashboards empty while plain-Text numbers beside them rendered). The
 * source-level assertion below keeps it retired.
 *
 * jest runs under the reanimated mock: the reaction may not fire, so the
 * mirrored face keeps its seed ("0") — the a11y label still carries the
 * FINAL value — the exact contract: screen-reader users get the result
 * instantly, sighted users watch the count. Reduced motion renders the
 * final value synchronously.
 *
 * HONESTY: jest + mocks — runOnJS frame fidelity is not observable here.
 */
import { describe, expect, it, beforeEach } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { readFileSync } from "node:fs";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { CountUp } from "./CountUp";

jest.mock("@/hooks/useReduceMotion", () => ({
  useReduceMotion: jest.fn(() => false),
}));

const mockReduced = useReduceMotion as jest.Mock;

beforeEach(() => {
  mockReduced.mockReturnValue(false);
});

describe("CountUp", () => {
  it("R336 G — the worklet closure calls no captured functions (the post-login freeze contract)", () => {
    // The formatter-prop design is BANNED here: a captured plain function
    // called inside useDerivedValue is a synchronous REMOTE call on the UI
    // runtime — react-native-worklets raises "Tried to synchronously call a
    // Remote Function", the soft exception DESTROYS the ReactHost, and the
    // app freezes on a blank screen right after login (CountUp is the KPI
    // cell of every role dashboard). The face must stay DATA.
    const source = readFileSync(new URL("./CountUp.tsx", import.meta.url), "utf8");
    expect(source).toContain("useDerivedValue(() => formatFace(");
    expect(source).not.toMatch(/formatter\??:/);
    expect(source).not.toMatch(/formatter=/);
    // the ONE worklet carries the 'worklet' directive
    expect(source).toMatch(/"worklet";/);
  });

  it("r372 — the Fabric-blank TextInput branch is retired from source", () => {
    const source = readFileSync(new URL("./CountUp.tsx", import.meta.url), "utf8");
    expect(source).not.toContain("AnimatedTextInput");
    expect(source).not.toContain("useAnimatedProps");
    expect(source).not.toContain("defaultValue");
  });

  it("mounts the animated-counter branch with the final value as its a11y name", async () => {
    await render(<CountUp value={42} testID="count" />);
    const el = screen.getByTestId("count");
    // a11y never sits through the count — the label is the FINAL value
    expect(el.props.accessibilityLabel).toBe("42");
    // the face rides a plain Text now (the TextInput branch is retired)
    expect(el.props.defaultValue).toBeUndefined();
  });

  it("reduced motion renders the final value instantly, as plain text", async () => {
    mockReduced.mockReturnValue(true);
    await render(<CountUp value={42} testID="count" />);
    expect(screen.getByText("42")).toBeTruthy();
    expect(screen.getByTestId("count").props.accessibilityLabel).toBe("42");
  });

  it("shapes output through the numerals face (Arabic-Indic — data, never a captured function: R336 G)", async () => {
    mockReduced.mockReturnValue(true);
    await render(<CountUp value={42} numerals="arabic-indic" testID="count" />);
    expect(screen.getByText("٤٢")).toBeTruthy();
    expect(screen.getByTestId("count").props.accessibilityLabel).toBe("٤٢");
  });

  it("appends the suffix (the rates face: 87%)", async () => {
    mockReduced.mockReturnValue(true);
    await render(<CountUp value={87.3} numerals="latin" suffix="%" testID="count" />);
    expect(screen.getByText("87%")).toBeTruthy();
  });

  it("combines the Arabic-Indic face with a suffix", async () => {
    mockReduced.mockReturnValue(true);
    await render(<CountUp value={12} numerals="arabic-indic" suffix="%" testID="count" />);
    expect(screen.getByText("١٢%")).toBeTruthy();
  });

  it("respects a custom accessibilityLabel (user-facing العربية)", async () => {
    mockReduced.mockReturnValue(true);
    await render(<CountUp value={42} accessibilityLabel="اثنان وأربعون درسًا" testID="count" />);
    expect(screen.getByTestId("count").props.accessibilityLabel).toBe("اثنان وأربعون درسًا");
  });

  it("rounds with the default (latin) face", async () => {
    mockReduced.mockReturnValue(true);
    await render(<CountUp value={41.6} testID="count" />);
    expect(screen.getByText("42")).toBeTruthy();
  });

  it("renders zero and clamped-up negative values without crashing", async () => {
    mockReduced.mockReturnValue(true);
    const { rerender } = await render(<CountUp value={0} testID="count" />);
    expect(screen.getByText("0")).toBeTruthy();
    await rerender(<CountUp value={-7} testID="count" />);
    expect(screen.getByText("-7")).toBeTruthy();
  });
});

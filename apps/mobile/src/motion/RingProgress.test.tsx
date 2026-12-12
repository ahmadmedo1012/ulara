/**
 * R334 2-a — RingProgress net (RNTL).
 *
 * Real react-native-svg subtree + the reanimated mock (createAnimatedComponent
 * is identity): the arc Circle's geometry serializes fully — r/cx/cy,
 * stroke colors (processed), the dash array spanning the circumference, the
 * -90° start-rotation matrix, and (indeterminate) the static 25% arc offset.
 * The determinate dash-offset/progress motion is UI-thread work driven
 * through animatedProps, which the mock evaluates but the svg host does not
 * serialize — NOT observable here (HONESTY: jest + mocks, no device).
 */
import { describe, expect, it, beforeEach, afterEach } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";
import { ds } from "@/design/tokens";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { RingProgress, labelInsetGrowth } from "./RingProgress";

jest.mock("@/hooks/useReduceMotion", () => ({
  useReduceMotion: jest.fn(() => false),
}));

/* r383 — the ring reads the OS text scale through useWindowDimensions.
   Mocked at the inner RN module (the react-native barrel re-exports its
   default): fontScale 1 by default so every pre-r383 expectation above is
   unchanged; the growth describe sets it per test. */
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(() => ({ fontScale: 1, width: 390, height: 844, scale: 3 })),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const mockUWD = require("react-native/Libraries/Utilities/useWindowDimensions").default as jest.Mock;
const setFontScale = (fontScale: number) =>
  mockUWD.mockReturnValue({ fontScale, width: 390, height: 844, scale: 3 });

const mockReduced = useReduceMotion as jest.Mock;

beforeEach(() => {
  mockReduced.mockReturnValue(false);
});

/** svg serializes colour props as { payload: 0xAARRGGBB, type: 0 } (see Logo.test).
 *  Handles the world contract's rgba() line seats as well as hex. */
const processed = (color: string): { payload: number; type: number } => {
  if (color.startsWith("#")) {
    return { payload: 0xff000000 + Number.parseInt(color.slice(1), 16), type: 0 };
  }
  const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/.exec(color);
  if (m) {
    const r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
    const a = Math.round((m[4] === undefined ? 1 : Number(m[4])) * 255);
    return { payload: (a << 24) + (r << 16) + (g << 8) + b, type: 0 };
  }
  throw new Error(`unparseable color: ${color}`);
};

type JsonNode = string | null | { props?: Record<string, unknown>; children?: unknown[] };

function collectProps(node: JsonNode | JsonNode[], pred: (p: Record<string, unknown>) => boolean): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const walk = (n: JsonNode | JsonNode[]) => {
    if (Array.isArray(n)) {
      n.forEach(walk);
      return;
    }
    if (n == null || typeof n === "string") return;
    if (n.props && pred(n.props)) out.push(n.props);
    if (Array.isArray(n.children)) n.children.forEach((c) => walk(c as JsonNode));
  };
  walk(node);
  return out;
}

const SIZE = 48;
const THICKNESS = 4;
const RADIUS = (SIZE - THICKNESS) / 2; // 22
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Every circle host — pinned by the r prop. */
const circles = (json: unknown) => collectProps(json as JsonNode, (p) => p.r === RADIUS);
/** The drawn arc — the only circle with a dash array. */
const arcCircle = (json: unknown) => circles(json).find((c) => Array.isArray(c.strokeDasharray));

describe("RingProgress — determinate", () => {
  it("renders track + arc with the right geometry and theme colors", async () => {
    const { toJSON } = await render(<RingProgress progress={0.5} size={SIZE} thickness={THICKNESS} testID="ring" />);
    expect(screen.getByTestId("ring").props.accessibilityRole).toBe("progressbar");
    const all = circles(toJSON());
    expect(all).toHaveLength(2); // track + arc
    // light theme: hairline track, accent arc
    const strokes = all.map((c) => c.stroke);
    expect(strokes).toContainEqual(processed(ds.light.border));
    expect(strokes).toContainEqual(processed(ds.light.accent));
    // every circle: centered, hairline stroke, hollow, arc starts at 12 o'clock
    for (const c of all) {
      expect(c.cx).toBe(SIZE / 2);
      expect(c.cy).toBe(SIZE / 2);
      expect(c.strokeWidth).toBe(THICKNESS);
      expect(c.fill).toBeNull(); // "none"
      // svg serializes transform="rotate(-90 24 24)" as its rotation matrix
      const m = c.matrix as number[];
      expect(m[1]).toBeCloseTo(-1, 6);
      expect(m[2]).toBeCloseTo(1, 6);
      expect(m[4]).toBeCloseTo(0, 6);
      expect(m[5]).toBeCloseTo(SIZE, 6);
    }
  });

  it.each([[0.536, 54], [-0.2, 0], [1.2, 100]])("exposes %s as an accessible %s percent", async (progress, now) => {
    await render(<RingProgress progress={progress} accessibilityLabel="الحضور" />);
    expect(screen.getByRole("progressbar", { name: "الحضور" }).props).toMatchObject({ "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": now });
  });

  it("does not announce a made-up percentage for a busy or non-finite value", async () => {
    const result = await render(<RingProgress progress={0} indeterminate />);
    expect(screen.getByRole("progressbar", { name: "جارٍ التحميل…" }).props["aria-valuenow"]).toBeUndefined();
    await result.rerender(<RingProgress progress={Number.NaN} />);
    expect(screen.getByRole("progressbar", { name: "قيمة التقدّم غير متاحة" }).props["aria-valuenow"]).toBeUndefined();
  });

  it("the arc dash array spans the full circumference (offset motion is UI-thread)", async () => {
    const { toJSON } = await render(<RingProgress progress={0.5} size={SIZE} thickness={THICKNESS} />);
    const arc = arcCircle(toJSON());
    expect(arc).toBeTruthy();
    const dash = arc?.strokeDasharray as string[];
    expect(Number(dash[0])).toBeCloseTo(CIRCUMFERENCE, 6);
    expect(Number(dash[1])).toBeCloseTo(CIRCUMFERENCE, 6);
  });

  it("centers children inside the ring", async () => {
    await render(
      <RingProgress progress={0.5} size={SIZE} thickness={THICKNESS} testID="ring">
        <Text>٥٠٪</Text>
      </RingProgress>,
    );
    expect(screen.getByText("٥٠٪")).toBeTruthy();
  });

  it("renders without crashing under reduced motion (instant final value)", async () => {
    mockReduced.mockReturnValue(true);
    const { toJSON } = await render(<RingProgress progress={0.75} size={SIZE} thickness={THICKNESS} />);
    expect(circles(toJSON())).toHaveLength(2);
  });
});

describe("RingProgress — indeterminate", () => {
  it("draws the fixed 25% arc (dash offset = 75% of the circumference)", async () => {
    const { toJSON } = await render(<RingProgress progress={0} indeterminate size={SIZE} thickness={THICKNESS} testID="ring" />);
    const arc = arcCircle(toJSON());
    expect(arc?.strokeDashoffset).toBeCloseTo(CIRCUMFERENCE * 0.75, 6);
    expect(screen.getByTestId("ring").props.accessibilityLabel).toBe("جارٍ التحميل…");
  });

  it("mounts the spin transform (rotate loop) when motion is allowed", async () => {
    const { toJSON } = await render(<RingProgress progress={0} indeterminate size={SIZE} thickness={THICKNESS} />);
    // the spin style's first frame: rotate 0deg
    expect(JSON.stringify(toJSON())).toContain('"rotate":"0deg"');
  });

  it("reduced motion freezes the ring — no spin transform (B2 rule)", async () => {
    mockReduced.mockReturnValue(true);
    const { toJSON } = await render(<RingProgress progress={0} indeterminate size={SIZE} thickness={THICKNESS} />);
    expect(JSON.stringify(toJSON())).not.toContain('"rotate":"0deg"');
  });
});

describe("RingProgress — custom colors", () => {
  it("honours color/trackColor overrides", async () => {
    const { toJSON } = await render(
      <RingProgress progress={1} size={SIZE} thickness={THICKNESS} color="#123456" trackColor="#654321" />,
    );
    const strokes = circles(toJSON()).map((c) => c.stroke);
    expect(strokes).toContainEqual(processed("#123456"));
    expect(strokes).toContainEqual(processed("#654321"));
  });
});

describe("r383 — labelInset big-text growth", () => {
  afterEach(() => {
  setFontScale(1);
});

  it("labelInsetGrowth maps the OS text scale onto the seat, capped at 2x", () => {
    expect(labelInsetGrowth(1)).toBe(1);
    expect(labelInsetGrowth(0.85)).toBe(1); // below 1: never shrink
    expect(labelInsetGrowth(1.3)).toBe(1.3);
    expect(labelInsetGrowth(2)).toBe(2);
    expect(labelInsetGrowth(3.5)).toBe(2); // capped at the largest OS setting
    expect(labelInsetGrowth(Number.NaN)).toBe(1);
    expect(labelInsetGrowth(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it("grows the 44dp label seat to 88 at fontScale 2 — proportional geometry", async () => {
    setFontScale(2);
    const { toJSON } = await render(
      <RingProgress progress={0.3} size={44} thickness={4} labelInset testID="ring">
        <Text>30%</Text>
      </RingProgress>,
    );
    // the container seat doubles
    const seatStyle = StyleSheet.flatten(screen.getByTestId("ring").props.style);
    expect(seatStyle.width).toBe(88);
    expect(seatStyle.height).toBe(88);
    // both circles: r = (88 - 8) / 2 = 40, centered at 44, stroke 8
    const big = collectProps(toJSON() as JsonNode, (p) => p.r === 40);
    expect(big).toHaveLength(2);
    for (const c of big) {
      expect(c.cx).toBe(44);
      expect(c.cy).toBe(44);
      expect(c.strokeWidth).toBe(8);
    }
    // the label inset follows the grown seat (0.14 × 88 = 12.32 → 12)
    const insetBox = collectProps(toJSON() as JsonNode, (p) => p.pointerEvents === "none");
    expect(insetBox).toHaveLength(1);
    const insetStyle = StyleSheet.flatten(insetBox[0].style as object) as {
      paddingHorizontal?: number;
      paddingVertical?: number;
    };
    expect(insetStyle.paddingHorizontal).toBe(Math.round(88 * 0.14));
    expect(insetStyle.paddingVertical).toBe(Math.round(88 * 0.14));
  });

  it("keeps the 44dp seat at fontScale 1 (byte-identical to pre-r383)", async () => {
    setFontScale(1);
    const { toJSON } = await render(
      <RingProgress progress={0.3} size={44} thickness={4} labelInset testID="ring">
        <Text>30%</Text>
      </RingProgress>,
    );
    const seatStyle = StyleSheet.flatten(screen.getByTestId("ring").props.style);
    expect(seatStyle.width).toBe(44);
    expect(seatStyle.height).toBe(44);
    const small = collectProps(toJSON() as JsonNode, (p) => p.r === 20);
    expect(small).toHaveLength(2);
    for (const c of small) {
      expect(c.strokeWidth).toBe(4);
    }
  });

  /* r420 P6 — the living arc: opt-in gradient stroke. Default off keeps
     every pre-existing seat's flat arc (pinned above); gradientTo swaps
     the determinate stroke for url(#id) over a two-stop defs gradient
     running color → gradientTo. Indeterminate ignores it. */
  it("gradientTo strokes the arc with a two-stop linear gradient", async () => {
    const { toJSON } = await render(
      <RingProgress progress={0.5} size={SIZE} thickness={THICKNESS} color="#111111" gradientTo="#2540D9" />,
    );
    const json = toJSON() as JsonNode;
    // svg hosts serialize the gradient id as `name` and the stops as a
    // flat [offset, signedColor, …] array; the arc strokes a brush ref.
    const grads = collectProps(json, (p) => typeof p.name === "string" && String(p.name).startsWith("ring-grad-"));
    expect(grads).toHaveLength(1);
    const stops = grads[0]?.gradient as number[];
    expect(stops).toContain(processed("#111111").payload | 0);
    expect(stops).toContain(processed("#2540D9").payload | 0);
    const arc = arcCircle(json);
    const stroke = arc?.stroke as { brushRef?: unknown } | undefined;
    expect(typeof stroke?.brushRef).toBe("string");
    expect(String(stroke?.brushRef)).toBe(String(grads[0]?.name));
  });

  it("without gradientTo there are no gradient defs and the stroke stays flat", async () => {
    const { toJSON } = await render(<RingProgress progress={0.5} size={SIZE} thickness={THICKNESS} />);
    const json = toJSON() as JsonNode;
    expect(collectProps(json, (p) => typeof p.name === "string" && String(p.name).startsWith("ring-grad-"))).toHaveLength(0);
    const arc = arcCircle(json);
    expect(arc?.stroke).toEqual(processed(ds.light.accent));
  });

  it("never grows a ring without labelInset (nothing inside it needs room)", async () => {
    setFontScale(2);
    const { toJSON } = await render(
      <RingProgress progress={0.6} size={64} thickness={5} testID="ring" />,
    );
    const seatStyle = StyleSheet.flatten(screen.getByTestId("ring").props.style);
    expect(seatStyle.width).toBe(64);
    expect(seatStyle.height).toBe(64);
    const ungrown = collectProps(toJSON() as JsonNode, (p) => p.r === (64 - 5) / 2);
    expect(ungrown).toHaveLength(2);
    for (const c of ungrown) {
      expect(c.strokeWidth).toBe(5);
    }
  });
});

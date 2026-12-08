/**
 * R326 M0.4 — the RN <Logo> render net.
 *
 * Geometry parity with the web (mark · lockups · wordmark) is enforced
 * BYTE-level by `npm run tokens:check` — this suite catches the RN
 * renderer, the only platform code: every variant mounts, the lockup
 * canvas math carries over, and the mark's optical hairline ramp (X11)
 * reproduces the web's non-scaling stroke in viewBox units.
 *
 * Assertions walk the public toJSON() tree only (RNTL 14's async
 * render + the serialized host props) — no RNTL internals.
 */
import { describe, expect, it } from "@jest/globals";
import { render } from "@testing-library/react-native";
import { Logo } from "./Logo";
import { LOCKUP } from "./lockups";
import { MARK_VESSEL_STROKE } from "./mark";
import { worldAmber, worldDark, worldLight } from "@/brand/world";

/** A toJSON() node (string | null | { props, children }). */
type JsonNode = string | null | { props?: Record<string, unknown>; children?: unknown[] };

/** Collect a prop from every node in the serialized tree. */
function collectProp(node: JsonNode | JsonNode[], prop: string): unknown[] {
  const out: unknown[] = [];
  const walk = (n: JsonNode | JsonNode[]) => {
    if (Array.isArray(n)) {
      n.forEach(walk);
      return;
    }
    if (n == null || typeof n === "string") return;
    const value = n.props?.[prop];
    if (value !== undefined) out.push(value);
    if (Array.isArray(n.children)) n.children.forEach((c) => walk(c as JsonNode));
  };
  walk(node);
  return out;
}

/**
 * react-native-svg serializes colour props in the test tree as processed
 * colour objects ({ payload: 0xAARRGGBB, type: 0 }). Assert against the
 * same processed form so the pin stays exact.
 */
const processed = (hex: string) => ({ payload: 0xff000000 + Number.parseInt(hex.slice(1), 16), type: 0 });

describe("Logo (the R326 M0.4 RN port)", () => {
  it.each(["lockup", "mark", "wordmark", "stacked"] as const)(
    "renders the %s variant without crashing",
    async (variant) => {
      const tree = await render(<Logo variant={variant} size={32} />);
      expect(tree.toJSON()).not.toBeNull();
    },
  );

  it("lockup width derives from the mark height (the web's LOCKUP canvas math)", async () => {
    const size = 40;
    const expected = +((size * LOCKUP.w) / LOCKUP.h).toFixed(2);
    const { getByTestId, toJSON } = await render(
      <Logo variant="lockup" size={size} testID="logo" />,
    );
    expect(getByTestId("logo")).toBeTruthy();
    // the rendered host carries the canvas dims the web implementation computes
    const widths = collectProp(toJSON(), "width");
    expect(widths).toContain(expected);
  });

  it("mark stroke is the kit width in viewBox units at every size", async () => {
    for (const size of [16, 32, 64]) {
      const tree = await render(<Logo variant="mark" size={size} />);
      expect(collectProp(tree.toJSON(), "strokeWidth")).toContain(MARK_VESSEL_STROKE);
    }
  });

  it("auto tone rides the live palette (light default: the world ink U, the amber signal star)", async () => {
    const { toJSON } = await render(<Logo variant="mark" size={32} />);
    expect(collectProp(toJSON(), "stroke")).toContainEqual(processed(worldLight.ink));
    expect(collectProp(toJSON(), "fill")).toContainEqual(processed(worldAmber.light));
  });

  it("tone=ink pins the U to the world ink and the star to the amber signal", async () => {
    const { toJSON } = await render(<Logo variant="mark" size={32} tone="ink" />);
    expect(collectProp(toJSON(), "stroke")).toContainEqual(processed(worldLight.ink));
    const fills = collectProp(toJSON(), "fill");
    expect(fills).toContainEqual(processed(worldAmber.light));
    expect(fills).not.toContainEqual(processed("#2540D9"));
  });

  it("tone=paper uses the night ink + the dark amber star", async () => {
    const { toJSON } = await render(<Logo variant="mark" size={32} tone="paper" />);
    expect(collectProp(toJSON(), "stroke")).toContainEqual(processed(worldDark.ink));
    expect(collectProp(toJSON(), "fill")).toContainEqual(processed(worldAmber.dark));
  });
});

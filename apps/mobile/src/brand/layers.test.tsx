/**
 * layers.test.tsx — R341 (lead): the MarkLayers exact-geometry pins.
 *
 * The brand system's single-layer renderers (MarkVesselLayer /
 * MarkStarLayer — the sanctioned way for animated seats like the
 * Boot loader to render the mark with per-layer animation) must render
 * EXACTLY the canonical geometry <Logo variant="mark"> renders — the
 * same shared constants, the same stroke width.
 *
 * This file lives INSIDE the brand system, where consuming the geometry
 * constants is legal (logo-gate §3); the exact-constant pins belong
 * here, not in the seats.
 */
import { describe, expect, it } from "@jest/globals";
import { render } from "@testing-library/react-native";
import {
  MARK_STAR,
  MARK_STAR_PATH,
  MARK_VESSEL_PATH,
  MARK_VESSEL_STROKE,
} from "./mark";
import { MarkVesselLayer, MarkStarLayer, MARK_VESSEL_LENGTH } from "./layers";

/** A toJSON() node. */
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

/** Collect the full prop bags of every node matching `pred`. */
function collectNodes(
  node: JsonNode | JsonNode[],
  pred: (props: Record<string, unknown>) => boolean,
): Record<string, unknown>[] {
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

describe("MarkVesselLayer: the canonical U, exactly", () => {
  it("renders EXACTLY the shared vessel path on the mark's own viewBox", async () => {
    const { toJSON } = await render(<MarkVesselLayer size={120} color="#1E1A3C" />);
    expect(collectProp(toJSON(), "d")).toEqual([MARK_VESSEL_PATH]);
    expect(collectProp(toJSON(), "vbWidth")).toEqual([64]);
    expect(collectProp(toJSON(), "vbHeight")).toEqual([64]);
  });

  it("rides the kit stroke width at every size (viewBox units scale with the canvas)", async () => {
    for (const size of [16, 26, 64, 120]) {
      const { toJSON } = await render(<MarkVesselLayer size={size} color="#1E1A3C" />);
      expect(collectProp(toJSON(), "strokeWidth")).toEqual([MARK_VESSEL_STROKE]);
    }
  });

  it("is ONE round-capped, round-joined stroke in the given ink", async () => {
    const { toJSON } = await render(<MarkVesselLayer size={120} color="#1E1A3C" />);
    const inked = collectNodes(toJSON(), (props) => props.strokeLinecap !== undefined);
    expect(inked).toHaveLength(1);
    expect(inked[0].strokeLinecap).toBe(1); // round (react-native-svg numeric)
    expect(inked[0].strokeLinejoin).toBe(1); // round
    expect(inked[0].fill).toBe(null); // "none" serializes as null in the test tree
  });

  it("drawn < 1 dashes the stroke by the measured path length; drawn = 1 has no dash", async () => {
    const full = await render(<MarkVesselLayer size={120} color="#1E1A3C" />);
    expect(collectProp(full.toJSON(), "strokeDashoffset")).toEqual([]);
    const half = await render(<MarkVesselLayer size={120} color="#1E1A3C" drawn={0.5} />);
    expect(collectProp(half.toJSON(), "strokeDashoffset")).toEqual([MARK_VESSEL_LENGTH / 2]);
  });
});

describe("MarkStarLayer: the canonical gold star, exactly", () => {
  it("renders EXACTLY the shared star path at its canonical seat and tilt", async () => {
    const { toJSON } = await render(<MarkStarLayer size={120} color="#F29A1F" />);
    expect(collectProp(toJSON(), "d")).toEqual([MARK_STAR_PATH]);
    const stars = collectNodes(toJSON(), (props) => props.d === MARK_STAR_PATH);
    expect(stars).toHaveLength(1);
    expect(stars[0].strokeWidth).toBe(MARK_STAR.stroke);
    expect(stars[0].strokeLinejoin).toBe(1); // round
  });
});

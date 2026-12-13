/**
 * hero-wash.test.tsx — r420 B2: the Welcome hero wash contract.
 *
 *   · SOURCE CONTRACT: the wash lazy-loads expo-linear-gradient
 *     behind a try/catch (old-binary fallback = plain paper), reads
 *     useReduceMotion, and paints ONLY from the palette's
 *     accentSoft seat (no raw hex in the component).
 *   · PURE STOPS: washStops derives the dissolved fade from the
 *     soft tint's own hue (alpha-suffixed stops, never through
 *     black) and degrades defensively for a non-hex tint.
 *   · RENDER NET: the seat mounts under the jest gradient mock in
 *     both motion modes — decorative (untouchable + hidden from
 *     assistive tech) and present exactly once.
 *
 * HONESTY: jest + the static first frame — the native-driver
 * breathing loop is UI-thread work this workspace cannot observe
 * (the BootMark precedent); the loop's wiring is pinned by source.
 */
import { describe, expect, it, beforeEach } from "@jest/globals";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render } from "@testing-library/react-native";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { HeroWash, washStops } from "./hero-wash";

jest.mock("@/hooks/useReduceMotion", () => ({
  useReduceMotion: jest.fn(() => false),
}));

const mockReduced = useReduceMotion as jest.Mock;

beforeEach(() => {
  mockReduced.mockReturnValue(false);
});

/** A toJSON() node (string | null | { props, children }). */
type JsonNode = string | null | { props?: Record<string, unknown>; children?: unknown[] };

function collectProps(node: JsonNode | JsonNode[], prop: string): unknown[] {
  const out: unknown[] = [];
  const walk = (n: JsonNode | JsonNode[]): void => {
    if (Array.isArray(n)) {
      n.forEach(walk);
      return;
    }
    if (n && typeof n === "object") {
      if (n.props && prop in n.props) out.push(n.props[prop]);
      if (n.children) walk(n.children as JsonNode[]);
    }
  };
  walk(node);
  return out;
}

describe("washStops", () => {
  it("derives the fade from the tint's own hue (alpha stops, no black)", () => {
    expect(washStops("#FDE8C4")).toEqual(["#FDE8C4", "#FDE8C48C", "#FDE8C400"]);
    expect(washStops("#3A2A10")).toEqual(["#3A2A10", "#3A2A108C", "#3A2A1000"]);
  });

  it("degrades defensively for a non-hex tint", () => {
    expect(washStops("transparent")).toEqual(["transparent", "transparent", "transparent"]);
  });
});

describe("HeroWash render net", () => {
  // getByTestId cannot see the seat (accessible={false} hides it from
  // queries by design) — the serialized tree is the honest witness.
  it("mounts the decorative seat once, untouchable and a11y-hidden", async () => {
    const { toJSON } = await render(<HeroWash />);
    const tree = toJSON() as JsonNode;
    expect(collectProps(tree, "testID")).toEqual(["welcome-hero-wash"]);
    expect(collectProps(tree, "pointerEvents")).toContain("none");
    expect(collectProps(tree, "accessible")).toContain(false);
    expect(collectProps(tree, "importantForAccessibility")).toContain("no-hide-descendants");
  });

  it("mounts identically under reduced motion (the static wash)", async () => {
    mockReduced.mockReturnValue(true);
    const { toJSON } = await render(<HeroWash />);
    expect(collectProps(toJSON() as JsonNode, "testID")).toEqual(["welcome-hero-wash"]);
  });
});

describe("HeroWash source contract", () => {
  const src = readFileSync(join(__dirname, "hero-wash.tsx"), "utf8");

  it("lazy-loads the gradient behind a catch (old-binary paper fallback)", () => {
    expect(src).toContain('require("expo-linear-gradient")');
    expect(src).toContain("catch");
    expect(src).not.toContain("#FDE8C4");
  });

  it("honours reduced motion before starting any loop", () => {
    expect(src).toContain("useReduceMotion");
    expect(src.indexOf("if (reduced)")).toBeLessThan(src.indexOf("Animated.loop"));
  });

  it("paints from the palette soft seat only", () => {
    expect(src).toContain("p.accentSoft");
  });
});

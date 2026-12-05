/**
 * r371 — THE LABEL NET (the TalkBack half of the mobile a11y pass).
 *
 * A button whose only child is a glyph reads nothing under TalkBack: no
 * label, no text. The DS components always pass one — this net proves the
 * SCREENS do too, by walking the rendered tree of every route and holding
 * every interactive node (button / link / switch / accessible pressable) to
 * the VoiceOver-TalkBack contract: a non-empty `accessibilityLabel`, or real
 * text inside it (which the platform reads as the name).
 *
 * Measured on the r371 tree: 133 routes, hundreds of interactive nodes,
 * 0 unlabeled — the net exists to keep it that way. r396 moved the route
 * discovery and the signed-in mount into `./route-harness` so the touch-floor
 * net can share them without a second copy (jscpd: 242 -> 244 duplicate
 * blocks when the second net landed).
 *
 * Not covered here (device/OS scope, logged as residual): focus order,
 * announcement order inside a screen, and the actual TalkBack voice.
 */
import { describe, expect, test } from "@jest/globals";
import { POISON } from "./poison";
import { ROUTES, renderRoute } from "./route-harness";

type Json = { type?: string; props?: Record<string, unknown>; children?: unknown[] } | string | number | null;

function hasText(n: unknown): boolean {
  if (typeof n === "string" || typeof n === "number") return String(n).trim().length > 0;
  if (!n || typeof n !== "object") return false;
  return ((n as { children?: unknown[] }).children ?? []).some(hasText);
}

/** Interactive node → its unnamed instances (if any). */
function collectUnnamed(node: Json, out: string[]): void {
  if (!node || typeof node !== "object") return;
  const props = (node.props ?? {}) as Record<string, unknown>;
  const role = props.accessibilityRole ?? props.role;
  const interactive =
    role === "button" || role === "link" || role === "switch" || props.accessible === true;
  if (interactive) {
    const label = props.accessibilityLabel ?? props["aria-label"];
    if ((!label || !String(label).trim()) && !hasText(node)) out.push(String(node.type));
  }
  for (const child of node.children ?? []) collectUnnamed(child as Json, out);
}

describe("r371 — every interactive node names itself (TalkBack / VoiceOver)", () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ["setImmediate", "queueMicrotask"] });
    POISON.kind = "ok";
  });
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
    POISON.kind = "ok";
  });

  test.each(ROUTES.map((r) => [r.name, r.role] as const))("%s (%s)", async (route, role) => {
    const tree = await renderRoute(route, role);
    const unnamed: string[] = [];
    collectUnnamed(tree as Json, unnamed);
    expect({ route, unnamed }).toMatchObject({ route: expect.any(String), unnamed: [] });
  });
});

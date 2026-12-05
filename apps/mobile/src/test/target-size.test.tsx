/**
 * r396 — THE TOUCH-FLOOR NET (WCAG 2.5.8 / the 44 dp contract).
 *
 * Every interactive node that DECLARES its own box must clear the 44 dp
 * floor. The DS components carry the floor (Button minHeight 44, IconButton
 * 44×44, rows minHeight 44); this net proves no screen ships a pressable
 * pinned below it — a 36 px chip, a 24 px close glyph, a row whose height
 * shrank in a redesign.
 *
 * What it reads, per interactive node (role button/link/tab/switch/checkbox
 * /radio or `accessible`):
 *   · the FLATTENED style's numeric height/minHeight and width/minWidth;
 *   · `hitSlop` (a number or per-edge object) as the platform adds it to the
 *     touch area — a 24 px glyph with hitSlop 12 is a legal 48 dp target;
 *   · the node's own rendered text children are NOT a compensating box: a
 *     short label inside a 20 px frame is still a 20 px target.
 *
 * A node with NO declared height/width is a flow-sized row (text height +
 * padding + the DS floor) and is not judged here — jest has no layout
 * engine, so a guess would be a fake number. The static declared box is the
 * part a screen can actually get wrong, and it is what this net measures.
 *
 * Rollout at r396: measured 0 offenders across 133 routes on the cut tree
 * (every DS pressable already carries its floor). The net exists so a
 * redesign cannot quietly reintroduce one.
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { render, act } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StyleSheet } from "react-native";
import { POISON } from "./poison";
import { useSession } from "@/auth/session";
import type { AppRole, AuthUser } from "@/api/types";

const FLOOR = 44;

function walkDir(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walkDir(p, out);
    else if (/\.(tsx|ts)$/.test(entry)) out.push(p);
  }
  return out;
}

const APP = join(__dirname, "..", "..", "app");
const ROUTES = walkDir(APP)
  .filter((f) => !f.endsWith("_layout.tsx"))
  .map((file) => {
    const name = file.slice(APP.length + 1).replace(/\.(tsx|ts)$/, "");
    const head = name.split("/")[0];
    const role: AppRole =
      head === "teacher" ? "TEACHER"
      : head === "admin" ? "ADMIN"
      : head === "quality" ? "QUALITY"
      : head === "owner" ? "OWNER"
      : "STUDENT";
    return { name, file, role };
  });

const COMPONENTS = new Map(
  ROUTES.map((r) => [r.name, (require(r.file) as { default?: unknown }).default]),
);

function makeUser(role: AppRole): AuthUser {
  return {
    id: "u-r396-target",
    email: `${role.toLowerCase()}@test.ly`,
    role,
    firstName: "سلمى",
    lastName: "المهدي",
    memberships: [{ institutionId: "inst-1", name: "الجامعة", role, isPrimary: true }],
  } as unknown as AuthUser;
}

type Json = { type?: string; props?: Record<string, unknown>; children?: unknown[] } | string | number | null;

/** hitSlop contribution on one axis (number = both edges). */
function slop(hitSlop: unknown, axis: "x" | "y"): number {
  if (typeof hitSlop === "number") return hitSlop * 2;
  if (!hitSlop || typeof hitSlop !== "object") return 0;
  const s = hitSlop as Record<string, number | undefined>;
  if (axis === "x") return (s.left ?? 0) + (s.right ?? 0);
  return (s.top ?? 0) + (s.bottom ?? 0);
}

function num(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

/** The biggest box a node can declare on an axis (height vs minHeight). */
function declared(style: unknown, keys: ["height", "minHeight"] | ["width", "minWidth"]): number | undefined {
  const flat = StyleSheet.flatten(style as never) as Record<string, unknown> | undefined;
  if (!flat) return undefined;
  const a = num(flat[keys[0]]);
  const b = num(flat[keys[1]]);
  if (a === undefined && b === undefined) return undefined;
  return Math.max(a ?? 0, b ?? 0);
}

function collect(node: Json, path: string, out: string[]): void {
  if (!node || typeof node !== "object") return;
  const props = (node.props ?? {}) as Record<string, unknown>;
  const role = props.accessibilityRole ?? props.role;
  const interactive =
    role === "button" || role === "link" || role === "tab" || role === "switch" ||
    role === "checkbox" || role === "radio" || props.accessible === true;
  if (interactive) {
    // `style` may be a function (Pressable render-prop) — resolve the
    // resting branch so the declared box is still measured.
    const rawStyle =
      typeof props.style === "function"
        ? (props.style as (s: { pressed: boolean }) => unknown)({ pressed: false })
        : props.style;
    const h = declared(rawStyle, ["height", "minHeight"]);
    const w = declared(rawStyle, ["width", "minWidth"]);
    const hitY = slop(props.hitSlop, "y");
    const hitX = slop(props.hitSlop, "x");
    const tooShort = h !== undefined && h + hitY < FLOOR;
    const tooNarrow = w !== undefined && w + hitX < FLOOR;
    if (tooShort || tooNarrow) {
      out.push(`${path}${role ? `[${String(role)}]` : ""} ${String(w ?? "auto")}×${String(h ?? "auto")} +slop ${hitX}×${hitY}`);
    }
  }
  (node.children ?? []).forEach((child, i) => collect(child as Json, `${path}/${i}`, out));
}

describe("r396 — every declared touch target clears the 44 dp floor", () => {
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
    const Component = COMPONENTS.get(route) as React.ComponentType;
    expect(typeof Component).toBe("function");
    useSession.setState({
      user: makeUser(role),
      accessToken: "t-r396-target",
      refreshCookie: null,
      activeInstitutionId: null,
      isHydrated: true,
    });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const tree = await render(
        <QueryClientProvider client={queryClient}>
          <SafeAreaProvider>
            <Component />
          </SafeAreaProvider>
        </QueryClientProvider>,
      );
      await act(async () => {
        await Promise.resolve();
      });
      const undersized: string[] = [];
      collect(tree.toJSON() as Json, route, undersized);
      expect({ route, undersized }).toMatchObject({ route: expect.any(String), undersized: [] });
    } finally {
      spy.mockRestore();
    }
  });
});

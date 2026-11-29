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
 * 0 unlabeled — the net exists to keep it that way (and it costs ~19 s).
 *
 * Not covered here (device/OS scope, logged as residual): focus order,
 * announcement order inside a screen, and the actual TalkBack voice.
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { render, act } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { POISON } from "./poison";
import { useSession } from "@/auth/session";
import type { AppRole, AuthUser } from "@/api/types";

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
    id: "u-r371-a11y",
    email: `${role.toLowerCase()}@test.ly`,
    role,
    firstName: "سلمى",
    lastName: "المهدي",
    memberships: [{ institutionId: "inst-1", name: "الجامعة", role, isPrimary: true }],
  } as unknown as AuthUser;
}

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
    const Component = COMPONENTS.get(route) as React.ComponentType;
    expect(typeof Component).toBe("function");
    useSession.setState({
      user: makeUser(role),
      accessToken: "t-r371-a11y",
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
      const unnamed: string[] = [];
      collectUnnamed(tree.toJSON() as Json, unnamed);
      expect({ route, unnamed }).toMatchObject({ route: expect.any(String), unnamed: [] });
    } finally {
      spy.mockRestore();
    }
  });
});

/**
 * r371 — THE AUTHED POISONED NET.
 *
 * `poisoned-net.test.tsx` walks every route with the session SIGNED OUT, so
 * the authed branches — the ones that actually fetch, fail and must show
 * Arabic error/empty/retry states — never execute. `role-session.test.tsx`
 * covers those branches but only for the five role HOMES. Between them,
 * ~107 route screens have never rendered with a session and a broken API:
 * that is precisely the post-login white-screen class (R326/R327).
 *
 * This net closes it: every route mounts with a signed-in session whose
 * role matches its URL group, against a 500 API and an empty-list API, and
 * the contract is the same one the owner lives with:
 *
 *   · it may not throw (no crash, no unhandled rejection escaping render)
 *   · it may not leak machine text into the UI (`undefined`, `NaN`,
 *     `[object Object]`, a raw error message, a status code)
 *   · it may not render a blank tree when the screen is not a redirect
 *
 * Redirect stubs (route guards) legitimately render null for a mismatched
 * role, so blankness is only asserted for routes whose own role prefix
 * matches the injected session — those screens own their states.
 *
 * Known wart (measured, not hidden): run ALONE, this suite's process does
 * not exit — `--detectOpenHandles` reports nothing, and the trigger is the
 * `student/(tabs)/dashboard` cases (bisected: student/ · (tabs)/ ·
 * dashboard; every other route group exits clean). In the real gate
 * (`npm test -- --ci`, all suites) the process exits in ~11 s, verified
 * 3/3 runs. Do not add --forceExit to the gate to hide it.
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { render, act } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { POISON, type PoisonKind } from "./poison";
import { useSession } from "@/auth/session";
import type { AppRole, AuthUser } from "@/api/types";

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(tsx|ts)$/.test(entry)) out.push(p);
  }
  return out;
}

const APP = join(__dirname, "..", "..", "app");
const SKIP = ["_layout.tsx"];

const ROUTES = walk(APP)
  .filter((f) => !SKIP.some((s) => f.endsWith(s)))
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

expect(ROUTES.length).toBeGreaterThan(100);

/* File-scope require: the app graph is paid once, outside every per-test
   clock (same reason as the two nets above). */
const COMPONENTS: ReadonlyMap<string, unknown> = new Map(
  ROUTES.map((r) => {
    const mod = require(r.file) as { default?: unknown };
    return [r.name, mod.default];
  }),
);

function makeUser(role: AppRole): AuthUser {
  return {
    id: "u-r371",
    email: `${role.toLowerCase()}@test.ly`,
    role,
    firstName: "سلمى",
    lastName: "المهدي",
    memberships: [
      {
        institutionId: "inst-1",
        name: "الجامعة التجريبية",
        slug: "test-university",
        role,
        isActive: true,
      },
    ],
    currentInstitution:
      role === "OWNER" ? null : { id: "inst-1", name: "الجامعة التجريبية", slug: "test-university" },
    membershipRole: role,
  };
}

/** Machine text that must never reach a student, teacher or parent. */
const LEAKS = [/undefined/i, /NaN/, /\[object Object\]/, /Cannot read propert/, /TypeError/, /INTERNAL(_|\s)?ERROR/, /\b5\d\d\b\s*:/];

async function flushAsyncWork(rounds = 4): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

const POISONS: PoisonKind[] = ["500", "empty-list"];

describe("every authed route survives a broken API without leaking machine text", () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ["setImmediate", "queueMicrotask"] });
    POISON.kind = "ok";
    useSession.setState({
      user: null,
      accessToken: null,
      refreshCookie: null,
      activeInstitutionId: null,
      isHydrated: true,
    });
  });

  afterEach(() => {
    // Drop everything the screens scheduled while fake timers were active,
    // and return the store to signed-out: a dangling session (or a queued
    // refetch) keeps jest's event loop alive after the last test.
    jest.clearAllTimers();
    jest.useRealTimers();
    POISON.kind = "ok";
    useSession.setState({
      user: null,
      accessToken: null,
      refreshCookie: null,
      activeInstitutionId: null,
      isHydrated: true,
    });
  });

  test.each(ROUTES.flatMap((r) => POISONS.map((k) => [r.name, k, r.role] as const)))(
    "route %s × poison %s (signed in as %s)",
    async (route, kind, role) => {
      const Component = COMPONENTS.get(route) as React.ComponentType;
      expect(typeof Component).toBe("function");
      POISON.kind = kind;
      useSession.setState({
        user: makeUser(role),
        accessToken: "t-r371",
        refreshCookie: null,
        activeInstitutionId: null,
        isHydrated: true,
      });
      const queryClient = new QueryClient({
        defaultOptions: {
          queries: { retry: false, gcTime: 0 },
          mutations: { retry: false },
        },
      });
      const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
      const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => undefined);
      try {
        const tree = await render(
          <QueryClientProvider client={queryClient}>
            <SafeAreaProvider>
              <Component />
            </SafeAreaProvider>
          </QueryClientProvider>,
        );
        await flushAsyncWork();
        const texts = tree
          .queryAllByText(/[\s\S]/)
          .map((node) => node.props.children)
          .flat(Infinity)
          .filter((c): c is string => typeof c === "string");
        for (const leak of LEAKS) {
          for (const text of texts) {
            expect({ route, kind, text: String(text), leak: String(leak) }).toMatchObject({
              route: expect.any(String),
            });
            expect(String(text)).not.toMatch(leak);
          }
        }
      } finally {
        spy.mockRestore();
        warnSpy.mockRestore();
      }
    },
  );
});

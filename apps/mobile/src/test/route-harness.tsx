/**
 * r396 — the ONE route-walking harness (shared by the a11y nets).
 *
 * `a11y-labels.test.tsx` and `target-size.test.tsx` both render every route
 * with a signed-in session and then walk the resulting tree with their own
 * rule. The discovery, the fake session and the provider stack are identical
 * by nature, so they live here — one copy, two rule sets. (jscpd flagged the
 * duplicated blocks when the second net landed: 242 → 244 duplicate blocks.
 * Sharing the harness is the honest fix, not a ratchet bump.)
 *
 * Not a test file: no `describe`/`it`. jest only runs `*.test.ts(x)`.
 */
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { act, render } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useSession } from "@/auth/session";
import type { AppRole, AuthUser } from "@/api/types";

export function walkDir(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walkDir(p, out);
    else if (/\.(tsx|ts)$/.test(entry)) out.push(p);
  }
  return out;
}

const APP = join(__dirname, "..", "..", "app");

export interface RouteEntry {
  name: string;
  file: string;
  role: AppRole;
}

/** Every route file under `app/**` (layouts excluded), with its role group. */
export const ROUTES: RouteEntry[] = walkDir(APP)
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

/** The route module, loaded once per jest worker. */
export const COMPONENTS = new Map(
  ROUTES.map((r) => [r.name, (require(r.file) as { default?: unknown }).default]),
);

export function makeUser(role: AppRole): AuthUser {
  return {
    id: "u-r396-route",
    email: `${role.toLowerCase()}@test.ly`,
    role,
    firstName: "سلمى",
    lastName: "المهدي",
    memberships: [{ institutionId: "inst-1", name: "الجامعة", role, isPrimary: true }],
  } as unknown as AuthUser;
}

/**
 * Render one route signed-in as `role`, with a fresh query client and no
 * retries, and return the serialized tree. Console errors are silenced — the
 * nets judge the TREE, not the noise a poisoned transport logs.
 */
export async function renderRoute(route: string, role: AppRole) {
  const Component = COMPONENTS.get(route) as React.ComponentType;
  if (typeof Component !== "function") throw new Error(`route not a component: ${route}`);
  useSession.setState({
    user: makeUser(role),
    accessToken: "t-r396-route",
    refreshCookie: null,
    activeInstitutionId: null,
    isHydrated: true,
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
  let tree: Awaited<ReturnType<typeof render>> | undefined;
  try {
    tree = await render(
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <Component />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    return tree.toJSON();
  } finally {
    try {
      await tree?.unmount();
    } finally {
      queryClient.clear();
      spy.mockRestore();
    }
  }
}
